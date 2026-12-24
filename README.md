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

Os preços são inventados e ficam em [`dados.ts`](hello-world/src/app/ts/dados.ts).

---

## Estrutura do frontend

Tudo fica em **3 pastas**, uma por tipo de arquivo:

```
hello-world/src/app/
├── html/
│   └── app.html          # a tela inteira: topo, gasto, conversa e caixa de prompt
├── css/
│   ├── global.css        # fonte, Tailwind, cores do projeto e regras base
│   └── app.css           # estilos da tela, em CSS puro e comentado
└── ts/
    ├── app.ts            # o componente da tela: estado e ações (enviar, reenviar, limpar)
    ├── app.config.ts     # configuração do Angular
    ├── chat.service.ts   # simula o envio do prompt (sucesso, erro, consumo)
    ├── consumo.ts        # cálculo do gasto e formatação (US$, tokens)
    ├── dados.ts          # as 4 IAs, os níveis e os preços
    ├── tipos.ts          # tipos (ChatMessage, Usage, AiProvider…)
    └── *.spec.ts         # testes, ao lado do código que testam
```

Onde mexer:

| Quero mudar… | Arquivo |
|---|---|
| O que aparece na tela | `html/app.html` |
| Cores, tamanhos, espaçamentos | `css/app.css` (cores em `css/global.css`) |
| O que acontece ao clicar | `ts/app.ts` |
| IAs, níveis e preços | `ts/dados.ts` |
| A simulação do envio | `ts/chat.service.ts` |

---
## Decisões tomadas

| Decisão | Por quê |
|---|---|
| **Angular 20** em vez do mais recente | O Angular CLI mais novo exige Node 24.15+, e a máquina tem Node 24.11. O Angular 20 roda nessa versão e atende o "Angular 17+" do case. |
| **3 pastas: `html/`, `css/` e `ts/`** | A estrutura anterior tinha muitas pastas e componentes pequenos para um case de uma tela. Agora cada tipo de arquivo tem o seu lugar e fica fácil saber onde mexer. |
| **CSS puro com classes nomeadas** | Os estilos ficam em `css/app.css` com nomes em português (`.fita`, `.msg-erro`, `.caixa`), em vez de classes Tailwind espalhadas no HTML. O Tailwind continua instalado para o reset e as cores (`@theme`). |
| **Nomes em português, tipos em inglês** | Arquivos, classes CSS e funções da tela estão em português. Os tipos e o service seguem os nomes em inglês do JSON do case (`cost_usd`…), para combinar com a API quando ela existir. |
| **Signals e componente standalone** | É o jeito atual do Angular: estado simples, sem NgModules. Todo o estado da conversa fica em `ts/app.ts`. |
| **Chat simulado no frontend** | Permite montar e testar a tela antes de existir backend. Quando a API existir, só o `ChatService` muda. |
| **Consumo com os campos do case** | Cada resposta gera `quantity`, `unit` e `costUsd`, os mesmos dados do evento de consumo do case. A ideia é que o chat sirva depois para gerar eventos de verdade. |
| **Nível como multiplicador** | Baixo x0,5, Médio x1 e Alto x2. É simples de explicar e de testar. |
| **Fita de gasto como destaque** | Seguindo a skill `frontend-design`, a tela tem um único elemento chamativo, e ele mostra um dado real (gasto por IA) em vez de enfeite. |
| **Paleta preto, branco e violeta; fonte Schibsted Grotesk** | Pedido do projeto. A fonte é instalada pelo npm (`@fontsource-variable`), então funciona sem internet e dentro do Docker. |
| **Valores em formato brasileiro** | As funções `formatarDolar` e `formatarQuantidade` mostram `US$ 1.234,50` e `1.240 tokens`. Valores abaixo de 1 centavo ganham 4 casas para não virar `US$ 0,00`. |

---

## Testes

20 testes unitários, todos passando. Eles verificam comportamento, não só cobertura:

- **`chat.service.spec`:** sucesso e erro conforme o sorteio, custo calculado, nível alto e baixo, Devin em ACUs, atraso simulado e IA inexistente.
- **`consumo.spec`:** soma do total, mensagens com erro e do usuário ignoradas, conversa vazia, formato do dólar e da quantidade.
- **`app.spec`:** a tela de verdade: estado vazio, troca de IA e nível, não envia texto vazio, envio com sucesso, erro com "Reenviar prompt" e os trechos da fita somando 100% da barra (bug real encontrado no navegador).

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
