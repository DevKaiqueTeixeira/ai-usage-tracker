import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';

import { apiSimuladaInterceptor } from './api-simulada';
import { routes } from './app.routes';

/** Configuração do app: rotas e HttpClient. */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    // Enquanto a API em Go não existe, o interceptor responde às chamadas /api.
    // Quando ela existir, é só tirar o withInterceptors.
    provideHttpClient(withInterceptors([apiSimuladaInterceptor])),
  ],
};
