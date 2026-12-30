import { documentRoutes } from '../modules/documents/routes'
import { organizationRoutes } from '../modules/organization/routes'
import { personnelRoutes } from '../modules/personnel/routes'
import { createRouter, createWebHistory } from 'vue-router'
import MainView from '../views/MainView.vue'
import { apiFetch, canOpen, isAdministrator, sessionUser } from '../api/authApi'

const resourceByRoute = {
  systems: 'portal',
  'portal-personnel': 'portal.personnel',
  'personnel-information': 'portal.personnel.information',
  'personnel-appointments': 'portal.personnel.last_command.appointments',
  'base-information': 'portal.base_information',
  'portal-organization-chart': 'portal.organization_chart',
  'organization-home': 'portal.organization_chart',
  'organization-periods': 'portal.organization_chart.periods',
  'portal-evaluation': 'portal.evaluation',
  'portal-users': 'portal.settings.users',
  'portal-roles': 'portal.settings.roles',
  'portal-permissions': 'portal.settings.permissions',
  'portal-record-groups': 'portal.settings.record_groups',
  main: 'dashboard.view',
  dashboard: 'dashboard.view',
  'dashboard-create': 'dashboard.create',
  'dashboard-design': 'dashboard.design',
  'dashboard-settings': 'dashboard.settings',
  'data-sources': 'dashboard.data_sources',
  'dashboard-query-canvas': 'dashboard.canvas',
  WidgetSettings: 'dashboard.widgets',
}

const routes = [
  { path: '/access', name: 'access-landing', component: () => import('../views/AccessLanding.vue'), meta: { standalone: true } },
  { path: '/systems', component: () => import('../views/SystemsView.vue'), meta: { standalone: true, portal: true, systemCode: 'portal' }, children: [
    { path: '', name: 'systems' },
    { path: 'base-information', name: 'base-information', component: () => import('../views/BaseInformation.vue'), meta: { portalBaseInformation: true } },
    { path: 'evaluation', name: 'portal-evaluation', component: () => import('../views/SystemPreviewView.vue'), props: { kind: 'evaluation' }, meta: { portalPreview: true } },
    { path: 'settings/users', name: 'portal-users', component: () => import('../views/UserSettingsView.vue'), meta: { requiresAdmin: true, portalSettings: true } },
    { path: 'settings/roles', name: 'portal-roles', component: () => import('../views/RoleSettingsView.vue'), meta: { requiresAdmin: true, portalSettings: true } },
    { path: 'settings/permissions', name: 'portal-permissions', component: () => import('../views/RolePermissionsView.vue'), meta: { requiresAdmin: true, portalSettings: true } },
    { path: 'settings/record-groups', name: 'portal-record-groups', component: () => import('../views/RecordGroupsView.vue'), meta: { requiresAdmin: true, portalSettings: true } },
    { path: 'settings/user-roles', redirect: { name: 'portal-users' } },
  ] },
  ...documentRoutes,
  ...organizationRoutes,
  ...personnelRoutes,
  { path: '/admin/users', redirect: { name: 'portal-users' } },
  { path: '/login', name: 'login', component: () => import('../views/LoginView.vue') },
  { path: '/admin/dashboard-design', name: 'dashboard-design', component: () => import('../views/DashboardDesign.vue'), meta: { requiresAdmin: true, systemCode: 'dashboard' } },
  {
    path: '/',
    redirect: '/systems'
  },
  {
    path: '/main',
    name: 'main',
    component: MainView,
    meta: { systemCode: 'dashboard' }
  },
  {
    path: '/dashboard/settings',
    name: 'dashboard-settings',
    component: () => import('../views/DashboardSettingsView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true, systemCode: 'dashboard' },
    children: [
      {
        path: '/dashboard/query-canvas/:sourceId(\\d+)',
        name: 'dashboard-query-canvas',
        component: () => import('../views/DashboardQueryCanvasView.vue'),
        meta: { standalone: true }
      }
    ]
  },
  {
    path: '/admin/data-sources',
    name: 'data-sources',
    component: () => import('../views/DataSourceSettingsView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true, systemCode: 'dashboard' }
  },
  {
    path: '/dashboard/:id',
    name: 'dashboard',
    component: () => import('../views/DashboardView.vue'),
    meta: { systemCode: 'dashboard' }
  },
  {
  path: '/admin/widget-settings',
  name: 'WidgetSettings',
  component: () => import('../views/WidgetSettingsView.vue'),
  meta: { requiresAdmin: true, systemCode: 'dashboard' }
},
{
  path: '/admin/dashboard-create',
  name: 'dashboard-create',
  component: () => import('../views/DashboardCreateView.vue'),
  meta: { requiresAdmin: true, systemCode: 'dashboard' }
}

]

if (import.meta.env.DEV) {
  routes.push({
    path: '/dev/ui',
    name: 'ui-showcase',
    component: () => import('../dev/UiShowcase.vue'),
    meta: { standalone: true, semanticTheme: true },
  })
}

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach(async to => {
  if (to.name === 'login') return true
  try {
    const response = await apiFetch('/api/auth/me')
    if (response.ok) {
      const user = await response.json()
      sessionUser.value = user
      if (isAdministrator()) return true
      const code = resourceByRoute[to.name]
      const denied = (to.meta.systemCode && !user.allowedSystems?.includes(to.meta.systemCode)) ||
        (code && !canOpen(code)) || to.meta.requiresAdmin
      if (denied) {
        const portal = to.name !== 'systems' && user.allowedSystems?.includes('portal')
        return { name: portal ? 'systems' : 'access-landing', query: { denied: '1' } }
      }
      if (to.meta.archivePermission && !user.archiveAccess?.[to.meta.archivePermission]) {
        return { name: 'archive-home' }
      }
      return true
    }
  } catch {}
  sessionUser.value = null
  return { name: 'login', query: { next: to.fullPath } }
})

window.addEventListener('dashboard-session-expired', () => {
  if (router.currentRoute.value.name !== 'login') {
    router.replace({ name: 'login', query: { next: router.currentRoute.value.fullPath } })
  }
})

export default router
