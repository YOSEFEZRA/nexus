import { Routes } from '@angular/router';
import { Home } from './features/home/home';
import { Academy } from './features/academy/academy';
import { NetLab } from './features/netlab/netlab';
import { Toolbox } from './features/toolbox/toolbox';

export const routes: Routes = [
  { path: '', component: Home, title: 'NEXUS – בית' },
  { path: 'academy', component: Academy, title: 'NEXUS – Academy' },
  { path: 'netlab', component: NetLab, title: 'NEXUS – NetLab' },
  { path: 'toolbox', component: Toolbox, title: 'NEXUS – Toolbox' },
  { path: '**', redirectTo: '' },
];
