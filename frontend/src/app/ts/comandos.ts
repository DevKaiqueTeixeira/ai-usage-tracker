// Os comandos do Makefile (raiz do projeto), para a tela Comandos Makefile.
// Se um comando mudar no Makefile, mude aqui também.

export interface ComandoMake {
  /** O que se digita no terminal, ex.: "make evento-invalido". */
  comando: string;
  descricao: string;
  /** O que o comando roda por baixo (o mesmo que dá para colar sem o make). */
  porBaixo: string;
  /** Status HTTP esperado, nos comandos de demonstração. */
  esperado?: string;
}

export interface GrupoComandos {
  titulo: string;
  texto: string;
  comandos: ComandoMake[];
}

export const GRUPOS_DE_COMANDOS: GrupoComandos[] = [
  {
    titulo: 'Rodar o projeto',
    texto: 'Sobem, param e acompanham os containers (LocalStack, API, front, seed e dynamo-ui).',
    comandos: [
      { comando: 'make up', descricao: 'Sobe tudo em segundo plano, reconstruindo as imagens', porBaixo: 'docker compose up --build -d' },
      { comando: 'make down', descricao: 'Derruba tudo (os dados do LocalStack somem)', porBaixo: 'docker compose down' },
      { comando: 'make ps', descricao: 'Mostra os containers e a situação de cada um', porBaixo: 'docker compose ps' },
      { comando: 'make logs', descricao: 'Acompanha os logs em JSON da API (Ctrl+C para sair)', porBaixo: 'docker compose logs -f api' },
      { comando: 'make reset', descricao: 'Zera o banco e grava os dados de exemplo de novo', porBaixo: 'docker compose restart localstack && docker compose up -d --force-recreate seed' },
      { comando: 'make seed', descricao: 'Roda o seed de novo contra a API no ar (repetidos voltam 409)', porBaixo: 'sh scripts/seed.sh' },
    ],
  },
  {
    titulo: 'Testes e build',
    texto: 'Os mesmos que o CI roda a cada push.',
    comandos: [
      { comando: 'make test', descricao: 'Testes unitários da API e do front', porBaixo: 'make test-api && make test-front' },
      { comando: 'make test-api', descricao: 'go vet e testes da API em Go', porBaixo: 'cd api && go vet ./... && go test ./...' },
      { comando: 'make test-front', descricao: 'Testes do Angular num Chrome sem janela', porBaixo: 'cd frontend && npx ng test --watch=false --browsers=ChromeHeadless' },
      { comando: 'make test-integracao', descricao: 'Testes do DynamoDB contra o LocalStack (precisa dele no ar)', porBaixo: 'cd api && DYNAMODB_ENDPOINT=http://localhost:4566 go test ./internal/adapters/dynamo/ -v' },
      { comando: 'make build', descricao: 'Compila a API e o front sem Docker', porBaixo: 'cd api && go build ./... && cd ../frontend && npx ng build' },
    ],
  },
  {
    titulo: 'Demonstração',
    texto: 'Chamadas prontas contra a API (precisa dela no ar). Cada uma mostra o envio, o status e a resposta.',
    comandos: [
      { comando: 'make demo', descricao: 'Roteiro da apresentação: health, evento válido, resumo e evento inválido', porBaixo: 'sh scripts/demo.sh demo dev-123', esperado: '200 · 201 · 200 · 400' },
      { comando: 'make health', descricao: 'A API está no ar e falando com o DynamoDB', porBaixo: 'sh scripts/demo.sh health', esperado: '200' },
      { comando: 'make evento', descricao: 'Um evento válido, com event_id novo e horário de agora', porBaixo: 'sh scripts/demo.sh evento dev-123', esperado: '201' },
      { comando: 'make evento-invalido', descricao: 'Um evento com 6 erros: todos voltam juntos', porBaixo: 'sh scripts/demo.sh evento-invalido', esperado: '400' },
      { comando: 'make evento-repetido', descricao: 'Reenvia um event_id do seed', porBaixo: 'sh scripts/demo.sh evento-repetido', esperado: '409' },
      { comando: 'make json-quebrado', descricao: 'Um corpo que não é JSON', porBaixo: 'sh scripts/demo.sh json-quebrado', esperado: '400' },
      { comando: 'make mes-invalido', descricao: 'Resumo com month=abc', porBaixo: 'sh scripts/demo.sh mes-invalido dev-123', esperado: '400' },
      { comando: 'make sem-dados', descricao: 'Resumo de quem não tem eventos', porBaixo: 'sh scripts/demo.sh sem-dados', esperado: '404' },
      { comando: 'make rota-inexistente', descricao: 'Um endereço que a API não tem', porBaixo: 'sh scripts/demo.sh rota-inexistente', esperado: '404' },
      { comando: 'make erros', descricao: 'Todos os erros acima, um atrás do outro', porBaixo: 'sh scripts/demo.sh erros dev-123', esperado: '400 · 400 · 409 · 400 · 404 · 404' },
      { comando: 'make resumo DEV=dev-456 MES=2026-11', descricao: 'Resumo de um mês (sem MES, o mês atual)', porBaixo: 'sh scripts/demo.sh resumo dev-456 2026-11', esperado: '200' },
      { comando: 'make eventos DEV=dev-123 LIMITE=5', descricao: 'Eventos mais recentes', porBaixo: 'sh scripts/demo.sh eventos dev-123 5', esperado: '200' },
      { comando: 'make requisicoes', descricao: 'Últimas requisições que a API respondeu, com status e código', porBaixo: 'sh scripts/demo.sh requisicoes', esperado: '200' },
    ],
  },
];
