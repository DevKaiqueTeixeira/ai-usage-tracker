# Requisições da API

Uma pasta por recurso e um arquivo por chamada. São arquivos `.http`: abra no VS Code com a extensão **REST Client** (ou no IntelliJ/GoLand, que já entende o formato) e clique em **Send Request** acima da linha do método.

A API precisa estar no ar (`docker compose up -d`). Todas usam `http://localhost:8080`, definido na primeira linha de cada arquivo.

| Pasta | Arquivo | Chamada |
|---|---|---|
| `saude/` | `verificar-api.http` | `GET /health` |
| `eventos/` | `registrar-evento.http` | `POST /events` |
| | `registrar-evento-invalido.http` | `POST /events` com erros (400) |
| | `registrar-evento-duplicado.http` | `POST /events` com `event_id` repetido (409) |
| | `listar-eventos.http` | `GET /developers/{id}/events`, com a próxima página pelo `next_token` |
| | `resumo-do-mes.http` | `GET /developers/{id}/summary` |
| `programadores/` | `listar.http` | `GET /developers` |
| | `buscar.http` | `GET /developers/{id}` |
| | `cadastrar.http` | `POST /developers` |
| | `editar.http` | `PUT /developers/{id}` |
| | `excluir.http` | `DELETE /developers/{id}` |
| `logs/` | `registrar-mensagem.http` | `POST /logs` |
| | `listar-todos.http` | `GET /logs` |
| | `listar-por-programador.http` | `GET /logs?developer_id=` |

Sem extensão, dá para fazer a mesma chamada com `curl`, copiando o método, a URL e o JSON.
