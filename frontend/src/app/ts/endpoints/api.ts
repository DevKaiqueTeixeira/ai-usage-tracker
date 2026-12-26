/**
 * Endereço da API em Go. O navegador chama direto a porta 8080, e a API libera
 * o Angular (:4200) por CORS. Vale com `ng serve` e com `docker compose up`.
 */
export const API_URL = 'http://localhost:8080';

/**
 * Visualizador das tabelas do DynamoDB (container dynamo-ui do docker-compose).
 * Não é a nossa API: é o dynamodb-admin, mostrado num iframe na aba Tabela.
 */
export const DYNAMO_UI_URL = 'http://localhost:8001';
