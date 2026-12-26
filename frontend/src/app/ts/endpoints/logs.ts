// Endpoints dos logs do chat. Uma função por requisição: cada uma devolve a URL.
// Quem faz a chamada é o services/logs.service.ts.
import { API_URL } from './api';

/** POST /logs: grava uma mensagem do chat */
export const registrarLog = () => `${API_URL}/logs`;

/** GET /logs?developer_id=&limit=: mensagens, da mais recente para a mais antiga */
export const listarLogs = () => `${API_URL}/logs`;
