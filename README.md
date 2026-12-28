# AI Usage Tracker

![CI](../../actions/workflows/ci.yml/badge.svg)

Case técnico para a vaga de Engenharia JR (Squad AI Coding Tools). O sistema registra eventos de consumo de ferramentas de IA (Devin, Copilot, Bedrock) e mostra quanto cada pessoa desenvolvedora está gastando.

## Como usei a IA

Eu usei a IA neste case mais como uma ferramenta para escrever código baseado em uma arquitetura que eu já conhecia e usava na faculdade e no meu trabalho antigo como dev júnior, em uma empresa do Ceará. Lá a gente separava services, endpoints, front-end, types e as ações em TS, então fui orientando a IA e corrigindo para seguir o mesmo padrão que eu conheço — não que ele seja o melhor.

Para o backend, eu estudava bastante arquitetura hexagonal e SOLID em Java. Como nunca tive projetos em Go, resolvi projetar como se fosse Java, separando todas as funcionalidades: a controller recebendo a requisição da API, o DTO verificando os valores, os services aplicando as regras de negócio, o DAO registrando no banco etc. Basicamente foi assim: aplicando aos poucos o que eu já tinha de conhecimento, e usando o que o case pede para melhorar o meu código.

O registro detalhado de cada etapa está em [Como usei IA — detalhes](#como-usei-ia--detalhes) e no [Histórico do processo](#histórico-do-processo).

## Aprendizados

Meus aprendizados neste projeto foram inúmeros. Eu tinha pouca experiência com Docker, mas usei este projeto para aprender, e é bem mais tranquilo do que eu achava. Antes eu fazia os runs manualmente em cada porta; agora entendi tudo. Foi muito bom para reforçar meus conhecimentos em montar os containers.

Aprendi também algumas formas diferentes de trabalhar, como o curl e o `seed.sh` para subir os dados. Eu usava bastante dado "mockado", mas desse jeito é bem melhor, porque os dados ficam junto ao banco de dados. Conheci também o Makefile, que junta os comandos do dia a dia em atalhos curtos (`make up`, `make demo`, `make test`).

Com pipelines de CI/CD eu já tinha tido contato, mas montar essa do zero foi muito prazeroso. Eu queria fazer a parte do deploy também, para deixar completo. Independentemente do resultado do case, vou subir este projeto para o meu portfólio.

A documentação OpenAPI/Swagger eu já tinha usado no trabalho, mas nunca tinha criado uma. Ficou muito boa, e dá para usar também no Insomnia ou no Postman para testar as APIs. Já consigo imaginar um ambiente funcionando com essa documentação.

Por último, o DynamoDB usando o LocalStack. Eu não tinha tido essa experiência de simular um serviço da AWS localmente e de graça. Antes eu usava Postgres ou Supabase nas minhas aplicações, então ficou bem melhor agora.

Com mais tempo, eu colocaria autenticação na API e faria o deploy na AWS, com uma esteira de CD completa.

São três partes (mais duas ferramentas de apoio), que sobem juntas com `docker compose up`:

| Parte | Tecnologia | Endereço |
|---|---|---|
| Banco | DynamoDB rodando no **LocalStack** | http://localhost:4566 |
| API | Go, arquitetura hexagonal | http://localhost:8080 |
| Frontend | Angular 20, servido pelo nginx | http://localhost:4200 |
| Visualizador do banco (extra) | dynamodb-admin, ligado no LocalStack | http://localhost:8001 |
| Documentação da API | Swagger UI na aba **Documentação da API** do frontend, lendo o [`api/openapi.yaml`](api/openapi.yaml) | http://localhost:4200/documentacao |

> **O que é o LocalStack:** um "AWS de mentira" que roda num container Docker. Ele responde às mesmas chamadas que a AWS de verdade, então a API fala com o DynamoDB dele exatamente como falaria com a Amazon, sem conta, sem custo e sem internet. Só o endereço muda (`http://localstack:4566`).

---

## Como rodar

Pré-requisito: Docker (com Docker Compose).

```bash
docker compose up --build -d
```

Isso sobe tudo **e já grava os dados de exemplo**: o serviço `seed` roda o [`scripts/seed.sh`](scripts/seed.sh) pela API assim que ela fica pronta e depois termina. Abra **http://localhost:4200**: Consumo, Logs e Tabela já têm dados. Escolha Kaique, Evellyn ou Juliano em dezembro ou novembro de 2026.

Para parar: `docker compose down` (os dados somem, porque o LocalStack não guarda nada em disco; na próxima subida, o seed grava tudo de novo).

**Zerar o banco** sem derrubar o resto (volta só com os dados de exemplo):

```bash
docker compose restart localstack && docker compose up -d --force-recreate seed
```

O seed também pode rodar à mão, com a API no ar: `./scripts/seed.sh` (no Windows, pelo Git Bash). Rodar de novo não duplica nada: os eventos voltam 409 e os logs só entram se ainda não houver nenhum.

**Atalhos:** o [`Makefile`](Makefile) tem `make up`, `make down`, `make reset`, `make logs`, `make test` e os comandos de demonstração (`make demo`, `make evento`, `make evento-invalido`, `make erros`…). Rodar só `make` mostra a lista. No Windows, o `make` não vem instalado: use `winget install ezwinports.make` e abra um terminal novo. Sem ele, cada comando do Makefile funciona colado direto no terminal.

As portas 4200, 4566, 8001 e 8080 precisam estar livres.

### Ordem de subida

1. O **LocalStack** liga e roda [`infra/localstack/init-aws.sh`](infra/localstack/init-aws.sh), que faz o papel de "migration": cria as tabelas `usage_events`, `event_ids`, `developers`, `chat_logs` e `api_logs` e cadastra os 4 programadores iniciais.
2. O healthcheck do LocalStack só fica verde quando a última tabela existe. Só então a **API** sobe.
3. O **frontend** sobe depois da API.
4. O **seed** espera o `/health` da API responder, grava os dados de exemplo e termina (o container fica como "Exited (0)", e isso é esperado).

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
| `DYNAMODB_TABLE_EVENT_IDS` | `event_ids` | Tabela que barra `event_id` repetido (409) |
| `DYNAMODB_TABLE_DEVELOPERS` | `developers` | Tabela dos programadores |
| `DYNAMODB_TABLE_LOGS` | `chat_logs` | Tabela dos logs do chat |
| `DYNAMODB_TABLE_API_LOGS` | `api_logs` | Tabela das requisições que a API respondeu |
| `AWS_REGION` | `us-east-1` | Região (o LocalStack aceita qualquer uma) |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | `test` | Credenciais (o LocalStack aceita qualquer valor) |

---

## Exemplos de uso da API

Com o projeto no ar (`docker compose up --build`), a API responde em `http://localhost:8080`. Os comandos abaixo são para um terminal **bash** (Git Bash, Linux ou macOS). No PowerShell, as aspas do JSON dão trabalho: use o Git Bash, os arquivos `.http` da pasta [`requisicoes/`](requisicoes/README.md) ou o botão "Try it out" da aba **Documentação da API**.

As respostas mostradas são as reais, com o seed já gravado.

**Atalho:** os mesmos cenários estão prontos no Makefile, que chama o [`scripts/demo.sh`](scripts/demo.sh) e mostra o que foi enviado, o status e a resposta:

| Comando | O que faz |
|---|---|
| `make demo` | Roteiro da apresentação: `/health`, um evento válido (201), o resumo do mês e um evento inválido (400) |
| `make evento` | Um evento válido, com `event_id` novo e horário de agora (201) |
| `make evento-invalido` | Um evento com 6 erros (400 com todos) |
| `make evento-repetido` | Reenvia um `event_id` do seed (409) |
| `make json-quebrado` / `make mes-invalido` | 400 `INVALID_JSON` / 400 no `month` |
| `make sem-dados` / `make rota-inexistente` | 404 `NO_DATA` / 404 `ROUTE_NOT_FOUND` |
| `make erros` | Todos os erros acima, um atrás do outro |
| `make resumo DEV=dev-456 MES=2026-11` | Resumo de um mês (sem `MES`, o mês atual) |
| `make eventos DEV=dev-123 LIMITE=5` | Eventos mais recentes |
| `make requisicoes` | Últimas requisições que a API respondeu, com status e código de erro |

Sem o `make`, o script roda sozinho: `sh scripts/demo.sh evento-invalido`.

### 1. Registrar um evento — `POST /events` → 201

```bash
curl -s -X POST http://localhost:8080/events \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "3f0c2a8e-5b1d-4c7a-9e2f-1a2b3c4d5e6f",
    "developer_id": "dev-123",
    "tool": "copilot",
    "quantity": 40,
    "cost_usd": 1.60,
    "timestamp": "2026-12-24T09:15:00Z"
  }'
```

```json
{
  "event_id": "3f0c2a8e-5b1d-4c7a-9e2f-1a2b3c4d5e6f",
  "developer_id": "dev-123",
  "tool": "copilot",
  "quantity": 40,
  "cost_usd": 1.6,
  "timestamp": "2026-12-24T09:15:00Z"
}
```

Mandando **o mesmo comando de novo**, a API responde **409** e não grava nem conta o evento duas vezes:

```json
{
  "code": "DUPLICATE_EVENT",
  "message": "esse event_id já foi gravado",
  "errors": [{ "field": "event_id", "message": "já foi registrado: o evento não foi gravado de novo" }]
}
```

### 2. Evento inválido — `POST /events` → 400 com todos os erros

```bash
curl -s -X POST http://localhost:8080/events \
  -H "Content-Type: application/json" \
  -d '{"event_id":"abc","tool":"chatgpt","quantity":0,"cost_usd":-1,"timestamp":"2030-01-01T00:00:00Z"}'
```

Os 6 problemas voltam juntos, não só o primeiro:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "a requisição tem erros de validação",
  "errors": [
    { "field": "developer_id", "message": "é obrigatório" },
    { "field": "event_id", "message": "deve ser um UUID válido" },
    { "field": "tool", "message": "deve ser um de: devin, copilot, bedrock" },
    { "field": "quantity", "message": "deve ser maior que 0" },
    { "field": "cost_usd", "message": "deve ser maior ou igual a 0" },
    { "field": "timestamp", "message": "não pode estar no futuro" }
  ]
}
```

### 3. Resumo do mês — `GET /developers/{id}/summary` → 200

```bash
curl -s "http://localhost:8080/developers/dev-123/summary?month=2026-12"
```

Sem `month`, vale o mês atual. Resultado com o seed mais o evento do exemplo 1:

```json
{
  "developer_id": "dev-123",
  "month": "2026-12",
  "total_cost_usd": 64.15,
  "total_events": 8,
  "by_tool": {
    "bedrock": { "quantity": 60500, "cost_usd": 22.99, "events": 2 },
    "copilot": { "quantity": 185, "cost_usd": 7.4, "events": 4 },
    "devin": { "quantity": 15, "cost_usd": 33.76, "events": 2 }
  },
  "last_activity": "2026-12-24T09:15:00Z"
}
```

### 4. Eventos recentes, com paginação — `GET /developers/{id}/events` → 200

```bash
curl -s "http://localhost:8080/developers/dev-123/events?limit=2"
```

Do mais recente para o mais antigo. Quando há mais eventos, vem um `next_token`:

```json
{
  "items": [
    { "event_id": "3f0c2a8e-5b1d-4c7a-9e2f-1a2b3c4d5e6f", "developer_id": "dev-123", "tool": "copilot", "quantity": 40, "cost_usd": 1.6, "timestamp": "2026-12-24T09:15:00Z" },
    { "event_id": "00000000-0000-4000-8000-000000000001", "developer_id": "dev-123", "tool": "devin", "quantity": 2.5, "cost_usd": 5.63, "timestamp": "2026-12-22T14:05:00Z" }
  ],
  "next_token": "MjAyNi0xMi0yMlQxNDowNTowMFojMDAwMDAwMDAtMDAwMC00MDAwLTgwMDAtMDAwMDAwMDAwMDAx"
}
```

Para a próxima página, mande o token de volta:

```bash
curl -s "http://localhost:8080/developers/dev-123/events?limit=2&next_token=MjAyNi0xMi0yMlQxNDowNTowMFojMDAwMDAwMDAtMDAwMC00MDAwLTgwMDAtMDAwMDAwMDAwMDAx"
```

### 5. Outros erros

```bash
# Mês fora do formato → 400
curl -s "http://localhost:8080/developers/dev-123/summary?month=abc"
# {"code":"VALIDATION_ERROR","message":"a requisição tem erros de validação","errors":[{"field":"month","message":"deve estar no formato YYYY-MM (ex.: 2026-12)"}]}

# Developer sem nenhum evento → 404
curl -s "http://localhost:8080/developers/ninguem/summary"
# {"code":"NO_DATA","message":"developer sem dados"}

# Saúde da API (testa também o DynamoDB) → 200, ou 503 se o banco não responder
curl -s http://localhost:8080/health
# {"message":"ok"}
```

Para ver o status de tudo o que a API respondeu (inclusive os erros do seed), use `GET /request-logs` ou a aba **Logs → Requisições da API**. Os endpoints extras (`/developers`, `/logs`) estão na pasta [`requisicoes/`](requisicoes/README.md) e no Swagger.

---

## Modelagem no DynamoDB

São 5 tabelas, criadas no startup do LocalStack (as 3 de dados, mais `event_ids`, que barra o evento duplicado, e `api_logs`, o registro das requisições). O `developer_id` liga as três de dados: **um programador tem vários eventos e vários logs** (relação 1 para N), e cada evento ou log pertence a um programador só.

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
| Gravar um evento | `TransactWriteItems` com dois `Put`: o evento e o `event_id` em `event_ids` (veja abaixo) |
| Eventos mais recentes | `Query developer_id = :dev`, lendo de trás para frente (`ScanIndexForward=false`), com `Limit`; a próxima página começa no `ExclusiveStartKey` |
| Eventos de um mês (para o resumo) | `Query developer_id = :dev AND begins_with(sk, "2026-12")`, com paginação |

Nenhuma consulta usa `Scan` (varrer a tabela inteira), e não é preciso índice secundário.

**Evento duplicado (409).** A chave `timestamp#event_id` não impede o mesmo `event_id` com outro horário: seria outra chave, e o evento contaria duas vezes no resumo. Por isso existe a tabela **`event_ids`**, só com a chave `event_id`. Cada gravação é uma **transação** com dois `Put`: o do `event_id` tem `attribute_not_exists(event_id)`. Se o ID já existir, o DynamoDB cancela a transação inteira, nada é gravado, e a API responde **409**. A transação garante isso mesmo com duas requisições ao mesmo tempo.

**Paginação (`next_token`).** A Query pede `limit + 1` itens. Se vier o item a mais, existe próxima página, e o `next_token` é a `sk` do último item devolvido, em base64 (quem chama só devolve o token, sem saber o formato). Na página seguinte, ele vira o `ExclusiveStartKey`. Pedir um a mais evita o caso em que o DynamoDB diz que "pode haver mais" e o botão "Carregar mais" traz uma página vazia.

**Limitações conhecidas:**
- Não existe uma consulta "todos os developers". O case não pede.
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

### `api_logs` (requisições que a API respondeu)

| Chave | Atributo | Exemplo |
|---|---|---|
| Partição (HASH) | `tipo` | sempre `requisicoes` |
| Ordenação (RANGE) | `sk` = `momento#id` | `2026-12-26T15:04:12.318Z#9c2e...` |

Mais `metodo`, `caminho`, `status`, `duracao_ms`, `origem` e, nos erros, `codigo`, `mensagem` e `erros` (os campos recusados). Quem grava é o middleware [`web.Auditoria`](api/internal/adapters/web/auditoria.go), depois de cada resposta e em segundo plano, para a requisição não esperar o banco. Ficam de fora a pré-checagem do CORS (`OPTIONS`), o `/health` e as leituras do próprio `GET /request-logs`.

Com uma partição só, "as mais recentes" é uma `Query` de trás para frente, sem `Scan`. A limitação conhecida é que toda escrita cai nessa partição: num sistema de verdade, o certo seria partir por dia e expirar os itens com TTL, ou mandar os logs para uma ferramenta própria (CloudWatch) em vez do banco.

---

## As telas

### Consumo (pedida no case) — `/consumo`

- **Developer ID** num select com os programadores cadastrados (vem do `GET /developers`, mostrando "Nome (id)"), e seletor de **Mês**. Começa em `dev-123` e no mês atual. Se a lista não carregar (API fora ou ninguém cadastrado), o select vira um campo de texto, para a tela continuar funcionando.
- **Cards de resumo:** custo total (o destaque da tela), total de eventos e última atividade.
- **Por ferramenta:** tabela com eventos, consumo na unidade de cada ferramenta (Devin em ACUs, Copilot em requisições, Bedrock em tokens), custo e a parte de cada uma no custo do mês.
- **Eventos recentes:** do mais recente para o mais antigo, de 5 em 5, com o botão **Carregar mais** (usa o `next_token` da API). A tela pede 5 por vez para a paginação aparecer na demonstração; a API continua com o padrão do case, 20.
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

Duas visões, escolhidas no topo da tela:

- **Mensagens do chat** (`GET /logs`, tabela `chat_logs`): tudo o que foi enviado no Chat, do mais recente para o mais antigo: quando, quem, qual IA e nível, **o que foi digitado**, se a IA respondeu ou falhou, o consumo e o custo. Tem filtro por programador e os totais do que está na tela. Mostra as 100 mais recentes.
- **Requisições da API** (`GET /request-logs`, tabela `api_logs`): cada chamada que a API respondeu, com o método e o caminho, o **status**, o **código de erro** e os campos recusados, quem chamou (`curl / seed` ou navegador) e a duração. Tem um resumo de quantas de cada status e o filtro "só os erros". É aqui que aparecem os **3 eventos inválidos (400) e o repetido (409) do seed**. Mostra as 200 mais recentes.

Os logs estruturados que o case pede continuam no terminal: a API escreve uma linha JSON por requisição (`docker compose logs -f api`). A visão "Requisições da API" é o mesmo registro, guardado no banco para dar para ver pela tela.

### Tabela (extra) — `/tabela`

As tabelas do DynamoDB (`usage_events`, `developers` e `chat_logs`) dentro de um **iframe**, para ver o que está gravado sem usar a linha de comando. Quem desenha a tabela é o [dynamodb-admin](https://github.com/aaronshaf/dynamodb-admin), que roda no container `dynamo-ui` (porta 8001) apontando para o LocalStack. Também dá para abrir direto em http://localhost:8001.

Ele é uma ferramenta de desenvolvimento: lê e **edita ou apaga** qualquer item, sem login. Por isso só existe no `docker-compose.yml`, nunca iria para produção.

### Documentação da API — `/documentacao`

O **Swagger UI** com todos os endpoints, exemplos e o botão **Try it out**, que chama a API de verdade. Não usa porta nem container próprio:

- A **API** guarda o [`api/openapi.yaml`](api/openapi.yaml) dentro do binário (`go:embed`) e o serve em `GET /openapi.yaml`.
- O **frontend** traz o Swagger UI como pacote (`swagger-ui-dist`, sem internet) numa página própria, [`public/docs/index.html`](frontend/public/docs/index.html), mostrada num iframe. O iframe isola o CSS do Swagger do CSS do app.

### Simular erros — `/simular-erros`

Um cartão por erro que a API pode devolver, com o botão **Simular erro**, que manda de propósito uma requisição errada. Embaixo aparecem o **status HTTP**, o **código** da API, a **mensagem que a tela mostra** e o JSON cru da resposta. O botão **Simular todos** dispara os 12 de uma vez, e cada um diz se veio como o esperado:

| Cenário | Requisição | Resposta |
|---|---|---|
| Evento inválido (todos os campos errados) | `POST /events` | 400 `VALIDATION_ERROR`, com os 6 erros |
| JSON quebrado | `POST /events` | 400 `INVALID_JSON` |
| `month=abc` / `limit=500` | `GET .../summary`, `GET .../events` | 400 `VALIDATION_ERROR` |
| Developer sem dados | `GET /developers/ninguem/summary` | 404 `NO_DATA` |
| Programador não cadastrado | `GET /developers/nao-existe` | 404 `DEVELOPER_NOT_FOUND` |
| Endereço que não existe | `GET /pagina-que-nao-existe` | 404 `ROUTE_NOT_FOUND` ("Página não encontrada") |
| Método errado | `DELETE /events` | 405 `METHOD_NOT_ALLOWED` |
| Evento repetido / ID de programador repetido | `POST /events`, `POST /developers` | 409 `DUPLICATE_EVENT` / `DEVELOPER_ALREADY_EXISTS` |
| Corpo acima de 1 MB | `POST /events` | 413 `PAYLOAD_TOO_LARGE` |
| API fora do ar | uma porta sem nada | status 0, "Sem conexão" |

Os cenários ficam em [`ts/erros/cenarios.ts`](frontend/src/app/ts/erros/cenarios.ts). É também o jeito mais rápido de mostrar o "evento inválido recebendo 400" na apresentação.

### Visão de dados (extra) — `/dados`

A saúde dos gastos e da API em gráficos, a partir dos mesmos endpoints das outras telas. Tem filtro de período (todos os meses ou um mês):

- **Indicadores:** custo total, eventos, custo médio por evento e quantas pessoas tiveram consumo.
- **Gasto por dia:** colunas empilhadas por ferramenta, com os dias sem gasto zerados, para ver a tendência.
- **Custo por ferramenta:** parte de cada uma no custo e, na tabela, o **custo médio por unidade** (US$ por ACU, por requisição e por mil tokens). A quantidade nunca é somada entre ferramentas, porque a unidade é diferente.
- **Custo por pessoa:** quem mais gastou, com a divisão por ferramenta.
- **Saúde da API:** taxa de sucesso, tempo médio e o tempo em que 95% das requisições responderam (p95), a divisão 2xx / 4xx / 5xx e os códigos de erro mais comuns, lidos do `GET /request-logs`.
- **Taxa de resposta por IA:** no chat simulado, quantas mensagens cada IA respondeu.

Cada gráfico mostra os valores ao passar o mouse (ou ao focar com o Tab) e tem um **"Ver em tabela"** com os mesmos números. Os gráficos são HTML e CSS puros, sem biblioteca. As cores seguiram a skill de dataviz: as três ferramentas ganharam um trio validado para daltonismo (violeta, laranja e verde-água), a cor segue a ferramenta em todas as telas, e as cores de status (verde, âmbar e vermelho) vêm sempre com ícone e texto.

Os cálculos ficam em [`ts/analise.ts`](frontend/src/app/ts/analise.ts), funções puras testadas sozinhas. **Limitação:** não existe endpoint de "todos os eventos", então a tela busca os eventos de cada programador cadastrado (seguindo o `next_token`). Quem tem eventos mas não está em `/developers` não entra nos gráficos. Com muito volume, o certo seria um endpoint de agregação na API.

### Comandos Makefile (extra) — `/comandos`

Os atalhos do [`Makefile`](Makefile), em três grupos (rodar o projeto, testes e build, demonstração), com o que cada um roda por baixo, o status esperado nos de demonstração e um botão **Copiar**. O navegador não roda comandos: a tela é uma referência para colar no terminal. A lista fica em [`ts/comandos.ts`](frontend/src/app/ts/comandos.ts) e precisa acompanhar o Makefile.
---

## Estrutura do projeto

```
/
├── .github/workflows/
│   └── ci.yml                # CI: testes da API e do front, e integração com o compose
├── api/                      # API em Go (detalhes abaixo) + Dockerfile
│   └── openapi.yaml          # documentação da API (servida em GET /openapi.yaml)
├── frontend/                 # Frontend Angular + Dockerfile + nginx.conf
├── infra/localstack/
│   └── init-aws.sh           # cria as 5 tabelas e o cadastro inicial (a "migration")
├── requisicoes/              # uma chamada por arquivo (.http), separadas por recurso
│   ├── saude/  eventos/  programadores/  logs/
│   └── README.md             # como usar (VS Code REST Client ou IntelliJ)
├── scripts/
│   └── seed.sh               # dados de exemplo pela API (roda sozinho no compose)
├── Makefile                  # atalhos: make up, down, reset, logs, test...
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
| `POST /events` | 201 gravado; 400 com a lista de erros; 409 se o `event_id` já foi gravado |
| `GET /developers/{id}/events?limit=20&next_token=` | 200 do mais recente para o mais antigo, com `next_token` quando há mais; 400 se `limit` não for de 1 a 100 ou o token for inválido; 404 se não houver eventos |
| `GET /developers/{id}/summary?month=YYYY-MM` | 200 com o resumo (mês atual se não informar); 400 para mês inválido; 404 se não houver eventos |
| `GET /health` | 200 quando o DynamoDB responde (`DescribeTable`); 503 se não responder |
| `GET /developers` | 200 com a lista de programadores, em ordem alfabética |
| `POST /developers` | 201 cadastrado; 400 com a lista de erros; 409 se o ID já existir |
| `GET /developers/{id}` | 200; 404 |
| `PUT /developers/{id}` | 200 com o nome novo; 400; 404 |
| `DELETE /developers/{id}` | 204; 404 |
| `POST /logs` | 201 gravado; 400 com a lista de erros (inclusive "developer_id não está cadastrado"). `timestamp` é opcional (sem ele, vale a hora atual) |
| `GET /logs?developer_id=&limit=50` | 200 do mais recente para o mais antigo; sem `developer_id`, de todo mundo; 400 se `limit` não for de 1 a 200 |
| `GET /request-logs?limit=100` | 200 com as requisições que a API respondeu (status, `code`, campos recusados, origem e duração), da mais recente para a mais antiga; 400 se `limit` não for de 1 a 500 |

**Formato dos erros.** Toda resposta de erro tem o mesmo corpo: o status HTTP diz a família do erro, e o `code` diz qual erro foi, para o frontend escolher a mensagem sem depender do texto. Os erros de validação continuam com a lista `errors` do case:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "a requisição tem erros de validação",
  "errors": [
    { "field": "tool", "message": "deve ser um de: devin, copilot, bedrock" },
    { "field": "quantity", "message": "deve ser maior que 0" }
  ]
}
```

| Status | `code` | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | campos ou parâmetros inválidos (lista em `errors`) |
| 400 | `INVALID_JSON` | o corpo não é um JSON válido |
| 404 | `NO_DATA` | developer sem nenhum evento |
| 404 | `DEVELOPER_NOT_FOUND` | programador não cadastrado |
| 404 | `ROUTE_NOT_FOUND` | endereço que a API não tem |
| 405 | `METHOD_NOT_ALLOWED` | a rota existe, mas não com esse método (o cabeçalho `Allow` diz quais valem) |
| 409 | `DUPLICATE_EVENT` / `DEVELOPER_ALREADY_EXISTS` | `event_id` ou ID de programador já usado |
| 413 | `PAYLOAD_TOO_LARGE` | corpo acima de 1 MB |
| 500 | `INTERNAL_ERROR` | erro inesperado (o detalhe vai só para o log) |
| 503 | `DATABASE_UNAVAILABLE` | o `/health` não conseguiu falar com o DynamoDB |

Os códigos ficam em [`codigos_erro.go`](api/internal/adapters/web/codigos_erro.go). No front, a pasta [`ts/erros/`](frontend/src/app/ts/erros/codigos.ts) traduz cada um numa mensagem de tela.

Qualquer `POST` ou `PUT` com corpo acima de 1 MB recebe **413**. Exemplos com `curl` e as respostas reais estão em [Exemplos de uso da API](#exemplos-de-uso-da-api). Para testar cada endpoint à mão, use também os arquivos da pasta [`requisicoes/`](requisicoes/README.md) ou a aba **Documentação da API** do frontend (Swagger UI), que lê o [`api/openapi.yaml`](api/openapi.yaml) e tem o botão "Try it out".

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
│   ├── logs.css                 # Logs
│   ├── dados.css                # Visão de dados (gráficos)
│   └── comandos.css             # Comandos Makefile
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
    │   ├── simulador-erros.service.ts   # dispara os cenários da tela Simular erros
    │   └── *.spec.ts
    ├── erros/                   # tudo sobre os erros da API
    │   ├── codigos.ts           # mensagem de tela de cada código ("code") e de cada status HTTP
    │   ├── traduzir-erro.ts     # traduzirErro e descreverErroApi, usados por todas as telas
    │   ├── cenarios.ts          # as requisições erradas da tela Simular erros
    │   └── index.ts
    ├── types/                   # a tipagem do app, um arquivo por assunto
    │   ├── eventos.ts           # Tool, UsageEvent, Summary, EventsResponse (formato da API do case)
    │   ├── programadores.ts     # Programador
    │   ├── logs.ts              # RegistroLog, NovoRegistroLog
    │   ├── chat.ts              # AiProvider, EffortLevel, ChatMessage… (tela de chat)
    │   └── index.ts             # junta tudo: import { Summary } from './types'
    ├── formatacao.ts            # US$, quantidades, datas e meses em pt-BR
    ├── dados.ts                 # nomes e unidades das ferramentas; IAs do chat
    ├── pagina-chat.ts, resumo-chat.ts   # chat (extra)
    ├── pagina-programadores.ts          # CRUD de programadores (extra)
    ├── pagina-logs.ts                   # logs do chat (extra)
    ├── pagina-tabela.ts, pagina-documentacao.ts   # iframes: DynamoDB e Swagger
    ├── pagina-simular-erros.ts          # dispara os erros de propósito
    ├── pagina-dados.ts, analise.ts      # Visão de dados: tela e cálculos dos gráficos
    ├── pagina-comandos.ts, comandos.ts  # Comandos Makefile: tela e lista dos comandos
    └── *.spec.ts                # testes, ao lado do código que testam
```

---

## Decisões tomadas

| Decisão | Por quê |
|---|---|
| **CORS na API (em vez de proxy no Angular)** | O navegador chama a API direto em `http://localhost:8080`, e a API libera só as origens de `CORS_ORIGINS` (o Angular em `:4200`; o Swagger fica dentro dele, então o "Try it out" também passa). Funciona igual com `ng serve` e com Docker. Com o nginx servindo arquivos estáticos, um proxy exigiria mais configuração. |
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
| **Uma cor por ferramenta, validada para daltonismo** | As cores antigas (preto, violeta e lilás) não passavam no validador da skill de dataviz: o preto não tem cor, e lilás com violeta se confundem. O trio novo (violeta `#6a4ce2`, laranja `#f47230`, verde-água `#00b894`) passa em todos os pares e vale para o Consumo e para os gráficos. |
| **Gráficos sem biblioteca** | Barras e colunas em HTML e CSS, com os números calculados em `analise.ts`. Menos dependência para instalar e manter; os cálculos ficam testáveis sem desenhar nada. |
| **Valores em formato brasileiro** | `US$ 1.234,50`, `60.500 tokens`, `22 de dez. de 2026, 11:05`. |
| **Chat grava eventos reais, com cada IA ligada a uma ferramenta do case** | Era preciso testar o `POST /events` pela tela. Em vez de criar ferramentas novas na API (o case fixa `devin`, `copilot` e `bedrock`), o chat traduz a IA para uma delas. |
| **Programadores numa tabela própria, ligada pelo `developer_id`** | O ID do cadastro é o mesmo `developer_id` dos eventos, então não foi preciso mudar os endpoints do case. O CRUD ficou em `/developers`, ao lado de `/developers/{id}/events` e `/summary`. |
| **Cadastro inicial pelo `init-aws.sh`** | Assim os 4 programadores existem logo depois do `docker compose up`, sem passo manual. No modo em memória, o `main.go` cadastra os mesmos 4. |
| **Editar só o nome, nunca o ID** | O ID está gravado nos eventos e nos logs. Mudá-lo quebraria o vínculo. |
| **Excluir apaga só o cadastro** | Os eventos e logs são histórico de custo. Apagar junto esconderia gasto que aconteceu. O log guarda o nome do momento do envio para continuar legível. |
| **Logs do chat como um recurso separado (`/logs`)** | O evento do case tem formato fixo (sem prompt). Em vez de mudar esse contrato, a mensagem digitada fica num log próprio, ligado ao evento pelo `event_id`. |
| **A API gera o `log_id`; o horário do log é opcional** | Quem chama não pode repetir um ID. O `timestamp` pode vir (passado, nunca futuro) para o seed datar os logs junto com os eventos de exemplo; sem ele, vale a hora da API. |
| **Tabela `event_ids` + transação para o 409** | É o jeito do DynamoDB garantir unicidade fora da chave principal. A alternativa (um item de controle dentro de `usage_events`) misturaria dois tipos de item na mesma tabela. |
| **`next_token` opaco (base64 da `sk`)** | O formato da chave fica escondido: quem chama só devolve o token. Pedir `limit + 1` itens evita uma última página vazia. |
| **Seed como serviço do compose** | O case pede "sem passos manuais" e "seed executado" na apresentação. O serviço roda o mesmo `scripts/seed.sh` pela API (nunca direto no banco) e pode rodar de novo sem duplicar nada. Foi reescrito em `sh` puro para rodar na imagem pequena do `curl`. |
| **Graceful shutdown** | No `docker compose down`, a API recebe SIGTERM, para de aceitar conexões e espera até 10 s as requisições em andamento. Sem isso, o Docker esperaria 10 s e mataria o processo no meio de uma gravação. |
| **Erros centralizados em `respostas.go`** | As três controllers traduzem os erros do núcleo do mesmo jeito: 400 (validação), 404, 409, 413 e 500. |
| **`code` em todo erro, mantendo o `errors` do case** | O mesmo status tem causas diferentes (dois 404, dois 409). Com o código, a tela decide a mensagem sem depender do texto, que pode mudar. O campo é um acréscimo: o formato `{"errors": [...]}` pedido no case continua igual. |
| **Rota inexistente e método errado em JSON** | Por padrão, o Go responde esses casos em texto puro ("404 page not found"). O `web.Rotas` consulta o roteador antes e devolve o mesmo JSON dos outros erros, com 405 e o cabeçalho `Allow` quando só o método está errado. |
| **Uma pasta de requisições `.http`** | Cada endpoint tem um arquivo pronto para rodar no editor, separado por recurso, para testar sem depender da tela. |
| **`.gitattributes` com `*.sh eol=lf`** | No Windows o Git converte quebras de linha para CRLF, e scripts com CRLF quebram dentro dos containers Linux. |

---

## Testes

### API

- **`service/evento_service_test.go`:** o evento do case é aceito; um evento com 5 problemas devolve os 5 erros de uma vez; casos de limite (custo 0 aceito, timestamp sem fuso recusado, "agora" aceito); evento inválido não é gravado; **cálculo do resumo** (total, por ferramenta, ignora outro mês, última atividade); mês sem eventos devolve zeros; mês atual por padrão; 400 e 404; ordem e limite dos eventos; **paginação** (duas páginas, e sem "próxima" quando os eventos cabem exatamente no limite); **evento duplicado** com o mesmo `event_id` em outro horário é recusado e não conta no resumo.
- **`web/evento_controller_test.go`:** a API montada de ponta a ponta: 201, 400 juntando erros do DTO e do service sem repetir campo, JSON quebrado, gravar e consultar, status de erro das consultas, CORS liberando só a origem configurada, **409** no segundo envio do mesmo evento (e o resumo continua com 1) e **`next_token`** de ponta a ponta (token inválido dá 400).
- **`service/programador_service_test.go`:** espaços sobrando no nome são limpos; ID e nome inválidos devolvem os dois erros de uma vez; ID repetido dá conflito; editar ou excluir quem não existe dá 404; lista em ordem alfabética.
- **`service/log_service_test.go`:** o log guarda o nome do programador e o horário da API; aceita `timestamp` do passado e recusa futuro ou fora do formato; programador não cadastrado é recusado; um log com 7 problemas devolve os 7; falha da IA é aceita sem consumo; ordem, filtro por programador e limite.
- **`service/requisicao_service_test.go`:** as requisições saem da mais recente para a mais antiga, com limite, e o service gera o ID; `limit` acima de 500 é recusado.
- **`web/auditoria_test.go`:** com a API montada, um evento válido (201), um inválido (400 com `VALIDATION_ERROR` e os campos), um repetido (409) e um `month=abc` ficam registrados com o status, o código, os campos e a origem (curl ou navegador); o `/health` e a própria leitura ficam de fora; `limit` inválido dá 400.
- **`web/programador_log_controller_test.go`:** o CRUD inteiro em sequência (201, 409, 200, 404, 204), cadastro vazio com os dois erros, `POST` e `GET /logs`, log vazio com os 5 obrigatórios, **413** para corpo acima de 1 MB e CORS liberando `PUT` e `DELETE`.
- **`web/codigos_erro_test.go`:** os 10 erros da API, cada um com o status e o `code` certos (validação, JSON quebrado, 413, mês inválido, sem dados, programador inexistente, 409 de evento e de programador, rota inexistente e 405 com o cabeçalho `Allow`).
- **`web/documentacao_test.go`:** `GET /openapi.yaml` responde 200, como YAML, com os endpoints do case.
- **`dynamo/*_dao_test.go` (integração):** gravam no LocalStack. Eventos: ordem dos recentes, as duas páginas com `ExclusiveStartKey`, filtro por mês (um evento de 30/11 às 23:59 fica fora de dezembro), `Ping` e a **transação que barra o duplicado**. Programadores: o CRUD com as condições do DynamoDB (repetido e inexistente). Logs: três envios no mesmo segundo saem na ordem certa dos milissegundos. Só rodam com `DYNAMODB_ENDPOINT` definido.

### Frontend

82 testes unitários, todos passando:

- **`pagina-consumo.spec`:** consulta `dev-123` no mês atual ao abrir; mostra cards, tabela (do maior custo para o menor) e eventos; estado vazio; 404 tratado como vazio; erro 500 com "Tentar novamente"; consulta com o developer e o mês digitados; o select com os programadores do `GET /developers` (e passa para o primeiro se `dev-123` não estiver cadastrado); volta para o campo de texto se a lista não carregar; **Carregar mais** aparece só com `next_token`, junta a próxima página e some na última.
- **`consumo.service.spec`:** URLs e parâmetros iguais aos do case, 5 eventos por página, `next_token` na URL e `developer_id` escapado.
- **`formatacao.spec`:** dólar, quantidade (singular e plural), mês por extenso e mês atual.
- **`app.spec`:** a barra lateral com as 9 telas.
- **`erros/traduzir-erro.spec`:** a mensagem vem do código quando ele existe (e diferencia dois 404), cai no status quando não existe, trata a API fora do ar e status desconhecido, e junta os campos recusados numa frase.
- **`pagina-simular-erros.spec`:** um cartão por cenário; o evento inválido mostra status, código, mensagem e campos; o repetido manda duas vezes e mostra o 409.
- **`analise.spec`:** indicadores, divisão por ferramenta sem somar unidades diferentes, custo por pessoa com o nome do cadastro, gasto por dia com os dias zerados, saúde da API (taxa de sucesso, p95 e erros mais comuns), taxa de resposta por IA e as marcas do eixo.
- **`pagina-dados.spec`:** junta os eventos de todas as páginas (segue o `next_token`), trata o 404 de quem não tem eventos como vazio, filtra pelo mês, mostra a saúde da API, a dica ao passar o mouse e o estado de erro.
- **`pagina-comandos.spec`:** mostra os 3 grupos e todos os comandos, e o botão copia o comando e mostra "Copiado" por 2 segundos.
- **`pagina-documentacao.spec`:** o iframe abre o Swagger do próprio frontend e o link aponta para o `openapi.yaml` da API.
- **`pagina-tabela.spec`:** o iframe e o link apontam para o dynamodb-admin.
- **`pagina-chat.spec`:** o select lista os programadores e começa pelo primeiro; sem ninguém cadastrado, não deixa enviar; a resposta vira um `POST /events` no formato do case e um `POST /logs` com o mesmo `event_id`, para o programador escolhido; falha da IA grava só o log, com custo zero; API fora do ar ou log não salvo aparecem na mensagem.
- **`pagina-programadores.spec`:** lista, estado vazio e de erro; cadastrar com `POST` (e a pessoa entra em ordem alfabética); erros da API em português; editar com `PUT` só o nome, com o ID travado; excluir com `DELETE` só depois de confirmar.
- **`pagina-logs.spec`:** mostra prompt, resultado, consumo e custo de cada mensagem e os totais; filtra por programador (`developer_id` na URL); estados vazio e de erro; troca para "Requisições da API", que só é buscada quando a visão é aberta.
- **`requisicoes-api.spec`:** cada requisição com status, título do erro, `code`, campos recusados e origem; o resumo por status; o filtro "só os erros"; estados vazio e de erro.
- **Chat (extra):** `chat.service.spec` e `resumo-chat.spec`.

### CI (GitHub Actions)

O [`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda a cada push e pull request, em três etapas:

1. **API:** `gofmt`, `go vet` e os testes unitários.
2. **Frontend:** `npm ci`, os testes no Chrome sem janela e o build de produção.
3. **Integração** (depois das duas): sobe o `docker compose` inteiro, espera a API, confere que o seed terminou sem erro, compara o resumo de dezembro do `dev-123` com o esperado (7 eventos, US$ 62,55) e roda os testes do DynamoDB contra o LocalStack.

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
18. **Diferenciais e dados de exemplo automáticos.** Entraram todos os diferenciais que faltavam: 409 para evento duplicado (tabela `event_ids` e transação), paginação com `next_token` e "Carregar mais", graceful shutdown com timeouts, OpenAPI com Swagger, Makefile e CI no GitHub Actions. O seed virou um serviço do compose e passou a gravar também os logs, então o projeto já sobe com dados. Testado do zero: `docker compose down`, `up --build`, as telas no navegador, os testes de integração contra o LocalStack e a API desligando em 0,7 s no `stop`.
19. **Documentação na barra lateral e pasta `types`.** O Swagger saiu do container próprio (porta 8002) e virou a aba Documentação da API: a API serve o `openapi.yaml` e o front traz o Swagger UI. Os tipos saíram de um arquivo único (`tipos.ts`) para a pasta `ts/types/`, um arquivo por assunto.
20. **Códigos de erro, Simular erros e Estudos.** Toda resposta de erro da API ganhou um `code` (mantendo a lista `errors` do case), e rota inexistente e método errado passaram a responder em JSON (404 e 405). No front, a pasta `ts/erros/` concentra a tradução de cada código numa mensagem de tela. A aba Simular erros dispara 12 requisições erradas e mostra como cada uma é tratada; a aba Estudos (temporária) reúne 22 temas com resumo e perguntas para a entrevista.
21. **Requisições da API na aba Logs.** Os erros do seed (3 eventos inválidos e 1 repetido) só apareciam no terminal. Agora a API grava cada requisição respondida na tabela `api_logs`, com o status, o `code` e os campos recusados, e a aba Logs ganhou a visão **Requisições da API** (`GET /request-logs`), com o resumo por status e o filtro "só os erros". Ao subir do zero, ela já mostra os 400 e o 409 do seed.
22. **Exemplos de uso da API no README.** O case pede exemplos de uso no README, e ele só apontava para a pasta `requisicoes/` e para o Swagger. Entrou a seção com os `curl` de cada endpoint do case e as respostas reais (201, 409, 400 com todos os erros, resumo, paginação com `next_token`, 404).
23. **Aprendizados e comandos de demonstração.** Entraram no topo do README os textos "Como usei a IA" e "Aprendizados", escritos por mim. O Makefile ganhou os comandos de demonstração (`make demo`, `make evento`, `make evento-invalido`, `make erros`, `make resumo`…), que chamam o novo `scripts/demo.sh`. Também foi corrigida a informação de que o `make` vem com o Git Bash: no Windows, ele precisa ser instalado.
24. **Visão de dados e Comandos Makefile.** A aba Estudos saiu. Entraram a **Visão de dados**, com indicadores e gráficos de gasto por dia, por ferramenta e por pessoa, a saúde da API e a taxa de resposta do chat, e a **Comandos Makefile**, com os atalhos e um botão de copiar. As cores das ferramentas foram trocadas por um trio validado para daltonismo.
---

## Como usei IA — detalhes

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
- [x] **`scripts/seed.sh`** com 16 eventos válidos (3 devs, 3 ferramentas, 2 meses), 3 inválidos e 1 repetido, rodando sozinho no `docker compose up`
- [x] **Configuração por variáveis de ambiente** e **logs em JSON**
- [x] **Testes** no backend (validação e resumo) e no frontend
- [x] **README** com como rodar e testar, [exemplos de uso da API](#exemplos-de-uso-da-api), modelagem do DynamoDB, decisões e uso de IA

Melhorias que ficaram de fora:

- [ ] Limitar o tamanho de `developer_id` e `event_id` (hoje só o corpo é limitado a 1 MB)
- [ ] Autenticação e limite de requisições. O case não pede; em produção a API ficaria atrás de um gateway com token ou SSO. **O CORS não protege a API**: ele só controla o que o navegador permite; `curl` e scripts chamam normalmente.
- [ ] Decidir se o chat, o cadastro de programadores e os logs ficam no projeto final. Nenhum deles é pedido pelo case; hoje servem para gerar e acompanhar eventos pela tela.

Feito além do case:

- [x] **Cadastro de programadores** (CRUD) e **logs do chat**, com telas, tabelas no DynamoDB e testes
- [x] **413** para corpo grande demais, em vez de "JSON inválido"

Diferenciais do case (todos feitos):

- [x] **Evento duplicado:** mesmo `event_id` responde **409**, sem gravar nem contar no resumo
- [x] **Paginação** com `next_token` e botão "Carregar mais" na tela
- [x] **Logs estruturados (JSON)**, com `slog`
- [x] **Graceful shutdown** da API, mais timeouts de leitura, escrita e conexão parada
- [x] **Dockerfile multi-stage** com imagem final pequena (`distroless`, só o binário)
- [x] **Pipeline de CI** no GitHub Actions
- [x] **Documentação da API** em OpenAPI ([`api/openapi.yaml`](api/openapi.yaml)), com Swagger UI na aba Documentação da API do frontend
- [x] **Makefile** com comandos úteis
- [x] **Testes de integração** com o LocalStack
