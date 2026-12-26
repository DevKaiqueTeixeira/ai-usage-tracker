import { bootstrapApplication } from '@angular/platform-browser';

import { App } from './app/ts/app';
import { appConfig } from './app/ts/app.config';

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
