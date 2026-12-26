// Endpoints do cadastro de programadores (CRUD). Uma função por requisição: cada uma devolve a URL.
// Quem faz a chamada é o services/programadores.service.ts.
import { API_URL } from './api';

/** GET /developers: lista em ordem alfabética */
export const listarProgramadores = () => `${API_URL}/developers`;

/** POST /developers: cadastra */
export const cadastrarProgramador = () => `${API_URL}/developers`;

/** PUT /developers/{id}: troca o nome */
export const editarProgramador = (developerId: string) => `${API_URL}/developers/${encodeURIComponent(developerId)}`;

/** DELETE /developers/{id}: exclui o cadastro */
export const excluirProgramador = (developerId: string) => `${API_URL}/developers/${encodeURIComponent(developerId)}`;
