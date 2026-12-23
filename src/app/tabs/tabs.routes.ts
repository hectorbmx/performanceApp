import { Routes } from '@angular/router';
import { TabsPage } from './tabs.page';

export const routes: Routes = [
  {
    path: '',
    component: TabsPage,
    children: [
      {
        path: 'tab1',
        loadComponent: () =>
          import('../tab1/tab1.page').then((m) => m.Tab1Page),
      },
      {
        path: 'tab2',
        loadComponent: () =>
          import('../pages/timer/timer.page').then((m) => m.TimerPage),
      },
      {
        path: 'tab3',
        redirectTo: '/user-profile',
      },
      {
        path: 'library',
        loadComponent: () =>
          import('../pages/library/library.page').then((m) => m.LibraryPage),
      },
      {
        path: 'gym',
        loadComponent: () => import('../pages/gym/gym.page').then(m => m.GymPage),
      },
      {
        path: 'tips',
        loadComponent: () =>
          import('../pages/tips/tips.page').then((m) => m.TipsPage),
      },
      {
        path: 'coaches',
        loadComponent: () =>
          import('../pages/coach-directory/coach-directory.page').then((m) => m.CoachDirectoryPage),
      },
 
      {
        path: '',
        redirectTo: 'tab1',
        pathMatch: 'full',
      },
    ],
  },
];
