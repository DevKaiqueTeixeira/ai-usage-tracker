import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { EstruturaComponent } from './layout/estrutura/estrutura.component';

@Component({
  selector: 'app-root',
  imports: [EstruturaComponent, RouterOutlet],
  template: `
    <app-estrutura>
      <router-outlet />
    </app-estrutura>
  `,
})
export class App {}
