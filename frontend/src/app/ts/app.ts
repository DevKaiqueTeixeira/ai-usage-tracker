import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/**
 * Componente raiz: barra lateral com o menu e a tela da rota atual.
 * Visual: html/app.html | Estilos: css/app.css
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: '../html/app.html',
})
export class App {}
