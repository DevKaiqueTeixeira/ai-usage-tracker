// Tipo do cadastro de programadores (GET/POST/PUT/DELETE /developers, extra).

/** Um programador cadastrado. O ID é o mesmo developer_id dos eventos. */
export interface Programador {
  developer_id: string;
  name: string;
}
