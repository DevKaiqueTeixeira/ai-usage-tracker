# AI Usage Tracker

Case técnico para a vaga de Engenharia JR (Squad AI Coding Tools). O sistema registra eventos de consumo de ferramentas de IA (Devin, Copilot, Bedrock) e mostra quanto cada pessoa desenvolvedora está gastando.

São três partes, que sobem juntas com `docker compose up`:

| Parte | Tecnologia | Endereço |
|---|---|---|
| Banco | DynamoDB rodando no **LocalStack** | http://localhost:4566 |
| API | Go, arquitetura hexagonal | http://localhost:8080 |
| Frontend | Angular 20, servido pelo nginx | http://localhost:4200 |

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

As portas 4200, 4566 e 8080 precisam estar livres.

### Ordem de subida

1. O **LocalStack** liga e roda [`infra/localstack/init-aws.sh`](infra/localstack/init-aws.sh), que cria a tabela `usage_events`.
2. O healthcheck do LocalStack só fica verde quando a tabela existe. Só então a **API** sobe.
3. O **frontend** sobe depois da API.

### Rodar sem Docker (desenvolvimento)

```bash
# API: sem DYNAMODB_ENDPOINT, guarda os eventos na memória
cd api && go run ./cmd/api

# API usando o LocalStack do Docker
docker compose up -d localstack
cd api && DYNAMODB_ENDPOINT=http://localhost:4566 go run ./cmd/api

# Frontend
cd hello-world && npm install && npm start
```

### Testes

```bash
cd api && go test ./...                                                  # unitários
cd api && DYNAMODB_ENDPOINT=http://localhost:4566 go test ./internal/adapters/dynamo/   # integração com o LocalStack
cd hello-world && npm test -- --watch=false --browsers=ChromeHeadless   # frontend (precisa do Chrome)
```

### Variáveis de ambiente da API

| Variável | Padrão | Para quê |
|---|---|---|
| `PORT` | `8080` | Porta da API |
| `CORS_ORIGINS` | `http://localhost:4200` | Origens que o navegador pode usar para chamar a API, separadas por vírgula |
| `DYNAMODB_ENDPOINT` | (vazio) | Endereço do DynamoDB. Vazio = guarda na memória |
| `DYNAMODB_TABLE` | `usage_events` | Nome da tabela |
| `AWS_REGION` | `us-east-1` | Região (o LocalStack aceita qualquer uma) |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | `test` | Credenciais (o LocalStack aceita qualquer valor) |

---

## Modelagem no DynamoDB

Tabela `usage_events`, criada no startup do LocalStack:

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

---

## As telas

### Consumo (pedida no case) — `/consumo`

- Campo **Developer ID** e seletor de **Mês** (começa em `dev-123` e no mês atual).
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
| qualquer outro | A API responde 404, e a tela mostra o estado vazio |

### Chat simulado (extra, não pedido no case) — `/chat`

Uma forma de **gerar eventos pela tela** para testar a API. Você escolhe uma IA (GPT, Claude, Devin ou Gemini) e um nível (Baixo, Médio ou Alto) e envia um prompt. A resposta da IA é simulada: dá certo em cerca de 70% das vezes.

Cada resposta com sucesso vira um **`POST /events` de verdade**:

- **Developer:** o que você digitar no campo "Developer". Se o campo ficar vazio, os envios **revezam** entre `dev-123`, `dev-456` e `dev-789`. A tela mostra para quem vai o próximo envio.
- **Ferramenta:** a API só aceita as 3 do case, então cada IA é gravada como uma delas:

| IA no chat | Gravada como | Unidade |
|---|---|---|
| GPT | `copilot` (o Copilot usa modelos GPT) | requisições |
| Claude | `bedrock` | tokens |
| Devin | `devin` | ACUs |
| Gemini | `bedrock` | tokens |

- Embaixo de cada resposta aparece "Gravado na API para dev-123 como copilot". Se a API recusar ou estiver fora do ar, aparece o motivo, e a resposta continua na conversa.
- As falhas simuladas da IA **não** são gravadas.

Depois de enviar, abra a tela de **Consumo** com o mesmo developer para ver o evento no resumo.

---

## Estrutura do projeto

```
/
├── api/                      # API em Go (detalhes abaixo) + Dockerfile
├── hello-world/              # Frontend Angular + Dockerfile + nginx.conf
├── infra/localstack/
│   └── init-aws.sh           # cria a tabela quando o LocalStack fica pronto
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
    │   └── erros.go                 # ErroValidacao (todos os erros) e ErrNaoEncontrado
    ├── ports/ports.go               # PORTAS: EventoServico (entrada) e EventoRepositorio (saída)
    ├── service/
    │   └── evento_service.go        # CASOS DE USO: valida as regras e chama o DAO
    └── adapters/
        ├── web/                     # ADAPTADOR DE ENTRADA (HTTP)
        │   ├── evento_controller.go # recebe os endpoints e devolve os status
        │   ├── evento_dto.go        # JSON de entrada/saída; valida campos vazios
        │   └── security.go          # CORS e log das requisições
        ├── dynamo/                  # ADAPTADOR DE SAÍDA: DAO do DynamoDB (usado no Docker)
        │   ├── cliente.go           # cliente do SDK da AWS apontando para o LocalStack
        │   └── evento_dao.go        # PutItem e Query, com a modelagem acima
        └── memoria/
            └── evento_dao.go        # ADAPTADOR DE SAÍDA: DAO em memória (go run sem banco)
```

Os dois DAOs implementam a mesma porta (`EventoRepositorio`). O `main.go` escolhe um deles pela variável `DYNAMODB_ENDPOINT`. O service e a controller não sabem qual está em uso.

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

### Frontend (3 pastas)

Tudo fica em **3 pastas**, uma por tipo de arquivo. Cada componente tem o mesmo nome nas 3: `html/cards-resumo.html` + `ts/cards-resumo.ts`, com os estilos em `css/consumo.css`.

```
hello-world/src/app/
├── html/
│   ├── app.html                 # topo com o menu + a tela da rota
│   ├── pagina-consumo.html      # tela de consumo: filtros e os 4 estados
│   ├── cards-resumo.html        # custo total, eventos, última atividade
│   ├── tabela-ferramentas.html  # detalhamento por ferramenta
│   ├── lista-eventos.html       # eventos recentes
│   └── pagina-chat.html         # tela de chat (extra)
├── css/
│   ├── global.css               # fonte, Tailwind, cores e regras base
│   ├── app.css                  # estrutura, topo, menu e botões
│   ├── consumo.css              # tela de consumo e seus componentes
│   └── chat.css                 # tela de chat
└── ts/
    ├── app.ts, app.routes.ts, app.config.ts   # raiz, rotas e configuração
    ├── pagina-consumo.ts        # estado da tela e a consulta (resumo + eventos juntos)
    ├── cards-resumo.ts          # componente: recebe o resumo
    ├── tabela-ferramentas.ts    # componente: recebe o resumo e monta as linhas
    ├── lista-eventos.ts         # componente: recebe os eventos
    ├── consumo.service.ts       # chamadas HTTP à API em Go
    ├── formatacao.ts            # US$, quantidades, datas e meses em pt-BR
    ├── tipos.ts                 # tipos do case (Summary, UsageEvent…) e do chat
    ├── dados.ts                 # nomes e unidades das ferramentas; IAs do chat
    ├── pagina-chat.ts, chat.service.ts, resumo-chat.ts   # chat (extra)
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
| **Chat grava eventos reais, com cada IA ligada a uma ferramenta do case** | Era preciso testar o `POST /events` pela tela. Em vez de criar ferramentas novas na API (o case fixa `devin`, `copilot` e `bedrock`), o chat traduz a IA para uma delas. Sem developer digitado, o rodízio entre os 3 devs do seed espalha os dados. |
| **`.gitattributes` com `*.sh eol=lf`** | No Windows o Git converte quebras de linha para CRLF, e scripts com CRLF quebram dentro dos containers Linux. |

---

## Testes

### API

- **`service/evento_service_test.go`:** o evento do case é aceito; um evento com 5 problemas devolve os 5 erros de uma vez; casos de limite (custo 0 aceito, timestamp sem fuso recusado, "agora" aceito); evento inválido não é gravado; **cálculo do resumo** (total, por ferramenta, ignora outro mês, última atividade); mês sem eventos devolve zeros; mês atual por padrão; 400 e 404; ordem e limite dos eventos.
- **`web/evento_controller_test.go`:** a API montada de ponta a ponta: 201, 400 juntando erros do DTO e do service sem repetir campo, JSON quebrado, gravar e consultar, status de erro das consultas e CORS liberando só a origem configurada.
- **`dynamo/evento_dao_test.go` (integração):** grava no LocalStack e confere a ordem dos recentes, o filtro por mês (um evento de 30/11 às 23:59 fica fora de dezembro) e o `Ping`. Só roda com `DYNAMODB_ENDPOINT` definido.

### Frontend

36 testes unitários, todos passando:

- **`pagina-consumo.spec`:** consulta `dev-123` no mês atual ao abrir; mostra cards, tabela (do maior custo para o menor) e eventos; estado vazio; 404 tratado como vazio; erro 500 com "Tentar novamente"; consulta com o developer e o mês digitados.
- **`consumo.service.spec`:** URLs e parâmetros iguais aos do case, limite padrão 20 e `developer_id` escapado na URL.
- **`formatacao.spec`:** dólar, quantidade (singular e plural), mês por extenso e mês atual.
- **`app.spec`:** o topo e o menu com as duas telas.
- **`pagina-chat.spec`:** a resposta vira um `POST /events` no formato do case (UUID, timestamp sem milissegundos, GPT gravado como `copilot`); o rodízio `dev-123` → `dev-456` → `dev-789` → `dev-123`; o developer digitado vale para todos os envios; API fora do ar mostra o motivo sem perder a resposta; falha simulada da IA não grava nada.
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
- [ ] Responder 413 para corpo grande demais, em vez de "JSON inválido"
- [ ] Autenticação e limite de requisições. O case não pede; em produção a API ficaria atrás de um gateway com token ou SSO. **O CORS não protege a API**: ele só controla o que o navegador permite; `curl` e scripts chamam normalmente.
- [ ] Renomear a pasta `hello-world` para `frontend`, como na estrutura sugerida pelo case
- [ ] Decidir se o chat fica no projeto final. Ele não é pedido, mas hoje serve para gerar eventos pela tela.
