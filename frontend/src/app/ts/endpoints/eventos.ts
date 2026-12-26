// Endpoints de eventos (os do case). Uma função por requisição: cada uma devolve a URL.
// Quem faz a chamada é o services/consumo.service.ts.
import { API_URL } from './api';

/** POST /events: grava um evento de consumo */
export const registrarEvento = () => `${API_URL}/events`;

/** GET /developers/{id}/summary?month=YYYY-MM: resumo do mês */
export const resumoDoMes = (developerId: string) =>
  `${API_URL}/developers/${encodeURIComponent(developerId)}/summary`;

/** GET /developers/{id}/events?limit=N: eventos mais recentes */
export const eventosRecentes = (developerId: string) =>
  `${API_URL}/developers/${encodeURIComponent(developerId)}/events`;
