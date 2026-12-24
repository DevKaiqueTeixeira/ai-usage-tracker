# AI Usage Tracker

Case técnico para a vaga de Engenharia JR (Squad AI Coding Tools). O sistema registra eventos de consumo de ferramentas de IA (Devin, Copilot, Bedrock) e mostra quanto cada pessoa desenvolvedora está gastando.

O case pede três partes: uma API em Go, o DynamoDB rodando no LocalStack e um frontend em Angular, tudo subindo com `docker compose up`.

> **Situação atual:** só o frontend foi começado. Ele tem uma tela de chat de IA **simulado**, sem backend, usada para montar a base visual e os componentes. A API, o DynamoDB, o Docker e a tela de consumo pedida no case ainda não existem. Veja [O que falta](#o-que-falta).

---

## Como rodar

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

## O que a tela de chat faz hoje

- Você escolhe uma IA (**GPT, Claude, Devin ou Gemini**) e um nível (**Baixo, Médio ou Alto**) nos botões ao lado de Enviar.
- O envio é simulado: espera entre 0,6 e 1,5 segundo e devolve **sucesso em cerca de 70% das vezes** ou erro nos outros 30%.
- Cada resposta com sucesso mostra quanto consumiu: quantidade, unidade (tokens ou ACUs) e custo em dólar.
- O nível muda o consumo: **Baixo** gasta metade do Médio e **Alto** gasta o dobro.
- No topo ficam o total gasto na conversa (o número sobe animado) e uma **fita de gasto**: cada resposta vira um trecho do tamanho do seu custo, com uma cor por IA.
- Respostas com erro mostram o motivo e um botão **Reenviar prompt**. Erros não entram no total.
- Funciona no celular, tem foco visível no teclado e respeita quem pede menos movimento no sistema.

Os preços são inventados e ficam em [`ai-providers.ts`](hello-world/src/app/core/data/ai-providers.ts).

---

## Estrutura do frontend

```
hello-world/src/app/
├── core/                      # regras e dados, sem tela
│   ├── data/ai-providers.ts   # as 4 IAs, os níveis e os preços simulados
│   ├── models/                # tipos (AiProvider, ChatMessage, Usage…)
│   └── services/chat.service.ts  # simula o envio do prompt
├── shared/                    # peças reutilizáveis, sem regra de negócio
│   ├── pipes/                 # formatação: dolar, quantidade
│   └── ui/                    # componentes visuais genéricos
├── features/chat/             # tudo da tela de chat
│   ├── pagina-chat/           # a tela, que guarda o estado da conversa
│   ├── componentes/           # partes da tela
│   └── resumo-consumo.ts      # cálculo do total gasto (função pura, testada)
└── layout/estrutura/          # barra preta do topo + área da rota
```

### Componentes

O nome da pasta é o nome do componente.

| Pasta | O que é |
|---|---|
| `shared/ui/botao` | Botão com variantes primário, secundário, fantasma e escuro |
| `shared/ui/grupo-opcoes` | Faixa de opções onde só uma fica selecionada (usada para IA e nível) |
| `shared/ui/etiqueta` | Etiqueta de texto pequena |
| `shared/ui/icone` | Ícones SVG |
| `shared/ui/indicador-digitando` | Três pontinhos animados enquanto a IA responde |
| `features/chat/pagina-chat` | A tela de chat |
| `features/chat/componentes/seletor-ia` | Escolha da IA e do nível |
| `features/chat/componentes/campo-prompt` | Caixa de texto com o botão Enviar |
| `features/chat/componentes/lista-mensagens` | Lista de mensagens, estado vazio e "respondendo" |
| `features/chat/componentes/balao-mensagem` | Uma mensagem (usuário, resposta ou erro) |
| `features/chat/componentes/medidor-consumo` | Total gasto na conversa |
| `features/chat/componentes/fita-gasto` | Fita com o gasto de cada resposta, por cor de IA |
| `layout/estrutura` | Barra superior e área de conteúdo |

---

## Decisões tomadas

| Decisão | Por quê |
|---|---|
| **Angular 20** em vez do mais recente | O Angular CLI mais novo exige Node 24.15+, e a máquina tem Node 24.11. O Angular 20 roda nessa versão e atende o "Angular 17+" do case. |
| **Tailwind CSS v4** | Estilo direto no template, sem arquivos CSS por componente. As cores e a fonte ficam como tokens em [`styles.css`](hello-world/src/styles.css). |
| **Componentes em português, tipos do `core` em inglês** | Os componentes têm nome em português para ficar fácil saber qual é qual. Os tipos e o service seguem os nomes em inglês do JSON do case (`event_id`, `cost_usd`…), para combinar com a API quando ela existir. |
| **Signals e componentes standalone** | É o jeito atual do Angular: estado simples, sem NgModules. O estado da conversa fica só na `pagina-chat`, e os componentes filhos recebem dados por `input` e avisam por `output`/`model`. |
| **Chat simulado no frontend** | Permite montar e testar a tela antes de existir backend. Quando a API existir, só o `ChatService` muda. |
| **Consumo com os campos do case** | Cada resposta gera `quantity`, `unit` e `costUsd`, os mesmos dados do evento de consumo do case. A ideia é que o chat sirva depois para gerar eventos de verdade. |
| **Nível como multiplicador** | Baixo x0,5, Médio x1 e Alto x2. É simples de explicar e de testar. |
| **Fita de gasto como destaque** | Seguindo a skill `frontend-design`, a tela tem um único elemento chamativo, e ele mostra um dado real (gasto por IA) em vez de enfeite. |
| **Paleta preto, branco e violeta; fonte Schibsted Grotesk** | Pedido do projeto. A fonte é instalada pelo npm (`@fontsource-variable`), então funciona sem internet e dentro do Docker. |
| **Valores em formato brasileiro** | Os pipes `dolar` e `quantidade` mostram `US$ 1.234,50` e `1.240 tokens`. Valores abaixo de 1 centavo ganham 4 casas para não virar `US$ 0,00`. |

---

## Testes

21 testes unitários, todos passando. Eles verificam comportamento, não só cobertura:

- **`chat.service`:** sucesso e erro conforme o sorteio, custo calculado, nível alto e baixo, Devin em ACUs, atraso simulado e IA inexistente.
- **`resumo-consumo`:** soma do total, mensagens com erro e do usuário ignoradas, conversa vazia.
- **`fita-gasto`:** os trechos somam 100% da barra. Isso cobre um bug real encontrado no navegador.
- **`campo-prompt`:** envia texto sem espaços nas pontas, não envia vazio, não envia durante outro envio.
- **`grupo-opcoes`:** marca a opção selecionada e avisa o pai ao clicar.
- **Pipes:** formato do dólar e da quantidade, singular e plural.
- **`app`:** a barra superior aparece.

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

---

## Como usei IA

Este projeto foi desenvolvido com o **Claude Code** (modelo Claude Opus 5.5), conversando em português dentro do app desktop.

- **O que eu decidi:** a ideia da tela de chat, as IAs e os níveis, as cores (preto, branco e violeta), componentes em português e quando trocar de direção (ex.: tirar a lista lateral e ficar com 4 IAs).
- **O que a IA fez:** gerou o código Angular, os testes e este README. Também sugeriu a estrutura de pastas e a fita de gasto, e instalou a skill `frontend-design`, cujas regras seguiu no redesenho.
- **Como validei:** cada etapa terminou com build, testes unitários e uso real da tela no navegador, no desktop e no celular. Foi assim que apareceu o bug da fita.
- **Desvios do case:** a IA avisou quando uma ideia fugia do enunciado. Por exemplo, a tela de chat não é pedida, e a API do case aceita só `devin`, `copilot` e `bedrock`.

Ver também [O que falta](#o-que-falta).

---

## O que falta

Pedido pelo case e ainda não feito:

- [ ] **API em Go** com `POST /events`, `GET /developers/{id}/events`, `GET /developers/{id}/summary` e `GET /health`
- [ ] **DynamoDB no LocalStack**, com a tabela criada no startup e a modelagem explicada aqui
- [ ] **`docker compose up`** subindo LocalStack, API e frontend
- [ ] **`scripts/seed.sh`** com 15+ eventos válidos e 2 a 3 inválidos
- [ ] **Tela de consumo do case**: `developer_id`, seletor de mês, cards de resumo, tabela por ferramenta, eventos recentes e estados de carregando, erro e vazio
- [ ] **Ligação frontend ↔ API** (proxy do Angular ou CORS), documentada aqui
- [ ] **Testes no backend** (validação do evento e cálculo do resumo)

Ajustes conhecidos:

- [ ] Renomear a pasta `hello-world` para `frontend`, como na estrutura sugerida pelo case
- [ ] Mapear as IAs do chat para as ferramentas aceitas pela API (`devin`, `copilot`, `bedrock`). Por exemplo, Claude, GPT e Gemini como modelos dentro de Bedrock.
- [ ] Os preços e o consumo do chat são inventados e precisam vir da API
