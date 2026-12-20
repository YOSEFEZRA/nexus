import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { StorageService } from './core/storage.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    // האחסון (SQLite במכשיר / localStorage בדפדפן) נטען למטמון לפני
    // שהאפליקציה עולה, כדי ששירותים שקוראים אחסון ב־constructor
    // יראו את הנתונים האמיתיים.
    provideAppInitializer(() => inject(StorageService).init()),
  ],
};
