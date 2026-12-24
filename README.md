# AI Usage Tracker

Case técnico para a vaga de Engenharia JR (Squad AI Coding Tools). O sistema registra eventos de consumo de ferramentas de IA (Devin, Copilot, Bedrock) e mostra quanto cada pessoa desenvolvedora está gastando.

O case pede três partes: uma API em Go, o DynamoDB rodando no LocalStack e um frontend em Angular, tudo subindo com `docker compose up`.

> **Situação atual:** o frontend está pronto, com a **tela de consumo pedida no case**, ainda usando uma API simulada dentro do Angular. A **API em Go** já tem os 4 endpoints, validação e CORS, mas guarda os eventos **na memória**. Faltam o DynamoDB, o Docker e ligar o front na API de verdade. Veja [O que falta](#o-que-falta).

---

## Como rodar

### API (Go)

Pré-requisito: Go 1.22+.

```bash
cd api
go run ./cmd/api      # sobe em http://localhost:8080
go test ./...         # testes
```

Variáveis de ambiente:

| Variável | Padrão | Para quê |
|---|---|---|
| `PORT` | `8080` | Porta da API |
| `CORS_ORIGINS` | `http://localhost:4200` | Origens que o navegador pode usar para chamar a API, separadas por vírgula |

### Frontend (Angular)

Pré-requisito: Node.js 20.19+, 22.12+ ou 24+.

```bash
cd hello-world
npm install
npm start          # abre em http://localhost:4200
```

Testes unitários (precisam do Google Chrome instalado):

```bash
cd hello-world
npm test -- --watch=false --browsers=ChromeHeadless
```

Build de produção:

```bash
cd hello-world
npm run build      # saída em hello-world/dist/
```

---

## As telas

### Consumo (pedida no case) — `/consumo`

- Campo **Developer ID** e seletor de **Mês** (começa em `dev-123` e no mês atual).
- **Cards de resumo:** custo total (o destaque da tela), total de eventos e última atividade.
- **Por ferramenta:** tabela com eventos, consumo na unidade de cada ferramenta (Devin em ACUs, Copilot em requisições, Bedrock em tokens), custo e a parte de cada uma no custo do mês.
- **Eventos recentes:** os 20 últimos, do mais recente para o mais antigo.
- **Estados tratados:**
  - **Carregando:** blocos piscando no lugar dos dados.
  - **Erro:** mensagem e botão **Tentar novamente**.
  - **Vazio:** quando a pessoa não tem eventos no mês. Se ela tiver eventos em outros meses, a lista de eventos recentes continua aparecendo.

Para testar com a API simulada:

| Developer ID | O que acontece |
|---|---|
| `dev-123` | Eventos em novembro e dezembro de 2026, nas 3 ferramentas |
| `dev-456` | Eventos em novembro e dezembro de 2026 |
| `dev-789` | Só em novembro: dezembro mostra o estado vazio |
| `dev-erro` | A API responde 500: mostra o estado de erro |
| qualquer outro | A API responde 404: mostra o estado vazio |

### Chat simulado (extra, não pedido no case) — `/chat`

Tela feita no começo do projeto para montar a base visual. Você escolhe uma IA (GPT, Claude, Devin ou Gemini) e um nível (Baixo, Médio ou Alto), envia um prompt e recebe sucesso (cerca de 70%) ou erro, com o consumo simulado de cada resposta numa fita de gasto. Não fala com a API.

---

## Estrutura do frontend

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
    ├── consumo.service.ts       # chamadas HTTP à API do case
    ├── api-simulada.ts          # interceptor que responde no lugar da API em Go
    ├── dados-simulados.ts       # 16 eventos de exemplo (3 devs, 3 ferramentas, 2 meses)
    ├── formatacao.ts            # US$, quantidades, datas e meses em pt-BR
    ├── tipos.ts                 # tipos do case (Summary, UsageEvent…) e do chat
    ├── dados.ts                 # nomes e unidades das ferramentas; IAs do chat
    ├── pagina-chat.ts, chat.service.ts, resumo-chat.ts   # chat (extra)
    └── *.spec.ts                # testes, ao lado do código que testam
```

Onde mexer:

| Quero mudar… | Arquivo |
|---|---|
| O que aparece na tela de consumo | `html/pagina-consumo.html` e os 3 componentes |
| Cores, tamanhos, espaçamentos | `css/consumo.css` (cores em `css/global.css`) |
| Como a tela consulta e trata erros | `ts/pagina-consumo.ts` |
| As URLs da API | `ts/consumo.service.ts` |
| Os dados de exemplo | `ts/dados-simulados.ts` |

---

## Estrutura da API (arquitetura hexagonal)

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
        └── memoria/
            └── evento_dao.go        # ADAPTADOR DE SAÍDA: DAO em memória (DynamoDB depois)
```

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
| `GET /health` | 200 quando o armazenamento responde |

---

## Decisões tomadas

| Decisão | Por quê |
|---|---|
| **Angular 20** em vez do mais recente | O Angular CLI mais novo exige Node 24.15+, e a máquina tem Node 24.11. O Angular 20 roda nessa versão e atende o "Angular 17+" do case. |
| **3 pastas: `html/`, `css/` e `ts/`** | A primeira versão tinha muitas pastas para um case de uma tela. Agora cada tipo de arquivo tem o seu lugar, e cada componente tem o mesmo nome nas pastas. |
| **Tela de consumo dividida em 3 componentes** | O case avalia "componentes, service, tipagem e estados". A página guarda o estado e faz a consulta; os componentes só recebem dados (`input`) e mostram. |
| **API simulada como interceptor do HttpClient** | O `ConsumoService` já faz as requisições reais (`/api/developers/{id}/summary` e `/events`). O interceptor responde no lugar da API em Go, com os mesmos formatos, status (404, 400, 500) e regras (limite de 1 a 100, ordem dos eventos). Quando a API existir, basta tirar uma linha do `app.config.ts`. |
| **Resumo e eventos buscados juntos (`forkJoin`)** | A tela só sai do carregando quando os dois chegam, sem mostrar metade dos dados. Uma nova consulta cancela a anterior. |
| **404 tratado como vazio, não como erro** | Para a API, 404 é "developer sem dados". Para quem usa a tela, isso é uma busca sem resultado, não uma falha. |
| **Tipos com os nomes do JSON do case** | `Summary`, `UsageEvent` e `ToolSummary` usam `total_cost_usd`, `by_tool`… exatamente como a API vai responder, sem conversão. |
| **CSS puro com classes nomeadas** | Os estilos têm nomes em português (`.resumo`, `.tabela`, `.estado-erro`) em vez de classes Tailwind espalhadas no HTML. O Tailwind continua instalado para o reset e as cores (`@theme`). |
| **Signals e componentes standalone** | É o jeito atual do Angular: estado simples, sem NgModules. |
| **Valores em formato brasileiro** | `US$ 1.234,50`, `60.500 tokens`, `22 de dez. de 2026, 11:05`. Valores abaixo de 1 centavo ganham 4 casas para não virar `US$ 0,00`. |
| **API em arquitetura hexagonal** | O núcleo não depende de HTTP nem de banco. Trocar o DAO em memória pelo do DynamoDB muda só o `main.go`, e os testes do service rodam sem banco. |
| **Validação dividida entre DTO e service** | O DTO cuida do formato da requisição (campos vazios). O service cuida das regras do negócio (UUID, ferramenta, valores, data). A controller junta as duas listas sem repetir o mesmo campo. |
| **DAO em memória para começar** | Permite subir e testar a API antes do LocalStack. Ele segue a mesma porta que o DAO do DynamoDB vai seguir. |
| **CORS na API (em vez de proxy no Angular)** | O front (:4200) e a API (:8080) ficam em portas diferentes. A API libera só as origens de `CORS_ORIGINS`, e funciona igual com e sem Docker. |
| **Biblioteca padrão do Go** | Rotas com o `ServeMux` do Go 1.22 (`GET /developers/{id}/events`), log em JSON com `slog`. Nenhuma dependência externa até aqui. |
| **Relógio injetado no service** | A regra "timestamp não pode estar no futuro" depende de "agora". Os testes passam um horário fixo e não quebram conforme o dia. |
| **Paleta preto, branco e violeta; fonte Schibsted Grotesk** | Pedido do projeto. A fonte é instalada pelo npm (`@fontsource-variable`), então funciona sem internet e dentro do Docker. |

---

## Testes

### API (`go test ./...`)

- **`service/evento_service_test.go`:** o evento do case é aceito; um evento com 5 problemas devolve os 5 erros de uma vez; casos de limite (custo 0 aceito, timestamp sem fuso recusado, "agora" aceito); evento inválido não é gravado; **cálculo do resumo** (total, por ferramenta, ignora outro mês, última atividade); mês sem eventos devolve zeros; mês atual por padrão; 400 e 404; ordem e limite dos eventos.
- **`web/evento_controller_test.go`:** a API montada de ponta a ponta: 201, 400 juntando erros do DTO e do service sem repetir campo, JSON quebrado, gravar e consultar, status de erro das consultas e CORS liberando só a origem configurada.

### Frontend

41 testes unitários, todos passando. Eles verificam comportamento, não só cobertura:

- **`pagina-consumo.spec`:** consulta `dev-123` no mês atual ao abrir; mostra cards, tabela (do maior custo para o menor) e eventos; estado vazio; 404 tratado como vazio; erro 500 com "Tentar novamente"; consulta com o developer e o mês digitados.
- **`consumo.service.spec`:** URLs e parâmetros iguais aos do case, limite padrão 20 e `developer_id` escapado na URL.
- **`api-simulada.spec`:** cálculo do resumo do mês (total, por ferramenta, última atividade), meses sem eventos, ordem e limite dos eventos, 404, 400 para mês e limite inválidos, 500 para `dev-erro`.
- **`formatacao.spec`:** dólar, quantidade (singular e plural), mês por extenso e mês atual.
- **`app.spec`:** o topo e o menu com as duas telas.
- **Chat (extra):** `chat.service.spec`, `resumo-chat.spec` e `pagina-chat.spec`.

---

## Histórico do processo

1. **Projeto criado.** Angular 20 com Tailwind v4 e um "Hello World" para validar o setup.
2. **Leitura do case.** O enunciado virou o guia: cada ideia nova passou a ser comparada com o que o case pede.
3. **Primeira tela de chat.** Escolha de IA e modelo, envio com sucesso ou erro aleatório e componentes separados em `shared/ui` e `features/chat`.
4. **Primeiro redesenho.** Componentes renomeados para português, um menu lateral e um "Tentar novamente" nos erros.
5. **Repositório Git criado** com a `main` (commit inicial) e a branch `feat/visual-e-mais-ias`.
6. **Skill `frontend-design` instalada** (`npx skills add https://github.com/anthropics/skills --skill frontend-design`) e usada como guia de design.
7. **Segundo redesenho.** A lista lateral de modelos foi trocada por 4 IAs com níveis. Entraram o consumo por resposta, o total animado e a fita de gasto.
8. **Bug encontrado e corrigido.** A fita ocupava só uma pontinha da barra porque os pesos do `flex-grow` somavam menos de 1. Agora cada trecho recebe sua fração do total, e há um teste para isso.
9. **Aviso do editor nos `tsconfig`.** O editor marcava erro na linha do `outDir` em `tsconfig.app.json`. Versões novas do TypeScript pedem um `rootDir` explícito quando há `outDir`. Foi adicionado `"rootDir": "./src"` em `tsconfig.app.json` e `tsconfig.spec.json`, sem mudança no build.
10. **Simplificação em 3 pastas.** A estrutura tinha ficado grande demais (core, shared, features, layout, 12 componentes). Tudo foi juntado em `html/`, `css/` e `ts/`.
11. **Tela de consumo do case.** Revisando o frontend contra o enunciado, faltavam a tela pedida, componentes separados e chamadas HTTP. A tela de consumo virou a principal, com 3 componentes, `ConsumoService` com `HttpClient` e uma API simulada por interceptor. O chat ficou como tela extra em `/chat`. Os testes de verdade acharam um bug na API simulada: ela não lia parâmetros escritos direto na URL (`?month=abc`).
12. **Estrutura inicial da API em Go.** Arquitetura hexagonal com domínio, portas, service, controller, DTO, DAO em memória e CORS. O Go foi instalado com `winget install GoLang.Go` (veio a versão 1.27). A API foi testada rodando de verdade, com `curl` em todos os endpoints e no preflight de CORS.

---

## Como usei IA

Este projeto foi desenvolvido com o **Claude Code** (modelo Claude Opus 5.5), conversando em português dentro do app desktop.

- **O que eu decidi:** a ideia da tela de chat, as IAs e os níveis, as cores (preto, branco e violeta), nomes em português, a estrutura em 3 pastas e quando trocar de direção (ex.: tirar a lista lateral, simplificar as pastas, priorizar a tela do case).
- **O que a IA fez:** gerou o código Angular, os testes e este README. Também sugeriu a fita de gasto, a API simulada por interceptor e a divisão da tela de consumo em componentes, e instalou a skill `frontend-design`, cujas regras seguiu no visual.
- **Como validei:** cada etapa terminou com build, testes unitários e uso real da tela no navegador, no desktop e no celular, passando por todos os estados (carregando, erro, vazio, pronto). Foi assim que apareceram o bug da fita e os problemas de espaçamento nos números.
- **Desvios do case:** pedi para a IA avisar quando uma ideia fugisse do enunciado. Foi assim que a tela de consumo virou prioridade: a de chat não é pedida, e a API do case aceita só `devin`, `copilot` e `bedrock`.

Ver também [O que falta](#o-que-falta).

---

## O que falta

Pedido pelo case e ainda não feito:

- [ ] **DynamoDB no LocalStack**: um DAO novo (`adapters/dynamodb`), a tabela criada no startup e a modelagem explicada aqui
- [ ] **`docker compose up`** subindo LocalStack, API e frontend
- [ ] **`scripts/seed.sh`** com 15+ eventos válidos e 2 a 3 inválidos
- [ ] **Ligação frontend ↔ API:** apontar o `ConsumoService` para `http://localhost:8080` e tirar a API simulada do `app.config.ts`
- [ ] **`/health` checando o DynamoDB** (hoje o DAO em memória sempre responde)

Feito:

- [x] **API em Go** com `POST /events`, `GET /developers/{id}/events`, `GET /developers/{id}/summary` e `GET /health`, validação com todos os erros, status 400/404 e CORS
- [x] **Testes no backend** (validação do evento e cálculo do resumo)
- [x] **Logs em JSON** de cada requisição e dos erros

- [x] **Tela de consumo do case**: `developer_id`, seletor de mês, cards de resumo, tabela por ferramenta, eventos recentes e estados de carregando, erro e vazio
- [x] **Testes no frontend** (41)

Ajustes conhecidos:

- [ ] Renomear a pasta `hello-world` para `frontend`, como na estrutura sugerida pelo case
- [ ] Decidir se o chat fica no projeto final. Ele não é pedido, e as IAs dele (GPT, Claude, Gemini) não batem com as ferramentas da API (`devin`, `copilot`, `bedrock`).
