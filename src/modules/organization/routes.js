export const organizationRoutes = [
  { path: '/systems/organization-chart', redirect: { name: 'portal-organization-chart' } },
  {
    path: '/organization',
    component: () => import('./components/OrganizationMenu.vue'),
    meta: { standalone: true, portal: true, systemCode: 'portal' },
    children: [
      { path: '', name: 'organization-home', component: () => import('./views/OrganizationHome.vue') },
      { path: 'chart', name: 'portal-organization-chart', component: () => import('./views/OrganizationChart.vue') },
      { path: 'periods', name: 'organization-periods', component: () => import('./views/OrganizationPeriods.vue') },
    ],
  },
]
