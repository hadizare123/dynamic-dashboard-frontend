export const personnelRoutes = [
  { path: '/systems/personnel', redirect: { name: 'portal-personnel' } },
  {
    path: '/personnel',
    component: () => import('./components/PersonnelMenu.vue'),
    meta: { standalone: true, portal: true, systemCode: 'portal' },
    children: [
      { path: '', name: 'portal-personnel', component: () => import('./views/PersonnelHome.vue') },
      { path: 'information', name: 'personnel-information', component: () => import('./views/PersonnelInformation.vue') },
      { path: 'last-command', name: 'personnel-last-command', component: () => import('./views/PersonnelLastCommand.vue') },
      { path: 'appointments/:personnelId', name: 'personnel-appointments', component: () => import('./views/PersonnelAppointmentsPage.vue') },
    ],
  },
]
