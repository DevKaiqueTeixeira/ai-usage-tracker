// Monta o Swagger UI lendo o openapi.yaml que a própria API serve (GET /openapi.yaml).
// O endereço é o mesmo de API_URL (src/app/ts/endpoints/api.ts). Fica fixo aqui, e não
// num parâmetro da URL, para esta página não abrir documentação de qualquer endereço.
window.ui = SwaggerUIBundle({
  url: 'http://localhost:8080/openapi.yaml',
  dom_id: '#swagger',
});
