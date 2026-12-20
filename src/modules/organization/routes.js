export const organizationRoutes = [
  { path: '/systems/organization-chart', redirect: { name: 'portal-organization-chart' } },
  {
    path: '/organization',
    component: () => import('./components/OrganizationMenu.vue'),
    meta: { standalone: true, systemCode: 'portal' },
    children: [
      { path: '', name: 'portal-organization-chart', component: () => import('./views/OrganizationChart.vue') },
    ],
  },
]
