export const documentRoutes = [
  { path: '/documents', component: () => import('./components/ArchiveMenu.vue'), meta: { standalone: true, systemCode: 'archive' }, children: [
    { path: '', name: 'documents', component: () => import('./views/DocumentsView.vue') },
    { path: 'settings', name: 'archive-settings', component: () => import('./views/ArchiveSettings.vue'), meta: { requiresAdmin: true } },
    { path: 'settings/categories', name: 'archive-categories', component: () => import('./views/ArchiveCategories.vue'), meta: { requiresAdmin: true } },
    { path: 'convert-pdf', name: 'archive-convert-pdf', component: () => import('./views/ArchivePdfConversion.vue'), meta: { requiresAdmin: true } },
    { path: 'pdf-pending', name: 'archive-pdf-pending', component: () => import('./views/ArchivePdfPending.vue'), meta: { requiresAdmin: true } }
  ] }
]