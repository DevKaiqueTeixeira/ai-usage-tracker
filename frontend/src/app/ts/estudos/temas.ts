// Conteúdo da aba Estudos (extra, temporária): os temas do case, com um resumo para estudar
// e perguntas de entrevista. Para apagar a aba depois, veja o README (seção "Estudos").

/** Pergunta de múltipla escolha: a tela mostra se acertou e explica. */
export interface PerguntaMultipla {
  tipo: 'multipla';
  pergunta: string;
  opcoes: string[];
  /** Índice da opção certa em `opcoes`. */
  correta: number;
  explicacao: string;
}

/** Pergunta aberta (como na entrevista): você responde e depois compara com a resposta modelo. */
export interface PerguntaAberta {
  tipo: 'aberta';
  pergunta: string;
  resposta: string;
  /** Arquivo ou pasta do projeto onde isso aparece. */
  ondeVer?: string;
}

export type Pergunta = PerguntaMultipla | PerguntaAberta;

export interface TemaEstudo {
  id: string;
  titulo: string;
  grupo: 'Case e apresentação' | 'Backend (Go)' | 'Banco de dados' | 'Infraestrutura' | 'Frontend (Angular)' | 'Qualidade' | 'Arquitetura';
  /** Pontos principais para estudar antes das perguntas. */
  resumo: string[];
  perguntas: Pergunta[];
}

export const TEMAS: TemaEstudo[] = [
  // ───────────────────────────── Case e apresentação ─────────────────────────────
  {
    id: 'case',
    titulo: 'O case e a apresentação',
    grupo: 'Case e apresentação',
    resumo: [
      'O sistema: a API em Go recebe eventos de consumo de IA (Devin, Copilot, Bedrock), valida, grava no DynamoDB (LocalStack) e responde às consultas do Angular.',
      'Escrita: curl ou seed.sh → POST /events → API → DynamoDB. Leitura: Angular → GET summary/events → API → DynamoDB.',
      'Essenciais ("vai / não vai"): docker compose up sem passos manuais, os 4 endpoints, 400 com todos os erros, dados no DynamoDB, ordem e resumo corretos, front consumindo a API, testes passando e o README.',
      'A apresentação tem 15 minutos: visão geral (2), demonstração (5), decisões (5) e aprendizados (3).',
      'A demonstração pedida: um evento válido entrando pela API e aparecendo na tela, e um evento inválido recebendo 400.',
      'O case pede uma única tela (Consumo). Chat, Programadores, Logs, Tabela, Documentação, Simular erros e Estudos são extras: mostre o Consumo primeiro.',
      'Antes da entrevista: projeto clonado, docker compose up rodando (o seed já roda sozinho) e o editor aberto.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'Explique o sistema em 30 segundos, como na abertura da apresentação.',
        resposta:
          'É um controle de consumo de ferramentas de IA. Cada uso vira um evento, que entra pelo POST /events da API em Go. A API valida, grava no DynamoDB (que roda no LocalStack, localmente) e expõe duas consultas: os eventos recentes de uma pessoa e o resumo do mês. O Angular consome essas consultas e mostra os cards, a tabela por ferramenta e a lista de eventos. Tudo sobe com docker compose up.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Qual destes NÃO é um item essencial do case?',
        opcoes: [
          'POST /events responder 400 com todos os erros',
          'docker compose up subir tudo sem passos manuais',
          'Responder 409 para evento duplicado',
          'README explicando como usou IA',
        ],
        correta: 2,
        explicacao: 'O 409 é um diferencial (opcional). Os outros três estão na lista de essenciais.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Como você faria a demonstração de 5 minutos?',
        resposta:
          '1) Abrir a tela de Consumo já com os dados do seed. 2) Mandar um evento válido pelo curl ou pelo Swagger (201) e clicar em Consultar para ele aparecer na lista e no resumo. 3) Mandar um evento inválido e mostrar o 400 com todos os erros juntos. 4) Se sobrar tempo, mostrar o 409 do evento repetido e o "Carregar mais".',
        ondeVer: 'requisicoes/eventos/ e a aba Simular erros',
      },
      {
        tipo: 'aberta',
        pergunta: 'O que foi novo para você e o que faria com mais tempo?',
        resposta:
          'Resposta pessoal. Ideias: Go, arquitetura hexagonal, DynamoDB (modelar pelas consultas, sem joins) e LocalStack eram novidade. Com mais tempo: autenticação, limite de tamanho dos campos, resumo pré-calculado em vez de somar na hora, e métricas além dos logs.',
      },
    ],
  },
  {
    id: 'ia',
    titulo: 'Como você usou IA',
    grupo: 'Case e apresentação',
    resumo: [
      'O case permite usar IA, mas pede que o README declare como foi usada, e avisa que vão conversar sobre o código e as suas decisões.',
      'O ponto principal: saber explicar tudo o que foi entregue. "Preferimos uma entrega menor que você domine."',
      'Separe o que você decidiu (direção, prioridades, o que cortar) do que a IA gerou (código, testes, README) e de como você validou (testes, navegador, Docker).',
      'Reescreva a seção "Como usei IA" do README com as suas palavras antes de entregar.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'Como você garantiu que o código gerado pela IA estava certo?',
        resposta:
          'Cada etapa terminou com testes (Go e Angular), uso real no navegador em todos os estados, chamadas com curl e, no fim, o docker compose do zero. O CI repete isso a cada push. Bugs reais apareceram assim (a fita de gasto, números espaçados, o seed no CI).',
      },
      {
        tipo: 'aberta',
        pergunta: 'Que decisão foi sua e não da IA?',
        resposta:
          'Exemplos: priorizar a tela do case, usar arquitetura hexagonal, CORS em vez de proxy, nomes em português, a estrutura de pastas html/css/ts, colocar a documentação na barra lateral e ter códigos de erro na API. Escolha as que você consegue defender.',
      },
    ],
  },

  // ───────────────────────────── Arquitetura ─────────────────────────────
  {
    id: 'hexagonal',
    titulo: 'Arquitetura hexagonal',
    grupo: 'Arquitetura',
    resumo: [
      'Ideia: o núcleo (domínio e regras) não conhece HTTP nem banco. Ele fala com o mundo por portas (interfaces) e cada tecnologia entra como um adaptador.',
      'domain/: o Evento, o Resumo (CalcularResumo) e os erros do negócio (ErrNaoEncontrado, ErrEventoDuplicado…).',
      'ports/: as interfaces. Entrada = o que a API oferece (EventoServico). Saída = onde os dados ficam (EventoRepositorio).',
      'service/: as regras (validação, resumo), usando só as portas.',
      'adapters/: web (controllers, DTOs, CORS, logs), memoria (DAO em memória) e dynamo (DAO do DynamoDB).',
      'cmd/api/main.go é a "raiz de composição": monta tudo e escolhe o DAO (memória ou DynamoDB) pela variável DYNAMODB_ENDPOINT.',
      'Ganho prático: trocar o DAO em memória pelo do DynamoDB mudou só o main.go, e os testes do service rodam sem banco.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'Se amanhã trocássemos o DynamoDB por PostgreSQL, o que mudaria no código e o que não mudaria?',
        resposta:
          'Mudaria: um adaptador novo (ex.: adapters/postgres/evento_dao.go) implementando a porta EventoRepositorio, e o main.go escolhendo esse DAO. Não mudaria: o domínio, o service (validação e resumo), as controllers, os DTOs e os testes do service. É exatamente o que a hexagonal promete.',
        ondeVer: 'api/internal/ports/eventos.go e api/cmd/api/main.go',
      },
      {
        tipo: 'multipla',
        pergunta: 'No projeto, qual camada decide que um evento com quantity 0 é inválido?',
        opcoes: ['A controller', 'O service', 'O DAO do DynamoDB', 'O main.go'],
        correta: 1,
        explicacao:
          'As regras do case ficam no service (evento_service.go). O DTO na camada web só confere campos vazios; o DAO só grava e lê.',
      },
      {
        tipo: 'multipla',
        pergunta: 'O que é uma "porta" na arquitetura hexagonal?',
        opcoes: [
          'A porta TCP em que a API escuta (8080)',
          'Uma interface que o núcleo define e os adaptadores implementam',
          'Um container do Docker',
          'Um endpoint HTTP',
        ],
        correta: 1,
        explicacao: 'Porta é um contrato (interface em Go). Ex.: EventoRepositorio tem Salvar, ListarPorDeveloper, ListarPorDeveloperNoMes e Ping.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Qual a diferença entre o DTO e o domínio?',
        resposta:
          'O DTO (evento_dto.go) é o formato do JSON da API: nomes em inglês do case, campos que podem vir vazios, conversão de/para o domínio. O domínio (domain/evento.go) é o modelo do negócio, independente de como chega. Separar evita que mudar o JSON mude as regras.',
        ondeVer: 'api/internal/adapters/web/evento_dto.go',
      },
      {
        tipo: 'aberta',
        pergunta: 'A hexagonal não é exagero para um case pequeno?',
        resposta:
          'É um ponto justo: são mais arquivos. Mas o custo foi baixo e o ganho apareceu de verdade: o DAO em memória serviu para desenvolver e testar sem banco, e o DynamoDB entrou sem mexer nas regras. A estrutura sugerida no case (handler / service / repository) é a mesma ideia com outros nomes.',
      },
    ],
  },
  {
    id: 'system-design',
    titulo: 'System design (escala e produção)',
    grupo: 'Arquitetura',
    resumo: [
      'O contexto real do case: milhares de pessoas desenvolvedoras gerando eventos o tempo todo.',
      'Ingestão: em vez de gravar direto, os eventos poderiam entrar numa fila (SQS ou Kinesis) para aguentar picos; consumidores gravam no DynamoDB.',
      'Resumo: hoje é somado na hora (Query do mês). Em escala, manter totais pré-calculados por pessoa e mês (DynamoDB Streams + Lambda, ou atualização atômica com UpdateItem ADD).',
      'Segurança: autenticação (SSO/JWT num API Gateway), autorização (cada pessoa só vê o próprio consumo), rate limit e credenciais por IAM role, nunca chave no código.',
      'Observabilidade: além dos logs em JSON, métricas (latência, taxa de erro), tracing e alertas.',
      'Deploy: a imagem distroless roda em ECS/Fargate ou Kubernetes; o front estático vai para S3 + CloudFront.',
      'Consultas novas (ex.: "gasto por ferramenta da empresa toda") pediriam um índice secundário (GSI) ou uma tabela de agregados, porque a chave atual é por developer.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'Se o volume subir para milhões de eventos por dia, o que você mudaria primeiro?',
        resposta:
          '1) Resumo pré-calculado (uma tabela de totais por developer e mês atualizada a cada evento), para o GET summary não somar milhares de itens. 2) Fila na entrada para absorver picos e reprocessar falhas. 3) Capacidade on-demand no DynamoDB. A chave por developer_id já distribui bem a carga entre partições.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Como você protegeria a API em produção?',
        resposta:
          'Autenticação na frente (API Gateway com JWT/SSO corporativo), autorização por pessoa, rate limit, HTTPS, CORS só com as origens reais, limites de tamanho (o de 1 MB já existe) e credenciais da AWS por IAM role. Importante: CORS não é segurança da API; ele só controla o navegador.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Por que o evento duplicado (409) importa ainda mais com uma fila na entrada?',
        opcoes: [
          'Porque filas entregam mensagens "pelo menos uma vez": a mesma mensagem pode chegar duas vezes',
          'Porque a fila apaga os eventos depois de 409',
          'Porque o DynamoDB não aceita filas',
          'Não importa: a fila já impede duplicados',
        ],
        correta: 0,
        explicacao:
          'SQS e Kinesis podem reentregar. Com o event_id único (tabela event_ids), processar duas vezes não conta duas vezes: a operação é idempotente.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Qual o ponto fraco do resumo calculado na hora?',
        resposta:
          'O custo cresce com o número de eventos do mês: uma pessoa com muitos eventos faz a Query paginar várias vezes. Para o case é ótimo (simples e sempre correto); em escala, totais pré-calculados deixam a leitura constante, com o custo de manter consistência na escrita.',
        ondeVer: 'api/internal/domain/resumo.go (CalcularResumo)',
      },
    ],
  },

  // ───────────────────────────── Backend (Go) ─────────────────────────────
  {
    id: 'go',
    titulo: 'Go (a linguagem)',
    grupo: 'Backend (Go)',
    resumo: [
      'Go compila para um binário único, sem precisar de runtime instalado: por isso a imagem final pode ser distroless.',
      'Não há classes: usamos struct com métodos. Interfaces são implementadas implicitamente (sem "implements").',
      'Erros são valores: a função devolve (resultado, error) e quem chama confere. errors.Is / errors.As comparam erros embrulhados com %w.',
      'O projeto usa só a biblioteca padrão para HTTP (net/http, com os padrões "GET /developers/{id}" do Go 1.22+) e log/slog para logs em JSON.',
      'context.Context carrega o cancelamento: se o cliente desiste, a Query ao DynamoDB também para.',
      'go:embed coloca arquivos dentro do binário (o openapi.yaml).',
      'Ferramentas: go test, go vet (erros comuns), gofmt (formatação padrão). O CI roda as três.',
    ],
    perguntas: [
      {
        tipo: 'multipla',
        pergunta: 'Como o Go trata erros?',
        opcoes: ['Com try/catch', 'Devolvendo error como último valor de retorno', 'Com exceções verificadas', 'Encerrando o programa'],
        correta: 1,
        explicacao: 'Ex.: resumo, err := s.repo.ListarPorDeveloperNoMes(...); if err != nil { return ..., fmt.Errorf("listar eventos do mês: %w", err) }.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Para que servem errors.Is e errors.As no projeto?',
        resposta:
          'A controller recebe um erro do service e precisa saber qual é para escolher o status. errors.Is(err, domain.ErrEventoDuplicado) → 409. errors.As(err, &validacao) pega o *ErroValidacao com a lista de campos → 400. Funcionam mesmo com o erro embrulhado por fmt.Errorf("...: %w", err).',
        ondeVer: 'api/internal/adapters/web/respostas.go (responderErro)',
      },
      {
        tipo: 'multipla',
        pergunta: 'Por que o projeto não usa gin, echo ou chi?',
        opcoes: [
          'Porque o case proíbe',
          'Porque o net/http do Go 1.22+ já tem rotas com método e parâmetro, o suficiente para 4 endpoints',
          'Porque eles não funcionam com DynamoDB',
          'Porque são pagos',
        ],
        correta: 1,
        explicacao: 'O case diz que não avalia o framework HTTP. Com mux.HandleFunc("GET /developers/{developer_id}/events", ...) e r.PathValue, a biblioteca padrão resolve.',
      },
      {
        tipo: 'aberta',
        pergunta: 'O que é o context.Context e onde ele aparece?',
        resposta:
          'É o objeto que carrega prazo e cancelamento de uma operação. Cada requisição HTTP tem um (r.Context()), que passa pelo service até o DAO. Se o cliente fecha a conexão ou o prazo acaba, as chamadas ao DynamoDB são canceladas. No graceful shutdown, o Shutdown recebe um context com 10 segundos.',
      },
    ],
  },
  {
    id: 'api-http',
    titulo: 'API REST e status HTTP',
    grupo: 'Backend (Go)',
    resumo: [
      'POST /events → 201 Created (gravou), 400 (inválido), 409 (event_id repetido), 413 (corpo acima de 1 MB).',
      'GET /developers/{id}/events?limit=20 → do mais recente para o mais antigo; limit de 1 a 100; next_token para a próxima página.',
      'GET /developers/{id}/summary?month=2026-12 → resumo do mês (mês atual se não vier); 400 para month=abc; 404 se a pessoa não tem nenhum evento.',
      'GET /health → 200 se a API acessa o DynamoDB (DescribeTable); 503 se não.',
      'Família dos status: 2xx deu certo, 4xx o cliente errou (400 dados, 404 não existe, 409 conflito), 5xx a API falhou (500, 503).',
      'Detalhe do case: um mês SEM eventos devolve zeros (200); só uma pessoa sem NENHUM evento devolve 404.',
    ],
    perguntas: [
      {
        tipo: 'multipla',
        pergunta: 'Qual status a API devolve para um developer sem nenhum evento?',
        opcoes: ['200 com zeros', '400', '404', '500'],
        correta: 2,
        explicacao: 'O case pede "404 para developer sem dados". Já um mês sem eventos, para quem tem eventos em outros meses, volta 200 com zeros.',
      },
      {
        tipo: 'multipla',
        pergunta: '"400 not found" está certo?',
        opcoes: [
          'Sim, 400 é not found',
          'Não: 404 é Not Found; 400 é Bad Request (o pedido está errado)',
          'Sim, os dois são iguais',
          'Não: not found é 500',
        ],
        correta: 1,
        explicacao: '400 Bad Request = dados ou parâmetros inválidos. 404 Not Found = o recurso não existe. A tela traduz o 404 de rota como "Página não encontrada".',
      },
      {
        tipo: 'aberta',
        pergunta: 'Por que 201 e não 200 no POST /events?',
        resposta: '201 Created diz que um recurso novo foi criado. 200 é um "ok" genérico. O case pede 201 explicitamente.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Por que 409 e não 400 para evento repetido?',
        resposta:
          'O evento repetido não tem nada de errado nos campos: ele é válido, mas entra em conflito com o que já está gravado. 409 Conflict descreve isso; 400 diria que os dados estão malformados.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Quando o /health responde 503?',
        opcoes: ['Quando não há eventos', 'Quando a API está no ar mas não consegue falar com o DynamoDB', 'Quando o front cai', 'Nunca'],
        correta: 1,
        explicacao: 'O /health faz um DescribeTable na tabela de eventos. Se falhar, responde 503 com o código DATABASE_UNAVAILABLE. O healthcheck do compose também depende disso.',
      },
    ],
  },
  {
    id: 'validacao-erros',
    titulo: 'Validação e códigos de erro',
    grupo: 'Backend (Go)',
    resumo: [
      'Regras do case: event_id UUID; developer_id não vazio; tool em devin/copilot/bedrock; quantity > 0; cost_usd >= 0; timestamp ISO-8601 e não no futuro.',
      'A validação junta TODOS os erros antes de responder (o case exige). O DTO aponta os campos vazios; o service, as regras; comErrosDoDTO junta sem repetir campo.',
      'Todo erro volta no mesmo formato: {"code", "message", "errors"}. O status diz a família; o code diz qual erro foi (VALIDATION_ERROR, NO_DATA, DUPLICATE_EVENT, ROUTE_NOT_FOUND…).',
      'Os códigos ficam em api/internal/adapters/web/codigos_erro.go. No front, a pasta ts/erros/ traduz cada código numa mensagem para a tela.',
      'Rota que não existe vira 404 ROUTE_NOT_FOUND e método errado vira 405 METHOD_NOT_ALLOWED, em JSON (por padrão o Go responderia em texto puro).',
      'Erros inesperados viram 500 INTERNAL_ERROR com mensagem genérica; o detalhe vai só para o log, para não vazar informação interna.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'Por que ter um "code" se já existe o status HTTP?',
        resposta:
          'Porque o mesmo status tem causas diferentes. Dois 404: NO_DATA (developer sem eventos, a tela mostra "vazio") e ROUTE_NOT_FOUND (endereço errado, "Página não encontrada"). Dois 409: evento repetido e ID de programador repetido. O front decide pelo código, sem depender do texto da mensagem, que pode mudar.',
        ondeVer: 'frontend/src/app/ts/erros/codigos.ts',
      },
      {
        tipo: 'multipla',
        pergunta: 'Um evento com tool "chatgpt" e quantity 0. O que a API responde?',
        opcoes: [
          '400 só com o erro de tool',
          '400 com os dois erros (tool e quantity)',
          '201, porque o resto está certo',
          '409',
        ],
        correta: 1,
        explicacao: 'O case pede todos os erros de validação, não só o primeiro. Teste na aba Simular erros → "Evento inválido".',
      },
      {
        tipo: 'aberta',
        pergunta: 'Por que o 500 não mostra o erro real para quem chamou?',
        resposta:
          'Detalhes internos (nome de tabela, stack, mensagens do SDK) ajudam um atacante e não ajudam o usuário. A API loga o erro completo em JSON (para investigar) e responde só "erro interno" com o código INTERNAL_ERROR.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Onde a tela decide a mensagem de um erro da API?',
        opcoes: ['Em cada componente, com if', 'Na pasta ts/erros/ (traduzirErro)', 'No nginx', 'Na API, que já manda o texto da tela'],
        correta: 1,
        explicacao: 'traduzirErro (ts/erros/traduzir-erro.ts) olha o status 0, depois o code, depois o status HTTP. Os textos ficam todos em ts/erros/codigos.ts.',
      },
    ],
  },
  {
    id: 'graceful',
    titulo: 'Graceful shutdown e timeouts',
    grupo: 'Backend (Go)',
    resumo: [
      'docker compose down (ou docker stop) manda SIGTERM para o processo e espera 10 segundos; depois disso, mata com SIGKILL.',
      'Sem tratamento, a API morreria na hora, cortando requisições no meio (ex.: uma gravação).',
      'Com graceful shutdown: signal.NotifyContext escuta SIGINT/SIGTERM, a API para de aceitar conexões novas e server.Shutdown espera até 10 s as requisições em andamento.',
      'No teste, a API desligou em 0,7 s, com os logs "desligando: esperando as requisições em andamento" e "API desligada".',
      'Timeouts do servidor: ReadHeaderTimeout 5 s, ReadTimeout 10 s, WriteTimeout 15 s, IdleTimeout 60 s. Eles evitam que clientes lentos (ou maliciosos) prendam conexões para sempre.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'O que é graceful shutdown e por que importa num container?',
        resposta:
          'É desligar "com educação": ao receber o sinal de parada, parar de aceitar requisições novas e terminar as que já começaram antes de sair. Em containers isso acontece o tempo todo (deploy, escala, reinício). Sem isso, requisições são cortadas e o cliente recebe erro sem saber se gravou.',
        ondeVer: 'api/cmd/api/main.go',
      },
      {
        tipo: 'multipla',
        pergunta: 'Que sinal o Docker manda primeiro para parar um container?',
        opcoes: ['SIGKILL', 'SIGTERM', 'SIGHUP', 'Nenhum, ele só desliga'],
        correta: 1,
        explicacao: 'Primeiro SIGTERM (pedido para encerrar), e só depois do prazo (10 s por padrão) o SIGKILL, que não pode ser tratado.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Para que serve o ReadHeaderTimeout?',
        resposta:
          'Limita quanto tempo um cliente pode demorar para mandar os cabeçalhos. Sem ele, um ataque "slowloris" abre muitas conexões e manda bytes bem devagar, prendendo o servidor.',
      },
    ],
  },
  {
    id: 'logs',
    titulo: 'Logs estruturados (JSON)',
    grupo: 'Backend (Go)',
    resumo: [
      'O case pede logs que "ajudem a investigar um problema". A API usa log/slog com saída em JSON.',
      'O middleware Log (security.go) registra cada requisição: método, caminho, status e duração.',
      'Erros inesperados são logados com o detalhe (level ERROR), enquanto a resposta ao cliente é genérica.',
      'JSON é fácil de filtrar em ferramentas (CloudWatch, Datadog, jq): ex.: todas as requisições com status 500.',
      'Para ver: docker compose logs -f api (ou make logs).',
      'A aba Logs tem duas visões: "Mensagens do chat" (tabela chat_logs) e "Requisições da API" (tabela api_logs).',
      'Requisições da API: o middleware Auditoria (auditoria.go) grava, depois de cada resposta, o status, o code e os campos recusados. É onde aparecem os 400 e o 409 do seed.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'Por que log em JSON e não texto comum?',
        resposta:
          'Porque cada campo vira algo pesquisável: dá para filtrar por status, somar durações ou achar todas as requisições de um caminho, sem regex em texto livre. Ferramentas de observabilidade leem JSON direto.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Qual comando mostra os logs da API no Docker?',
        opcoes: ['docker compose ps', 'docker compose logs -f api', 'docker logs localstack', 'go run ./cmd/api'],
        correta: 1,
        explicacao: 'O -f acompanha em tempo real. make logs faz o mesmo.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Qual a diferença entre a aba Logs e os logs da API?',
        resposta:
          'A visão "Mensagens do chat" é dado de negócio: cada mensagem, na tabela chat_logs (GET /logs). Os logs da API são o diário técnico de cada requisição: saem em JSON no terminal (o que o case pede) e também ficam na tabela api_logs, que a visão "Requisições da API" lê pelo GET /request-logs.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Onde você vê, pela tela, os eventos inválidos que o seed manda?',
        opcoes: [
          'Na aba Consumo, na lista de eventos',
          'Na aba Logs → Requisições da API, filtrando "só os erros"',
          'Na aba Tabela, na tabela usage_events',
          'Não dá para ver: eles não são gravados em lugar nenhum',
        ],
        correta: 1,
        explicacao:
          'Os eventos inválidos são recusados, então não entram em usage_events. O que fica é o registro da requisição (status 400, VALIDATION_ERROR e os campos) na tabela api_logs.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Por que a API grava o log da requisição em segundo plano (goroutine) e não antes de responder?',
        resposta:
          'Para a resposta não esperar o banco: o cliente recebe o 201 ou o 400 na hora, e a gravação do log acontece depois. Se o log falhar, a API só escreve um aviso; a requisição em si não é afetada. A troca é que, se a API cair logo depois de responder, esse registro pode se perder, o que é aceitável para um log.',
      },
    ],
  },

  // ───────────────────────────── Banco de dados ─────────────────────────────
  {
    id: 'dynamodb',
    titulo: 'DynamoDB e a modelagem',
    grupo: 'Banco de dados',
    resumo: [
      'DynamoDB é NoSQL chave-valor: não tem joins nem colunas fixas. Você modela pelas consultas que vai fazer.',
      'Chave de partição (HASH) agrupa os itens; chave de ordenação (RANGE) ordena dentro do grupo.',
      'usage_events: partição developer_id, ordenação sk = "timestamp#event_id". Todas as consultas do case são de UMA pessoa e por DATA.',
      'Recentes: Query developer_id = :dev, ScanIndexForward=false (de trás para frente) e Limit.',
      'Mês: Query developer_id = :dev AND begins_with(sk, "2026-12"). O timestamp em UTC no mesmo formato faz a ordem alfabética ser a cronológica.',
      'O "#event_id" no fim evita que dois eventos no mesmo segundo se sobrescrevam.',
      'Nenhuma consulta usa Scan (varrer a tabela inteira) e não precisa de índice secundário.',
      'Outras tabelas: event_ids (barra o duplicado), developers (cadastro) e chat_logs (logs do chat).',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'Por que você escolheu essas chaves na usage_events?',
        resposta:
          'Porque as três consultas do case são sempre de uma pessoa e sempre por data. Partição por developer_id deixa todos os eventos dela juntos; a sk começando pelo timestamp deixa ordenado por data, então "recentes" é uma Query de trás para frente e "o mês" é um begins_with. O event_id no fim garante unicidade da chave.',
        ondeVer: 'README → Modelagem no DynamoDB',
      },
      {
        tipo: 'multipla',
        pergunta: 'Como a API busca os eventos de dezembro de 2026?',
        opcoes: [
          'Scan na tabela filtrando por mês',
          'Query com developer_id = :dev AND begins_with(sk, "2026-12")',
          'GetItem com o mês',
          'Um índice secundário por mês',
        ],
        correta: 1,
        explicacao: 'Uma Query na partição da pessoa, só com os itens cujo sk começa pelo mês. Sem Scan e sem índice extra.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Por que o Scan é evitado?',
        opcoes: [
          'Porque ele lê a tabela inteira: fica mais lento e mais caro conforme a tabela cresce',
          'Porque ele não existe no LocalStack',
          'Porque ele só funciona com índice',
          'Porque ele apaga itens',
        ],
        correta: 0,
        explicacao: 'O Scan lê tudo e filtra depois (você paga pelo que leu). A Query lê só a partição pedida.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Qual a limitação dessa modelagem?',
        resposta:
          'Não existe uma consulta "todos os developers" nem "gasto por ferramenta da empresa": a chave é por pessoa. Para isso, seria preciso um índice secundário global (GSI) ou uma tabela de agregados. O case não pede essas consultas.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Por que o timestamp precisa estar sempre em UTC e no mesmo formato?',
        resposta:
          'A sk é texto, e o DynamoDB ordena texto alfabeticamente. Com todos em UTC e formato fixo (2026-12-15T10:30:00Z), ordem alfabética = ordem cronológica, e o begins_with("2026-12") pega o mês certo. Fusos diferentes quebrariam a ordem e o filtro do mês.',
      },
    ],
  },
  {
    id: 'duplicado',
    titulo: 'Evento duplicado (409) e transação',
    grupo: 'Banco de dados',
    resumo: [
      'Problema: a chave timestamp#event_id não impede o mesmo event_id com OUTRO horário (seria outra chave, e o evento contaria duas vezes no resumo).',
      'Solução: a tabela event_ids, só com a chave event_id.',
      'Cada gravação é uma transação (TransactWriteItems) com dois Put: o event_id em event_ids com a condição attribute_not_exists(event_id), e o evento em usage_events.',
      'Se o event_id já existe, o DynamoDB cancela a transação INTEIRA (nada é gravado) e a API responde 409 DUPLICATE_EVENT.',
      'A transação garante isso mesmo com duas requisições ao mesmo tempo (sem "ler e depois gravar", que teria corrida).',
      'Isso torna o POST /events idempotente: reenviar não muda nada. O seed pode rodar de novo sem duplicar.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'Por que não basta consultar se o event_id existe antes de gravar?',
        resposta:
          'Porque entre a consulta e a gravação outra requisição pode gravar o mesmo ID (condição de corrida). A condição attribute_not_exists dentro da transação é avaliada pelo próprio DynamoDB no momento da escrita, de forma atômica.',
        ondeVer: 'api/internal/adapters/dynamo/evento_dao.go (Salvar)',
      },
      {
        tipo: 'multipla',
        pergunta: 'O que acontece com o evento quando a condição do event_ids falha?',
        opcoes: [
          'O evento é gravado e só o event_ids falha',
          'Nada é gravado: a transação inteira é cancelada',
          'O evento antigo é substituído',
          'O DynamoDB grava com outro ID',
        ],
        correta: 1,
        explicacao: 'Transação é tudo ou nada. Por isso o resumo nunca conta o repetido.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Que alternativa você considerou?',
        resposta:
          'Um item de controle dentro da própria usage_events (ex.: sk = "ID#<event_id>"). Funciona, mas mistura dois tipos de item na mesma tabela e complica as Queries. A tabela separada ficou mais clara.',
      },
    ],
  },
  {
    id: 'paginacao',
    titulo: 'Paginação (next_token)',
    grupo: 'Banco de dados',
    resumo: [
      'Onde está na tela: Consumo → Eventos recentes → botão "Carregar mais" (a tela pede 5 por vez para o botão aparecer; a API usa o padrão 20).',
      'A API pede limit + 1 itens ao DynamoDB. Se veio o item extra, existe próxima página.',
      'O next_token é a sk do último item devolvido, em base64 URL. Quem chama só devolve o token, sem saber o formato (token "opaco").',
      'Na próxima página, o token vira o ExclusiveStartKey da Query: o DynamoDB continua de onde parou.',
      'Pedir um a mais evita a última página vazia (o LastEvaluatedKey do DynamoDB pode existir mesmo sem mais itens).',
      'Token inválido → 400 com o campo next_token.',
    ],
    perguntas: [
      {
        tipo: 'multipla',
        pergunta: 'Onde fica a paginação na tela?',
        opcoes: ['Na aba Logs', 'No botão "Carregar mais" da lista de Eventos recentes, na aba Consumo', 'No Swagger', 'Não existe'],
        correta: 1,
        explicacao: 'O botão só aparece quando a API devolve next_token, e some na última página.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Por que paginação por token e não por número de página (?page=3)?',
        resposta:
          'O DynamoDB não sabe "pular" para a página 3: ele continua a partir de uma chave (ExclusiveStartKey). O token carrega essa chave. Também é mais estável: se entrarem eventos novos, a página seguinte não repete nem pula itens.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Por que o token é "opaco" (base64)?',
        resposta:
          'Para o formato da chave ficar escondido. Se um dia a sk mudar, quem usa a API não quebra, porque nunca dependeu do conteúdo do token.',
        ondeVer: 'api/internal/adapters/web/evento_dto.go (codificarToken)',
      },
    ],
  },
  {
    id: 'localstack',
    titulo: 'LocalStack',
    grupo: 'Banco de dados',
    resumo: [
      'LocalStack é um "AWS de mentira" que roda num container: responde às mesmas chamadas da AWS, sem conta, custo ou internet.',
      'A API fala com ele exatamente como falaria com a Amazon; só muda o endereço (DYNAMODB_ENDPOINT=http://localstack:4566).',
      'As credenciais são falsas (test/test): o LocalStack não confere.',
      'Os dados ficam na memória: somem no docker compose down. No restart, o seed grava de novo.',
      'A "migration" é o infra/localstack/init-aws.sh: o LocalStack roda tudo que está em /etc/localstack/init/ready.d quando liga. O script cria as 4 tabelas e os 4 programadores.',
      'O healthcheck do compose só fica verde quando a última tabela existe; só então a API sobe.',
      'awslocal é o "aws" já apontado para o LocalStack: docker compose exec localstack awslocal dynamodb scan --table-name usage_events.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'O que é o LocalStack e por que usar?',
        resposta:
          'É um emulador dos serviços da AWS que roda em Docker. Permite desenvolver e testar com DynamoDB sem conta na AWS, sem custo e sem internet, e qualquer avaliador sobe o ambiente igual com docker compose up.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Onde as tabelas são criadas?',
        opcoes: ['No main.go da API', 'No infra/localstack/init-aws.sh', 'No seed.sh', 'Pelo Angular'],
        correta: 1,
        explicacao: 'O case pede a tabela criada automaticamente no startup. O script roda quando o LocalStack fica pronto.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Por que os dados somem no docker compose down?',
        opcoes: [
          'Porque o LocalStack guarda tudo na memória (sem volume em disco)',
          'Porque a API apaga ao desligar',
          'Porque o seed apaga',
          'Porque o DynamoDB expira os itens',
        ],
        correta: 0,
        explicacao: 'Para testes isso é bom: cada subida começa limpa e o seed grava os mesmos dados de exemplo.',
      },
    ],
  },

  // ───────────────────────────── Infraestrutura ─────────────────────────────
  {
    id: 'dockerfile',
    titulo: 'Dockerfile (multi-stage)',
    grupo: 'Infraestrutura',
    resumo: [
      'Dockerfile é a receita da imagem. Imagem = pacote pronto; container = a imagem rodando.',
      'Multi-stage: uma etapa "build" com as ferramentas (compilador) e uma etapa final só com o resultado.',
      'API: compila com golang:1.25-alpine e copia só o binário para gcr.io/distroless/static-debian12:nonroot. A imagem final não tem shell, nem compilador, nem root.',
      'Front: compila com node:24-alpine (npm ci + ng build) e serve os arquivos estáticos com nginx:1.29-alpine.',
      'Cache de camadas: copiar go.mod/go.sum (ou package.json) e baixar dependências ANTES de copiar o código. Se só o código mudar, o Docker reaproveita a etapa das dependências.',
      'CGO_ENABLED=0 gera um binário estático, que roda na imagem distroless; -ldflags "-s -w" tira símbolos de depuração e deixa o binário menor.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'O que tem no Dockerfile da API e por que duas etapas?',
        resposta:
          'A primeira etapa usa a imagem do Go para baixar as dependências e compilar o binário. A segunda copia só o binário para uma imagem distroless. Resultado: imagem pequena (poucos MB), sem compilador e sem shell, o que reduz o tamanho e a superfície de ataque.',
        ondeVer: 'api/Dockerfile',
      },
      {
        tipo: 'multipla',
        pergunta: 'Por que copiar go.mod e go.sum antes do resto do código?',
        opcoes: [
          'Para o Docker reaproveitar a camada das dependências quando só o código muda',
          'Porque o Go exige essa ordem',
          'Para a imagem ficar menor',
          'Não faz diferença',
        ],
        correta: 0,
        explicacao: 'Cada instrução é uma camada em cache. Dependências mudam pouco; código muda sempre.',
      },
      {
        tipo: 'multipla',
        pergunta: 'O que significa a imagem "distroless:nonroot"?',
        opcoes: [
          'Uma imagem sem sistema operacional completo (sem shell) e que roda sem usuário root',
          'Uma imagem que não precisa de Docker',
          'Uma imagem com Debian completo',
          'Uma imagem só para testes',
        ],
        correta: 0,
        explicacao: 'Tem só o mínimo para rodar um binário estático. Se alguém invadir, não há shell nem ferramentas para usar.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Qual a diferença entre imagem e container?',
        resposta: 'A imagem é o pacote pronto e imutável (a receita assada). O container é uma instância rodando dessa imagem. Da mesma imagem saem vários containers.',
      },
    ],
  },
  {
    id: 'compose',
    titulo: 'Docker Compose',
    grupo: 'Infraestrutura',
    resumo: [
      'O docker-compose.yml descreve todos os serviços e sobe tudo junto: localstack, api, frontend, seed e dynamo-ui.',
      'Ordem: depends_on com condition: service_healthy. O LocalStack fica saudável quando as tabelas existem; aí a API sobe; o seed espera o /health da API.',
      'Rede interna: cada serviço é achado pelo nome. Por isso a API usa http://localstack:4566, e não localhost.',
      'Configuração por variáveis de ambiente na seção environment (endpoint, tabelas, porta, CORS), como o case pede.',
      'Comandos: up --build -d (sobe e reconstrói), ps, logs -f api, restart localstack (zera o banco), down (derruba tudo).',
      'O seed é um serviço que roda e termina: aparecer "Exited (0)" é o esperado.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'Como a API encontra o banco dentro do Docker?',
        resposta:
          'Pela variável DYNAMODB_ENDPOINT=http://localstack:4566, definida no compose. Os containers ficam na mesma rede, e o Docker resolve o nome do serviço (localstack) para o IP do container.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Por que o navegador chama localhost:8080 e a API chama localstack:4566?',
        opcoes: [
          'O navegador roda na sua máquina (fora da rede do Docker); a API roda dentro da rede, onde os serviços se acham pelo nome',
          'Por causa do CORS',
          'Porque o LocalStack não aceita localhost',
          'É só uma convenção, tanto faz',
        ],
        correta: 0,
        explicacao: 'O front é servido pelo nginx, mas o código Angular executa no navegador, que só enxerga as portas publicadas (ports:).',
      },
      {
        tipo: 'multipla',
        pergunta: 'O que garante que a API só sobe depois da tabela existir?',
        opcoes: ['O sleep no script', 'depends_on com condition: service_healthy + o healthcheck do LocalStack', 'O main.go tenta até conseguir', 'Nada garante'],
        correta: 1,
        explicacao: 'O healthcheck faz um DescribeTable na última tabela criada pelo init-aws.sh.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Aparece "port is already allocated". O que fazer?',
        resposta: 'Outro programa usa a porta (ex.: um go run ou ng serve esquecido). Pare esse programa (Ctrl+C) ou rode docker compose down antes de subir de novo.',
      },
    ],
  },
  {
    id: 'seed',
    titulo: 'Seed (dados de exemplo)',
    grupo: 'Infraestrutura',
    resumo: [
      'O case pede um scripts/seed.sh com 15+ eventos válidos (3+ developers, 3 ferramentas, mais de um mês) e 2 a 3 inválidos, tudo via POST /events.',
      'O nosso grava 16 eventos válidos, 19 logs do chat, 3 eventos inválidos (400) e 1 repetido (409).',
      'Roda sozinho no docker compose up: o serviço seed (imagem curlimages/curl) espera o /health e chama a API.',
      'Passa SEMPRE pela API, nunca grava direto no banco: assim o seed também testa a validação.',
      'Pode rodar de novo sem duplicar: eventos repetidos voltam 409 e os logs só entram se ainda não houver nenhum.',
      'Foi reescrito em sh puro (POSIX) para rodar na imagem pequena do curl, que não tem bash.',
    ],
    perguntas: [
      {
        tipo: 'multipla',
        pergunta: 'Por que o seed usa a API e não grava direto no DynamoDB?',
        opcoes: [
          'O case pede "via POST /events", e assim os dados passam pela mesma validação de qualquer cliente',
          'Porque é mais rápido',
          'Porque o DynamoDB não aceita scripts',
          'Porque o LocalStack proíbe',
        ],
        correta: 0,
        explicacao: 'E os eventos inválidos do seed demonstram o 400.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Por que o container do seed fica como "Exited (0)"?',
        resposta: 'Ele é uma tarefa, não um servidor: grava os dados e termina. Código de saída 0 = terminou sem erro. O CI confere exatamente isso.',
      },
    ],
  },
  {
    id: 'cors',
    titulo: 'CORS',
    grupo: 'Infraestrutura',
    resumo: [
      'O front (localhost:4200) e a API (localhost:8080) têm origens diferentes. Sem CORS, o navegador bloqueia as respostas da API.',
      'A API responde com Access-Control-Allow-Origin só para as origens de CORS_ORIGINS (hoje http://localhost:4200).',
      'Antes de PUT, DELETE ou JSON, o navegador faz um "preflight" (OPTIONS). A API responde 204 sem chegar nas controllers.',
      'O case deixa escolher CORS ou proxy. Escolhemos CORS: funciona igual no ng serve e no Docker, sem configurar proxy no nginx.',
      'Importante: CORS NÃO protege a API. Ele só controla o que o navegador deixa uma página fazer; curl, Postman e scripts chamam normalmente.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'CORS é segurança?',
        resposta:
          'Não da API. É uma proteção do navegador para o usuário: impede que um site qualquer leia respostas de outra origem usando os cookies dele. Quem chama de fora do navegador (curl, scripts) não passa por CORS. Para proteger a API, é preciso autenticação.',
      },
      {
        tipo: 'multipla',
        pergunta: 'O que é o preflight?',
        opcoes: [
          'Uma requisição OPTIONS que o navegador faz antes, perguntando se pode mandar a requisição real',
          'O primeiro deploy',
          'Um teste do CI',
          'O healthcheck',
        ],
        correta: 0,
        explicacao: 'A API responde 204 com os métodos e cabeçalhos permitidos (security.go).',
      },
      {
        tipo: 'aberta',
        pergunta: 'Qual seria a alternativa ao CORS?',
        resposta:
          'Um proxy: o front chamaria /api no mesmo endereço dele (4200), e o servidor do front repassaria para a API. Como tudo fica na mesma origem, o navegador não exige CORS. No ng serve seria o proxy.conf.json; no Docker, uma regra no nginx.',
      },
    ],
  },
  {
    id: 'ci',
    titulo: 'CI (GitHub Actions)',
    grupo: 'Infraestrutura',
    resumo: [
      'O CI roda a cada push e pull request, numa máquina Linux limpa do GitHub (.github/workflows/ci.yml).',
      'Etapa API: gofmt (formatação), go vet (erros comuns) e go test (unitários, com o DAO em memória).',
      'Etapa Frontend: npm ci, ng test (Chrome sem janela) e ng build de produção.',
      'Etapa Integração (depois das duas): docker compose up --build, espera a API, confere que o seed saiu com código 0, compara o resumo do dev-123 em dezembro (7 eventos, US$ 62,55) e roda os testes do DynamoDB contra o LocalStack.',
      'Valor: prova o essencial "código compila e testes passam" em outra máquina, a cada commit.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'O que o seu CI faz?',
        resposta:
          'Três etapas. A da API formata, analisa e roda os testes unitários. A do front roda os testes e o build. A de integração sobe o compose inteiro, como o avaliador faria, e confere o seed, um resumo com valores conhecidos e os testes contra o LocalStack. Se algo falha, mostra os logs dos containers.',
        ondeVer: '.github/workflows/ci.yml',
      },
      {
        tipo: 'multipla',
        pergunta: 'Por que a etapa de integração só roda depois das outras?',
        opcoes: [
          'Porque ela é a mais lenta e cara: não vale subir o Docker se os testes unitários já falharam',
          'Porque o GitHub exige',
          'Porque ela apaga as outras',
          'Não há motivo',
        ],
        correta: 0,
        explicacao: 'needs: [api, frontend] no YAML. As duas primeiras rodam em paralelo.',
      },
    ],
  },
  {
    id: 'docs-make',
    titulo: 'OpenAPI, Swagger e Makefile',
    grupo: 'Infraestrutura',
    resumo: [
      'OpenAPI é um arquivo (api/openapi.yaml) que descreve todos os endpoints, parâmetros, corpos e respostas.',
      'A API guarda esse arquivo dentro do binário (go:embed) e serve em GET /openapi.yaml.',
      'A aba "Documentação da API" mostra o Swagger UI (pacote swagger-ui-dist, sem internet) num iframe; o Try it out chama a API de verdade.',
      'O Makefile junta os comandos úteis: make up, down, ps, logs, reset, seed, test, test-integracao e build. "make" sozinho lista tudo.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'Por que documentar a API em OpenAPI?',
        resposta:
          'É um contrato legível por pessoas e por ferramentas: gera a tela do Swagger, clientes em outras linguagens e testes de contrato. Quem consome a API sabe o formato sem ler o código.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Como a documentação chega na tela sem uma porta própria?',
        opcoes: [
          'A API serve o openapi.yaml e o front tem o Swagger UI como pacote, mostrado num iframe',
          'Pelo dynamodb-admin',
          'Pelo GitHub',
          'Ela é gerada pelo Angular',
        ],
        correta: 0,
        explicacao: 'Antes havia um container do Swagger na porta 8002; agora tudo passa pelas portas 4200 (front) e 8080 (API).',
      },
    ],
  },

  // ───────────────────────────── Frontend (Angular) ─────────────────────────────
  {
    id: 'angular',
    titulo: 'Angular no projeto',
    grupo: 'Frontend (Angular)',
    resumo: [
      'Angular 20 com componentes standalone (sem NgModule) e signals para o estado da tela.',
      'Pastas: html/ (templates), css/ (estilos) e ts/ (lógica). Dentro de ts/: endpoints/ (URLs), services/ (chamadas HTTP), types/ (tipagem) e erros/ (tradução de erros).',
      'A tela do case é a PaginaConsumo, com 3 componentes: CardsResumo, TabelaFerramentas e ListaEventos. Eles só recebem dados (input()) e avisam ações (output()).',
      'Estados: carregando, erro, vazio e pronto, com @switch no template. 404 da API é tratado como vazio (não é falha).',
      'O resumo e os eventos são buscados juntos com forkJoin: a tela só sai de "carregando" quando os dois chegam.',
      'O Angular roda no navegador: o build gera arquivos estáticos que o nginx serve.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'Como a tela de Consumo está organizada?',
        resposta:
          'A PaginaConsumo guarda o estado (developer, mês, estado da tela, resumo, eventos) e faz a consulta pelo ConsumoService. Os componentes CardsResumo, TabelaFerramentas e ListaEventos só recebem os dados por input() e mostram. Assim a regra fica num lugar só e os componentes são fáceis de testar.',
        ondeVer: 'frontend/src/app/ts/pagina-consumo.ts',
      },
      {
        tipo: 'multipla',
        pergunta: 'O que é um signal?',
        opcoes: [
          'Um valor reativo: quando muda, o Angular atualiza só o que depende dele na tela',
          'Um sinal do sistema operacional',
          'Um evento HTTP',
          'Um tipo de teste',
        ],
        correta: 0,
        explicacao: 'Ex.: estado = signal<EstadoTela>("carregando"); estado.set("pronto"). No template, lê-se estado().',
      },
      {
        tipo: 'multipla',
        pergunta: 'Por que o 404 vira "vazio" e não "erro" na tela de Consumo?',
        opcoes: [
          'Porque 404 = developer sem dados: é uma resposta válida, não uma falha',
          'Porque o Angular não entende 404',
          'Porque a API nunca manda 404',
          'Por engano',
        ],
        correta: 0,
        explicacao: 'Erro é quando algo falhou (API fora, 500). Sem dados é um estado normal, com mensagem própria.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Qual a diferença entre a pasta endpoints e a pasta services?',
        resposta:
          'endpoints/ só sabe as URLs: uma função por requisição (ex.: resumoDoMes(id) devolve a URL). services/ faz a chamada HTTP com o HttpClient, passa os parâmetros e devolve Observables tipados. Se uma URL muda, mexe-se em endpoints; se muda como chamar, em services.',
        ondeVer: 'frontend/src/app/ts/endpoints/ e frontend/src/app/ts/services/',
      },
    ],
  },
  {
    id: 'onde-esta',
    titulo: 'Onde está cada coisa no projeto',
    grupo: 'Frontend (Angular)',
    resumo: [
      'API: api/cmd/api/main.go (monta tudo), api/internal/{domain, ports, service, adapters}.',
      'Rotas da API: nas controllers (adapters/web/*_controller.go), no método Rotas.',
      'Front: frontend/src/app/{html, css, ts}. Chamadas à API: ts/endpoints (URLs) e ts/services (HTTP).',
      'Tipagem do front: ts/types/ (eventos, programadores, logs, chat). Erros: ts/erros/.',
      'Infra: docker-compose.yml, infra/localstack/init-aws.sh, scripts/seed.sh, Makefile, .github/workflows/ci.yml.',
      'Testes: ao lado do código (*_test.go no Go, *.spec.ts no Angular).',
    ],
    perguntas: [
      {
        tipo: 'multipla',
        pergunta: 'Em qual pasta estão as chamadas de API do front?',
        opcoes: ['frontend/src/app/html', 'frontend/src/app/ts/endpoints e ts/services', 'api/internal/ports', 'requisicoes/'],
        correta: 1,
        explicacao: 'endpoints/ tem as URLs, services/ faz as chamadas. A pasta requisicoes/ na raiz são arquivos .http para chamar à mão.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Onde fica o cálculo do resumo do mês?',
        opcoes: ['No Angular', 'Em api/internal/domain/resumo.go (CalcularResumo)', 'No DynamoDB', 'No seed.sh'],
        correta: 1,
        explicacao: 'O service busca os eventos do mês e o domínio soma custo, quantidade e eventos por ferramenta, arredondando para 2 casas.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Onde a API escolhe entre o DAO em memória e o do DynamoDB?',
        opcoes: ['No service', 'No api/cmd/api/main.go, pela variável DYNAMODB_ENDPOINT', 'No docker-compose.yml', 'No Dockerfile'],
        correta: 1,
        explicacao: 'Sem DYNAMODB_ENDPOINT, a API guarda na memória (útil para desenvolver). No compose a variável aponta para o LocalStack.',
      },
      {
        tipo: 'multipla',
        pergunta: 'Onde ficam os textos de erro mostrados na tela?',
        opcoes: ['frontend/src/app/ts/erros/codigos.ts', 'api/openapi.yaml', 'Em cada HTML', 'No README'],
        correta: 0,
        explicacao: 'MENSAGEM_POR_CODIGO e MENSAGEM_POR_STATUS. A função traduzirErro escolhe qual usar.',
      },
      {
        tipo: 'aberta',
        pergunta: 'Onde estão definidas as validações do evento?',
        resposta:
          'Campos obrigatórios no DTO (api/internal/adapters/web/evento_dto.go, método Validar) e as regras do case no service (api/internal/service/evento_service.go). A controller junta os dois com comErrosDoDTO.',
      },
    ],
  },

  // ───────────────────────────── Qualidade ─────────────────────────────
  {
    id: 'testes',
    titulo: 'Testes',
    grupo: 'Qualidade',
    resumo: [
      'O case pede testes de comportamento real (não só cobertura), no mínimo da validação e do cálculo do resumo, e ao menos um no front.',
      'Go, unitários: service (validação com todos os erros, casos de limite, resumo, 404, paginação, duplicado) e web (a API montada de ponta a ponta com httptest, CORS, códigos de erro).',
      'Go, integração: os DAOs contra o LocalStack de verdade (ordem, filtro do mês, paginação, transação do duplicado). Só rodam com DYNAMODB_ENDPOINT.',
      'Angular: Jasmine + Karma no Chrome sem janela. HttpTestingController simula as respostas da API sem rede.',
      'Os testes do service usam o DAO em memória e um relógio fixo (agora = 24/12/2026), para "timestamp no futuro" ser determinístico.',
    ],
    perguntas: [
      {
        tipo: 'aberta',
        pergunta: 'Por que o service recebe a função "agora" em vez de chamar time.Now?',
        resposta:
          'Para o teste controlar o tempo. Com um relógio fixo, "timestamp no futuro" e "mês atual" dão sempre o mesmo resultado, em qualquer dia que o teste rode. Em produção, o main.go passa time.Now.',
        ondeVer: 'api/internal/service/evento_service_test.go',
      },
      {
        tipo: 'multipla',
        pergunta: 'Qual a diferença entre os testes unitários e os de integração do projeto?',
        opcoes: [
          'Unitários usam o DAO em memória e rodam sem nada; integração falam com o DynamoDB do LocalStack',
          'Não há diferença',
          'Integração testam só o front',
          'Unitários precisam do Docker',
        ],
        correta: 0,
        explicacao: 'Os de integração pegam erros que a memória esconde: formato da chave, begins_with, transação.',
      },
      {
        tipo: 'aberta',
        pergunta: 'O que é "testar comportamento real e não só cobertura"?',
        resposta:
          'Testar o que importa para quem usa: "um evento com 5 problemas devolve os 5 erros", "o evento de 30/11 23:59 não entra em dezembro", "o repetido não conta no resumo". Cobertura alta com testes que só chamam funções sem conferir resultado não prova nada.',
      },
    ],
  },
];

/** Os grupos na ordem em que aparecem na tela. */
export const GRUPOS: TemaEstudo['grupo'][] = [
  'Case e apresentação',
  'Arquitetura',
  'Backend (Go)',
  'Banco de dados',
  'Infraestrutura',
  'Frontend (Angular)',
  'Qualidade',
];
