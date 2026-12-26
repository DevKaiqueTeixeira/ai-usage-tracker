# AI Usage Tracker

Case técnico para a vaga de Engenharia JR (Squad AI Coding Tools). O sistema registra eventos de consumo de ferramentas de IA (Devin, Copilot, Bedrock) e mostra quanto cada pessoa desenvolvedora está gastando.

São três partes (mais um visualizador do banco), que sobem juntas com `docker compose up`:

| Parte | Tecnologia | Endereço |
|---|---|---|
| Banco | DynamoDB rodando no **LocalStack** | http://localhost:4566 |
| API | Go, arquitetura hexagonal | http://localhost:8080 |
| Frontend | Angular 20, servido pelo nginx | http://localhost:4200 |
| Visualizador do banco (extra) | dynamodb-admin, ligado no LocalStack | http://localhost:8001 |

> **O que é o LocalStack:** um "AWS de mentira" que roda num container Docker. Ele responde às mesmas chamadas que a AWS de verdade, então a API fala com o DynamoDB dele exatamente como falaria com a Amazon, sem conta, sem custo e sem internet. Só o endereço muda (`http://localstack:4566`).

---

## Como rodar

Pré-requisitos: Docker (com Docker Compose) e `bash` + `curl` para o seed (no Windows, o Git Bash serve).

```bash
docker compose up --build -d     # sobe LocalStack, API e frontend
./scripts/seed.sh                # grava os eventos de exemplo pela API
```

Depois abra **http://localhost:4200** e consulte `dev-123`, `dev-456` ou `dev-789` em dezembro ou novembro de 2026.

Para parar: `docker compose down` (os dados somem, porque o LocalStack não guarda nada em disco).

**Limpar o banco** sem derrubar o resto: `docker compose restart localstack`. Ao religar, o LocalStack recria as tabelas vazias e o cadastro inicial dos 4 programadores. Depois, rode o `seed.sh` de novo se quiser os eventos de exemplo.

As portas 4200, 4566 e 8080 precisam estar livres.

### Ordem de subida

1. O **LocalStack** liga e roda [`infra/localstack/init-aws.sh`](infra/localstack/init-aws.sh), que faz o papel de "migration": cria as tabelas `usage_events`, `developers` e `chat_logs` e cadastra os 4 programadores iniciais.
2. O healthcheck do LocalStack só fica verde quando a última tabela existe. Só então a **API** sobe.
3. O **frontend** sobe depois da API.

### Rodar sem Docker (desenvolvimento)

```bash
# API: sem DYNAMODB_ENDPOINT, guarda tudo na memória (já com os 4 programadores)
cd api && go run ./cmd/api

# API usando o LocalStack do Docker
docker compose up -d localstack
cd api && DYNAMODB_ENDPOINT=http://localhost:4566 go run ./cmd/api

# Frontend
cd frontend && npm install && npm start
```

### Testes

```bash
cd api && go test ./...                                                  # unitários
cd api && DYNAMODB_ENDPOINT=http://localhost:4566 go test ./internal/adapters/dynamo/   # integração com o LocalStack
cd frontend && npm test -- --watch=false --browsers=ChromeHeadless   # frontend (precisa do Chrome)
```

### Variáveis de ambiente da API

| Variável | Padrão | Para quê |
|---|---|---|
| `PORT` | `8080` | Porta da API |
| `CORS_ORIGINS` | `http://localhost:4200` | Origens que o navegador pode usar para chamar a API, separadas por vírgula |
| `DYNAMODB_ENDPOINT` | (vazio) | Endereço do DynamoDB. Vazio = guarda na memória |
| `DYNAMODB_TABLE` | `usage_events` | Tabela dos eventos |
| `DYNAMODB_TABLE_DEVELOPERS` | `developers` | Tabela dos programadores |
| `DYNAMODB_TABLE_LOGS` | `chat_logs` | Tabela dos logs do chat |
| `AWS_REGION` | `us-east-1` | Região (o LocalStack aceita qualquer uma) |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | `test` | Credenciais (o LocalStack aceita qualquer valor) |

---

## Modelagem no DynamoDB

São 3 tabelas, criadas no startup do LocalStack. O `developer_id` liga as três: **um programador tem vários eventos e vários logs** (relação 1 para N), e cada evento ou log pertence a um programador só.

```
developers (1) ──< usage_events (N)
           (1) ──< chat_logs    (N)
```

### `usage_events` (eventos do case)

| Chave | Atributo | Exemplo |
|---|---|---|
| Partição (HASH) | `developer_id` | `dev-123` |
| Ordenação (RANGE) | `sk` = `timestamp#event_id` | `2026-12-15T10:30:00Z#8f14e45f-...` |

Os outros atributos (`event_id`, `tool`, `quantity`, `cost_usd`, `timestamp`) ficam no item.

**Por que essas chaves:** as três consultas do case são sempre sobre **uma pessoa** e sempre **por data**.

- A partição por `developer_id` deixa todos os eventos de uma pessoa juntos.
- A `sk` começa pelo timestamp, sempre em UTC e no mesmo formato. Por isso, a ordem alfabética da `sk` é a ordem cronológica.
- O `#event_id` no fim garante que dois eventos no mesmo segundo não se sobrescrevam.

| Consulta do case | Como é feita |
|---|---|
| Gravar um evento | `PutItem` |
| Eventos mais recentes | `Query developer_id = :dev`, lendo de trás para frente (`ScanIndexForward=false`), com `Limit` |
| Eventos de um mês (para o resumo) | `Query developer_id = :dev AND begins_with(sk, "2026-12")`, com paginação |

Nenhuma consulta usa `Scan` (varrer a tabela inteira), e não é preciso índice secundário.

**Limitações conhecidas:**
- Não existe uma consulta "todos os developers". O case não pede.
- O mesmo `event_id` com outro timestamp vira outro item. Para garantir um `event_id` único na tabela inteira, seria preciso um item extra de controle ou um índice pelo `event_id`.
- O `POST /events` **não exige** que o `developer_id` esteja cadastrado em `developers`: o contrato do case aceita qualquer `developer_id` não vazio (os eventos viriam das ferramentas, que não conhecem o cadastro). Quem garante o vínculo é o Chat, que só envia para quem está na lista.

### `developers` (cadastro de programadores)

| Chave | Atributo | Exemplo |
|---|---|---|
| Partição (HASH) | `developer_id` | `dev-123` |

Mais o atributo `name`. Todo o CRUD é por ID (`GetItem`, `PutItem`, `DeleteItem`). O cadastro e a edição usam `ConditionExpression` (`attribute_not_exists` / `attribute_exists`), então o próprio DynamoDB recusa um ID repetido (409) ou inexistente (404), sem risco de duas requisições ao mesmo tempo passarem. A lista usa `Scan`, aceitável porque a tabela é pequena.

### `chat_logs` (mensagens do chat)

| Chave | Atributo | Exemplo |
|---|---|---|
| Partição (HASH) | `developer_id` | `dev-123` |
| Ordenação (RANGE) | `sk` = `timestamp#log_id` | `2026-12-26T14:05:31.042Z#5b1f...` |

Mesma ideia dos eventos, com o horário em milissegundos (largura fixa) para ordenar vários envios no mesmo segundo. Os logs de uma pessoa saem com uma `Query`. "Todos os logs" usa `Scan` e ordena na API: funciona para o volume do case; com muito volume, o certo seria um índice secundário (GSI) por data.

O log guarda também o **nome** do programador no momento do envio, para continuar legível se a pessoa for renomeada ou excluída.

---

## As telas

### Consumo (pedida no case) — `/consumo`

- **Developer ID** num select com os programadores cadastrados (vem do `GET /developers`, mostrando "Nome (id)"), e seletor de **Mês**. Começa em `dev-123` e no mês atual. Se a lista não carregar (API fora ou ninguém cadastrado), o select vira um campo de texto, para a tela continuar funcionando.
- **Cards de resumo:** custo total (o destaque da tela), total de eventos e última atividade.
- **Por ferramenta:** tabela com eventos, consumo na unidade de cada ferramenta (Devin em ACUs, Copilot em requisições, Bedrock em tokens), custo e a parte de cada uma no custo do mês.
- **Eventos recentes:** os 20 últimos, do mais recente para o mais antigo.
- **Estados tratados:**
  - **Carregando:** blocos piscando no lugar dos dados.
  - **Erro:** mensagem e botão **Tentar novamente**. Aparece, por exemplo, se a API estiver fora do ar.
  - **Vazio:** quando a pessoa não tem eventos no mês. Se ela tiver eventos em outros meses, a lista de eventos recentes continua aparecendo.

Depois do `seed.sh`:

| Developer ID | O que acontece |
|---|---|
| `dev-123` | Eventos em novembro e dezembro de 2026, nas 3 ferramentas (dezembro: US$ 62,55) |
| `dev-456` | Eventos em novembro e dezembro de 2026 (dezembro: US$ 29,12) |
| `dev-789` | Só em novembro: dezembro mostra o estado vazio, com os eventos recentes |
| `dev-012` (Mariana) ou um ID sem eventos | A API responde 404, e a tela mostra o estado vazio |

### Chat simulado (extra, não pedido no case) — `/chat`

Uma forma de **gerar eventos pela tela** para testar a API. Você escolhe o **programador** (um select com quem está cadastrado), uma IA (GPT, Claude, Devin ou Gemini) e um nível (Baixo, Médio ou Alto) e envia um prompt. A resposta da IA é simulada: dá certo em cerca de 70% das vezes.

Cada envio grava na API:

- **Resposta com sucesso:** um **`POST /events`** de verdade (o consumo, para a tela de Consumo) e um **`POST /logs`** (a mensagem, para a tela de Logs), ligado ao evento pelo `event_id`.
- **Falha simulada da IA:** só o `POST /logs`, com status de erro e custo zero.
- Sem ninguém cadastrado, a tela avisa e não deixa enviar.
- **Ferramenta:** a API só aceita as 3 do case, então cada IA é gravada como uma delas:

| IA no chat | Gravada como | Unidade |
|---|---|---|
| GPT | `copilot` (o Copilot usa modelos GPT) | requisições |
| Claude | `bedrock` | tokens |
| Devin | `devin` | ACUs |
| Gemini | `bedrock` | tokens |

- Embaixo de cada resposta aparece "Gravado na API para Kaique de Lima como copilot". Se a API recusar ou estiver fora do ar, aparece o motivo, e a resposta continua na conversa.

Depois de enviar, abra **Consumo** com o mesmo ID para ver o evento no resumo, ou **Logs** para ver a mensagem.

### Cadastrar programadores (extra) — `/programadores`

CRUD do cadastro: a lista em ordem alfabética, um formulário para **cadastrar** (ID e nome) e, em cada linha, **Editar** (só o nome: o ID está gravado nos eventos e logs) e **Excluir** (pede confirmação; os eventos e logs da pessoa continuam guardados). Os erros da API aparecem em português embaixo do formulário, como "ID: já existe um programador com esse ID."

O cadastro começa com:

| ID | Nome |
|---|---|
| `dev-123` | Kaique de Lima |
| `dev-456` | Evellyn Cristina |
| `dev-789` | Juliano Lanzi |
| `dev-012` | Mariana Elisa |

Os três primeiros IDs são os do `seed.sh`, então os eventos de exemplo já ficam ligados a essas pessoas. A Mariana começa sem eventos.

### Logs (extra) — `/logs`

Tudo o que foi enviado no Chat, do mais recente para o mais antigo: quando, quem, qual IA e nível, **o que foi digitado**, se a IA respondeu ou falhou, o consumo e o custo. Tem filtro por programador e os totais do que está na tela (mensagens, respondidas e custo). Mostra as 100 mais recentes.

Estes são logs **de negócio**, guardados no banco. Os logs que o case pede (estruturados, em JSON, de cada requisição) são outra coisa: a API já escreve no terminal uma linha JSON por requisição, e o `POST /logs` também gera uma (sem o prompt).

### Tabela (extra) — `/tabela`

As tabelas do DynamoDB (`usage_events`, `developers` e `chat_logs`) dentro de um **iframe**, para ver o que está gravado sem usar a linha de comando. Quem desenha a tabela é o [dynamodb-admin](https://github.com/aaronshaf/dynamodb-admin), que roda no container `dynamo-ui` (porta 8001) apontando para o LocalStack. Também dá para abrir direto em http://localhost:8001.

Ele é uma ferramenta de desenvolvimento: lê e **edita ou apaga** qualquer item, sem login. Por isso só existe no `docker-compose.yml`, nunca iria para produção.

---

## Estrutura do projeto

```
/
├── api/                      # API em Go (detalhes abaixo) + Dockerfile
├── frontend/              # Frontend Angular + Dockerfile + nginx.conf
├── infra/localstack/
│   └── init-aws.sh           # cria as 3 tabelas e o cadastro inicial (a "migration")
├── requisicoes/              # uma chamada por arquivo (.http), separadas por recurso
│   ├── saude/  eventos/  programadores/  logs/
│   └── README.md             # como usar (VS Code REST Client ou IntelliJ)
├── scripts/
│   └── seed.sh               # 16 eventos válidos e 3 inválidos pelo POST /events
└── docker-compose.yml        # sobe tudo
```

### API (arquitetura hexagonal)

O núcleo (domínio e casos de uso) não conhece HTTP nem banco. Ele fala com o mundo de fora por **portas** (interfaces), e cada tecnologia entra como um **adaptador** que implementa uma porta.

```
api/
├── cmd/api/main.go                  # lê a configuração e liga as peças: DAO → service → controller
└── internal/
    ├── domain/                      # NÚCLEO: entidades e regras puras
    │   ├── evento.go                # Evento (os campos do case) e as ferramentas aceitas
    │   ├── resumo.go                # Resumo do mês e o cálculo (CalcularResumo)
    │   ├── programador.go           # Programador (ID e nome)
    │   ├── registro_chat.go         # RegistroChat: uma linha do log do chat
    │   └── erros.go                 # ErroValidacao (todos os erros) e ErrNaoEncontrado
    ├── ports/                       # PORTAS: uma de entrada (Servico) e uma de saída (Repositorio) por recurso
    │   ├── eventos.go
    │   ├── programadores.go
    │   └── logs.go
    ├── service/                     # CASOS DE USO: validam as regras e chamam o DAO
    │   ├── evento_service.go
    │   ├── programador_service.go
    │   └── log_service.go           # confere se o programador está cadastrado
    └── adapters/
        ├── web/                     # ADAPTADOR DE ENTRADA (HTTP): um par controller + DTO por recurso
        │   ├── evento_controller.go,      evento_dto.go       # endpoints do case
        │   ├── programador_controller.go, programador_dto.go  # CRUD /developers
        │   ├── log_controller.go,         log_dto.go          # /logs
        │   ├── respostas.go         # comum: ler JSON (400/413), traduzir erros em status
        │   └── security.go          # CORS e log das requisições
        ├── dynamo/                  # ADAPTADOR DE SAÍDA: DAOs do DynamoDB (usados no Docker)
        │   ├── cliente.go           # cliente do SDK da AWS apontando para o LocalStack
        │   ├── evento_dao.go
        │   ├── programador_dao.go
        │   └── log_dao.go
        └── memoria/                 # ADAPTADOR DE SAÍDA: DAOs em memória (go run sem banco)
            ├── evento_dao.go
            ├── programador_dao.go
            └── log_dao.go
```

Cada recurso tem um DAO em memória e um no DynamoDB, implementando a mesma porta. O `main.go` escolhe pela variável `DYNAMODB_ENDPOINT`. Os services e as controllers não sabem qual está em uso.

O caminho de um `POST /events`:

1. **`security.go`** confere a origem (CORS) e registra a requisição no log.
2. **`evento_controller.go`** lê o JSON para o **DTO**.
3. O **DTO** aponta os campos vazios, e o **service** aponta as regras quebradas. A controller junta tudo e, se houver erro, responde **400 com todos os erros de uma vez**, como o case pede.
4. O **service** monta o `Evento` e chama o **DAO** pela porta `EventoRepositorio`.
5. A controller responde **201** com o evento gravado.

| Endpoint | Respostas |
|---|---|
| `POST /events` | 201 gravado; 400 com a lista de erros |
| `GET /developers/{id}/events?limit=20` | 200 do mais recente para o mais antigo; 400 se `limit` não for de 1 a 100; 404 se não houver eventos |
| `GET /developers/{id}/summary?month=YYYY-MM` | 200 com o resumo (mês atual se não informar); 400 para mês inválido; 404 se não houver eventos |
| `GET /health` | 200 quando o DynamoDB responde (`DescribeTable`); 503 se não responder |
| `GET /developers` | 200 com a lista de programadores, em ordem alfabética |
| `POST /developers` | 201 cadastrado; 400 com a lista de erros; 409 se o ID já existir |
| `GET /developers/{id}` | 200; 404 |
| `PUT /developers/{id}` | 200 com o nome novo; 400; 404 |
| `DELETE /developers/{id}` | 204; 404 |
| `POST /logs` | 201 gravado; 400 com a lista de erros (inclusive "developer_id não está cadastrado") |
| `GET /logs?developer_id=&limit=50` | 200 do mais recente para o mais antigo; sem `developer_id`, de todo mundo; 400 se `limit` não for de 1 a 200 |

Qualquer `POST` ou `PUT` com corpo acima de 1 MB recebe **413**. Para testar cada endpoint à mão, use os arquivos da pasta [`requisicoes/`](requisicoes/README.md).

### Frontend (3 pastas)

Tudo fica em **3 pastas**, uma por tipo de arquivo. Dentro de `ts/`, as URLs da API ficam em `endpoints/` e as chamadas HTTP em `services/`. Cada componente tem o mesmo nome nas 3: `html/cards-resumo.html` + `ts/cards-resumo.ts`, com os estilos em `css/consumo.css`.

```
frontend/src/app/
├── html/
│   ├── app.html                 # barra lateral com o menu + a tela da rota
│   ├── pagina-consumo.html      # tela de consumo: filtros e os 4 estados
│   ├── cards-resumo.html        # custo total, eventos, última atividade
│   ├── tabela-ferramentas.html  # detalhamento por ferramenta
│   ├── lista-eventos.html       # eventos recentes
│   ├── pagina-chat.html         # tela de chat (extra)
│   ├── pagina-programadores.html  # Cadastrar programadores (extra)
│   └── pagina-logs.html         # Logs do chat (extra)
├── css/
│   ├── global.css               # fonte, Tailwind, cores e regras base
│   ├── app.css                  # estrutura, barra lateral, menu e botões
│   ├── consumo.css              # tela de consumo e seus componentes
│   ├── chat.css                 # tela de chat
│   ├── cadastro.css             # Cadastrar programadores
│   └── logs.css                 # Logs
└── ts/
    ├── app.ts, app.routes.ts, app.config.ts   # raiz, rotas e configuração
    ├── pagina-consumo.ts        # estado da tela e a consulta (resumo + eventos juntos)
    ├── cards-resumo.ts          # componente: recebe o resumo
    ├── tabela-ferramentas.ts    # componente: recebe o resumo e monta as linhas
    ├── lista-eventos.ts         # componente: recebe os eventos
    ├── endpoints/               # URLs da API: uma função por requisição
    │   ├── api.ts               # endereço da API (http://localhost:8080)
    │   ├── eventos.ts           # registrarEvento, resumoDoMes, eventosRecentes
    │   ├── programadores.ts     # listar, cadastrar, editar e excluir programador
    │   └── logs.ts              # registrarLog, listarLogs
    ├── services/                # fazem as chamadas HTTP usando os endpoints
    │   ├── consumo.service.ts   # eventos do case
    │   ├── programadores.service.ts
    │   ├── logs.service.ts
    │   ├── chat.service.ts      # respostas simuladas da IA (não chama a API)
    │   ├── erros-api.ts         # erro HTTP → frase para a tela
    │   └── *.spec.ts
    ├── formatacao.ts            # US$, quantidades, datas e meses em pt-BR
    ├── tipos.ts                 # tipos do case (Summary, UsageEvent…) e do chat
    ├── dados.ts                 # nomes e unidades das ferramentas; IAs do chat
    ├── pagina-chat.ts, resumo-chat.ts   # chat (extra)
    ├── pagina-programadores.ts          # CRUD de programadores (extra)
    ├── pagina-logs.ts                   # logs do chat (extra)
    └── *.spec.ts                # testes, ao lado do código que testam
```

---

## Decisões tomadas

| Decisão | Por quê |
|---|---|
| **CORS na API (em vez de proxy no Angular)** | O navegador chama a API direto em `http://localhost:8080`, e a API libera só as origens de `CORS_ORIGINS` (o Angular em `:4200`). Funciona igual com `ng serve` e com Docker. Com o nginx servindo arquivos estáticos, um proxy exigiria mais configuração. |
| **API em arquitetura hexagonal** | O núcleo não depende de HTTP nem de banco. Trocar o DAO em memória pelo do DynamoDB mudou só o `main.go`, e os testes do service rodam sem banco. |
| **Chaves `developer_id` + `timestamp#event_id`** | Atende as 3 consultas do case com `Query`, sem `Scan` e sem índice extra. Veja [Modelagem no DynamoDB](#modelagem-no-dynamodb). |
| **Tabela criada pelo LocalStack, não pela API** | O script `init-aws.sh` roda quando o LocalStack fica pronto, e o healthcheck segura a API até a tabela existir. A API não precisa de permissão para criar tabelas, como seria em produção. |
| **DAO em memória quando não há `DYNAMODB_ENDPOINT`** | Permite rodar `go run` sem Docker para desenvolver. É a mesma porta do DAO do DynamoDB. |
| **Validação dividida entre DTO e service** | O DTO cuida do formato da requisição (campos vazios). O service cuida das regras do negócio (UUID, ferramenta, valores, data). A controller junta as duas listas sem repetir o mesmo campo. |
| **Imagens Docker em duas etapas** | A API compila numa imagem do Go e roda numa imagem `distroless` sem shell e sem root. O Angular compila numa imagem do Node e é servido pelo nginx. As imagens finais ficam pequenas e com pouca superfície de ataque. |
| **Versões fixas das imagens** | `localstack/localstack:4.9`, `golang:1.25-alpine`, `node:24-alpine`, `nginx:1.29-alpine`. O `docker compose up` de quem avalia sobe o mesmo ambiente testado aqui. |
| **Go 1.25 no `go.mod`** | O SDK da AWS para Go exige 1.25 ou mais. Continua dentro do "Go 1.22+" do case. |
| **Relógio injetado no service** | A regra "timestamp não pode estar no futuro" depende de "agora". Os testes passam um horário fixo e não quebram conforme o dia. |
| **Angular 20** em vez do mais recente | O Angular CLI mais novo exige Node 24.15+, e a máquina tem Node 24.11. O Angular 20 roda nessa versão e atende o "Angular 17+" do case. |
| **3 pastas no front: `html/`, `css/` e `ts/`** | Cada tipo de arquivo tem o seu lugar, e cada componente tem o mesmo nome nas pastas. |
| **Tela de consumo dividida em 3 componentes** | O case avalia "componentes, service, tipagem e estados". A página guarda o estado e faz a consulta; os componentes só recebem dados (`input`) e mostram. |
| **Resumo e eventos buscados juntos (`forkJoin`)** | A tela só sai do carregando quando os dois chegam. Uma nova consulta cancela a anterior. |
| **404 tratado como vazio, não como erro** | Para a API, 404 é "developer sem dados". Para quem usa a tela, isso é uma busca sem resultado, não uma falha. |
| **Tipos com os nomes do JSON do case** | `Summary`, `UsageEvent` e `ToolSummary` usam `total_cost_usd`, `by_tool`… exatamente como a API responde, sem conversão. |
| **CSS puro com classes nomeadas** | Nomes em português (`.resumo`, `.tabela`, `.estado-erro`) em vez de classes Tailwind espalhadas no HTML. O Tailwind continua para o reset e as cores (`@theme`). |
| **Valores em formato brasileiro** | `US$ 1.234,50`, `60.500 tokens`, `22 de dez. de 2026, 11:05`. |
| **Chat grava eventos reais, com cada IA ligada a uma ferramenta do case** | Era preciso testar o `POST /events` pela tela. Em vez de criar ferramentas novas na API (o case fixa `devin`, `copilot` e `bedrock`), o chat traduz a IA para uma delas. |
| **Programadores numa tabela própria, ligada pelo `developer_id`** | O ID do cadastro é o mesmo `developer_id` dos eventos, então não foi preciso mudar os endpoints do case. O CRUD ficou em `/developers`, ao lado de `/developers/{id}/events` e `/summary`. |
| **Cadastro inicial pelo `init-aws.sh`** | Assim os 4 programadores existem logo depois do `docker compose up`, sem passo manual. No modo em memória, o `main.go` cadastra os mesmos 4. |
| **Editar só o nome, nunca o ID** | O ID está gravado nos eventos e nos logs. Mudá-lo quebraria o vínculo. |
| **Excluir apaga só o cadastro** | Os eventos e logs são histórico de custo. Apagar junto esconderia gasto que aconteceu. O log guarda o nome do momento do envio para continuar legível. |
| **Logs do chat como um recurso separado (`/logs`)** | O evento do case tem formato fixo (sem prompt). Em vez de mudar esse contrato, a mensagem digitada fica num log próprio, ligado ao evento pelo `event_id`. |
| **A API gera `log_id` e o horário do log** | Quem chama não pode inventar o horário nem repetir um ID. |
| **Erros centralizados em `respostas.go`** | As três controllers traduzem os erros do núcleo do mesmo jeito: 400 (validação), 404, 409, 413 e 500. |
| **Uma pasta de requisições `.http`** | Cada endpoint tem um arquivo pronto para rodar no editor, separado por recurso, para testar sem depender da tela. |
| **`.gitattributes` com `*.sh eol=lf`** | No Windows o Git converte quebras de linha para CRLF, e scripts com CRLF quebram dentro dos containers Linux. |

---

## Testes

### API

- **`service/evento_service_test.go`:** o evento do case é aceito; um evento com 5 problemas devolve os 5 erros de uma vez; casos de limite (custo 0 aceito, timestamp sem fuso recusado, "agora" aceito); evento inválido não é gravado; **cálculo do resumo** (total, por ferramenta, ignora outro mês, última atividade); mês sem eventos devolve zeros; mês atual por padrão; 400 e 404; ordem e limite dos eventos.
- **`web/evento_controller_test.go`:** a API montada de ponta a ponta: 201, 400 juntando erros do DTO e do service sem repetir campo, JSON quebrado, gravar e consultar, status de erro das consultas e CORS liberando só a origem configurada.
- **`service/programador_service_test.go`:** espaços sobrando no nome são limpos; ID e nome inválidos devolvem os dois erros de uma vez; ID repetido dá conflito; editar ou excluir quem não existe dá 404; lista em ordem alfabética.
- **`service/log_service_test.go`:** o log guarda o nome do programador e o horário da API; programador não cadastrado é recusado; um log com 7 problemas devolve os 7; falha da IA é aceita sem consumo; ordem, filtro por programador e limite.
- **`web/programador_log_controller_test.go`:** o CRUD inteiro em sequência (201, 409, 200, 404, 204), cadastro vazio com os dois erros, `POST` e `GET /logs`, log vazio com os 5 obrigatórios, **413** para corpo acima de 1 MB e CORS liberando `PUT` e `DELETE`.
- **`dynamo/*_dao_test.go` (integração):** gravam no LocalStack. Eventos: ordem dos recentes, filtro por mês (um evento de 30/11 às 23:59 fica fora de dezembro) e `Ping`. Programadores: o CRUD com as condições do DynamoDB (repetido e inexistente). Logs: três envios no mesmo segundo saem na ordem certa dos milissegundos. Só rodam com `DYNAMODB_ENDPOINT` definido.

### Frontend

49 testes unitários, todos passando:

- **`pagina-consumo.spec`:** consulta `dev-123` no mês atual ao abrir; mostra cards, tabela (do maior custo para o menor) e eventos; estado vazio; 404 tratado como vazio; erro 500 com "Tentar novamente"; consulta com o developer e o mês digitados; o select com os programadores do `GET /developers` (e passa para o primeiro se `dev-123` não estiver cadastrado); volta para o campo de texto se a lista não carregar.
- **`consumo.service.spec`:** URLs e parâmetros iguais aos do case, limite padrão 20 e `developer_id` escapado na URL.
- **`formatacao.spec`:** dólar, quantidade (singular e plural), mês por extenso e mês atual.
- **`app.spec`:** a barra lateral com as 5 telas.
- **`pagina-tabela.spec`:** o iframe e o link apontam para o dynamodb-admin.
- **`pagina-chat.spec`:** o select lista os programadores e começa pelo primeiro; sem ninguém cadastrado, não deixa enviar; a resposta vira um `POST /events` no formato do case e um `POST /logs` com o mesmo `event_id`, para o programador escolhido; falha da IA grava só o log, com custo zero; API fora do ar ou log não salvo aparecem na mensagem.
- **`pagina-programadores.spec`:** lista, estado vazio e de erro; cadastrar com `POST` (e a pessoa entra em ordem alfabética); erros da API em português; editar com `PUT` só o nome, com o ID travado; excluir com `DELETE` só depois de confirmar.
- **`pagina-logs.spec`:** mostra prompt, resultado, consumo e custo de cada mensagem e os totais; filtra por programador (`developer_id` na URL); estados vazio e de erro.
- **Chat (extra):** `chat.service.spec` e `resumo-chat.spec`.

### Validação manual com tudo no Docker

`docker compose up`, `seed.sh` (16 eventos gravados e 3 recusados) e a tela no navegador em todos os estados: com dados (`dev-123`, `dev-456`), vazio com eventos recentes (`dev-789` em dezembro), vazio por 404 e erro com a API parada. Os dados continuaram lá depois de reiniciar a API, porque ficam no DynamoDB.

---

## Histórico do processo

1. **Projeto criado.** Angular 20 com Tailwind v4 e um "Hello World" para validar o setup.
2. **Leitura do case.** O enunciado virou o guia: cada ideia nova passou a ser comparada com o que o case pede.
3. **Primeira tela de chat.** Escolha de IA e modelo, envio com sucesso ou erro aleatório e componentes separados em `shared/ui` e `features/chat`.
4. **Primeiro redesenho.** Componentes renomeados para português, um menu lateral e um "Tentar novamente" nos erros.
5. **Repositório Git criado** com a `main` (commit inicial) e a branch `feat/visual-e-mais-ias`.
6. **Skill `frontend-design` instalada** (`npx skills add https://github.com/anthropics/skills --skill frontend-design`) e usada como guia de design.
7. **Segundo redesenho.** A lista lateral de modelos foi trocada por 4 IAs com níveis. Entraram o consumo por resposta, o total animado e a fita de gasto.
8. **Bug encontrado e corrigido.** A fita ocupava só uma pontinha da barra porque os pesos do `flex-grow` somavam menos de 1.
9. **Aviso do editor nos `tsconfig`.** Versões novas do TypeScript pedem um `rootDir` explícito quando há `outDir`. Foi adicionado `"rootDir": "./src"`.
10. **Simplificação em 3 pastas.** A estrutura tinha ficado grande demais (core, shared, features, layout, 12 componentes). Tudo foi juntado em `html/`, `css/` e `ts/`.
11. **Tela de consumo do case.** A tela pedida virou a principal, com 3 componentes, `ConsumoService` com `HttpClient` e, temporariamente, uma API simulada por interceptor. O chat ficou como tela extra em `/chat`.
12. **Estrutura inicial da API em Go.** Arquitetura hexagonal com domínio, portas, service, controller, DTO, DAO em memória e CORS. O Go foi instalado com `winget install GoLang.Go`.
13. **DynamoDB, Docker e ligação com o front.** Novo DAO do DynamoDB (a hexagonal permitiu trocar só o `main.go`), a tabela criada pelo LocalStack no startup, Dockerfiles da API e do front, `docker-compose.yml` e `scripts/seed.sh`. O front deixou a API simulada e passou a chamar a API em Go por CORS. Tudo foi validado com `docker compose up`, o seed e a tela no navegador.
14. **Chat gravando na API.** Para testar o `POST /events` pela tela, cada resposta do chat passou a gravar um evento real, com um campo "Developer" (ou rodízio entre `dev-123`, `dev-456` e `dev-789`). Cada IA foi ligada a uma ferramenta aceita pelo case. No teste no navegador, a caixa de prompt ficou uma vez com o texto antigo depois de enviar: o Angular não redesenha o campo quando o valor do binding continua `''`. Agora o envio também limpa o campo direto.

15. **Programadores, logs do chat e barra lateral.** O banco foi limpo e entrou um cadastro de programadores (CRUD em `/developers`, tabela `developers`) com Kaique de Lima, Evellyn Cristina, Juliano Lanzi e Mariana Elisa. O chat trocou o campo de texto e o rodízio por um select com essas pessoas, e cada envio passou a gravar também um log (`/logs`, tabela `chat_logs`) com o prompt, a IA, o resultado e o custo. Entraram as telas **Cadastrar programadores** e **Logs**, o menu virou uma barra lateral e a pasta `requisicoes/` ganhou uma chamada pronta por endpoint. No backend, cada recurso ganhou o seu par controller + DTO, a tradução de erros foi centralizada e o corpo grande demais passou a responder 413. A relação pedida como "1 para 1" é, na prática, **1 para N**: uma pessoa tem vários chats, e cada chat é de uma pessoa só.
16. **Pasta `frontend`, endpoints e services.** A pasta `hello-world` (nome do projeto de teste do começo) virou `frontend`, como na estrutura sugerida pelo case. Dentro de `ts/`, as URLs da API foram para `endpoints/` (uma função por requisição) e as chamadas HTTP para `services/`. As telas e os testes não mudaram de comportamento.
17. **Select no Consumo e aba Tabela.** O Developer ID do Consumo virou um select alimentado pelo `GET /developers`. Entrou a aba **Tabela**, com um iframe do dynamodb-admin (um quarto container no compose) para ver as tabelas do DynamoDB pela tela.
---

## Como usei IA

Este projeto foi desenvolvido com o **Claude Code** (modelo Claude Opus 5.5), conversando em português dentro do app desktop.

- **O que eu decidi:** a ideia da tela de chat, as IAs e os níveis, as cores (preto, branco e violeta), nomes em português, a estrutura em 3 pastas, a arquitetura hexagonal na API, CORS em vez de proxy e quando trocar de direção (ex.: tirar a lista lateral, simplificar as pastas, priorizar a tela do case).
- **O que a IA fez:** gerou o código Angular e Go, os testes, os Dockerfiles, o compose, os scripts e este README. Também sugeriu a modelagem do DynamoDB, a divisão da tela em componentes e a fita de gasto, explicou conceitos novos para mim (LocalStack, portas e adaptadores) e instalou a skill `frontend-design`.
- **Como validei:** cada etapa terminou com build, testes e uso real: a tela no navegador em todos os estados, a API chamada com `curl` e, no fim, tudo rodando no Docker com o seed. Foi assim que apareceram o bug da fita, os problemas de espaçamento nos números e o bug da API simulada.
- **Desvios do case:** pedi para a IA avisar quando uma ideia fugisse do enunciado. Foi assim que a tela de consumo virou prioridade: a de chat não é pedida, e a API do case aceita só `devin`, `copilot` e `bedrock`.

---

## O que falta

Pedido pelo case e feito:

- [x] **`docker compose up`** subindo LocalStack, API e frontend, sem passos manuais
- [x] **DynamoDB no LocalStack**, com a tabela criada no startup e a modelagem explicada acima
- [x] **API em Go** com os 4 endpoints, validação com todos os erros, status 400/404 e `/health` checando o DynamoDB
- [x] **Frontend Angular consumindo a API**, com a tela de consumo e os estados de carregando, erro e vazio
- [x] **`scripts/seed.sh`** com 16 eventos válidos (3 devs, 3 ferramentas, 2 meses) e 3 inválidos
- [x] **Configuração por variáveis de ambiente** e **logs em JSON**
- [x] **Testes** no backend (validação e resumo) e no frontend

Melhorias que ficaram de fora:

- [ ] Limitar o tamanho de `developer_id` e `event_id` (hoje só o corpo é limitado a 1 MB)
- [ ] Completar os timeouts do servidor HTTP e fazer o desligamento gracioso (terminar as requisições antes de sair)
- [ ] Autenticação e limite de requisições. O case não pede; em produção a API ficaria atrás de um gateway com token ou SSO. **O CORS não protege a API**: ele só controla o que o navegador permite; `curl` e scripts chamam normalmente.
- [ ] Decidir se o chat, o cadastro de programadores e os logs ficam no projeto final. Nenhum deles é pedido pelo case; hoje servem para gerar e acompanhar eventos pela tela.

Feito além do case:

- [x] **Cadastro de programadores** (CRUD) e **logs do chat**, com telas, tabelas no DynamoDB e testes
- [x] **413** para corpo grande demais, em vez de "JSON inválido"
