export const documentRoutes = [
  { path: '/documents', component: () => import('./components/ArchiveMenu.vue'), meta: { standalone: true }, children: [
    { path: '', name: 'documents', component: () => import('./views/DocumentsView.vue') },
    { path: 'settings', name: 'archive-settings', component: () => import('./views/ArchiveSettings.vue'), meta: { requiresAdmin: true } }
  ] }
]
