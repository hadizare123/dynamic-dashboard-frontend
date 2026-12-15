import { documentRoutes } from '../modules/documents/routes'
import { createRouter, createWebHistory } from 'vue-router'
import MainView from '../views/MainView.vue'
import { apiFetch, sessionUser } from '../api/authApi'

const routes = [
  { path: '/systems', component: () => import('../views/SystemsView.vue'), meta: { standalone: true, portal: true }, children: [
    { path: '', name: 'systems' },
    { path: 'settings/users', name: 'portal-users', component: () => import('../views/UserSettingsView.vue'), meta: { requiresAdmin: true, portalSettings: true } },
    { path: 'settings/roles', name: 'portal-roles', component: () => import('../views/RoleSettingsView.vue'), meta: { requiresAdmin: true, portalSettings: true } },
    { path: 'settings/user-roles', name: 'portal-user-roles', component: () => import('../views/UserRoleSettingsView.vue'), meta: { requiresAdmin: true, portalSettings: true } },
  ] },
  ...documentRoutes,
  { path: '/admin/users', redirect: { name: 'portal-users' } },
  { path: '/login', name: 'login', component: () => import('../views/LoginView.vue') },
  { path: '/admin/dashboard-design', component: () => import('../views/DashboardDesign.vue'), meta: { requiresAuth: true } },
  {
    path: '/',
    redirect: '/systems'
  },
  {
    path: '/main',
    name: 'main',
    component: MainView
  },
  {
    path: '/dashboard/settings',
    name: 'dashboard-settings',
    component: () => import('../views/DashboardSettingsView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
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
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/dashboard/:id',
    name: 'dashboard',
    component: () => import('../views/DashboardView.vue')
  },
  {
  path: '/admin/widget-settings',
  name: 'WidgetSettings',
  component: () => import('../views/WidgetSettingsView.vue'),
  meta: { requiresAuth: true }
},
{
  path: '/admin/dashboard-create',
  name: 'dashboard-create',
  component: () => import('../views/DashboardCreateView.vue')
}

]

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
      return to.meta.requiresAdmin && !user.isAdmin ? (to.meta.portal ? '/systems' : '/main') : true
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
