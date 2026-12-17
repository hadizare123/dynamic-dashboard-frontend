export const documentRoutes = [
  { path: '/documents', component: () => import('./components/ArchiveMenu.vue'), meta: { standalone: true, systemCode: 'archive' }, children: [
    { path: '', redirect: { name: 'archive-home' } },
    { path: 'home', name: 'archive-home', component: () => import('./views/ArchiveHome.vue') },
    { path: 'personnel', name: 'documents', component: () => import('./views/DocumentsView.vue'), meta: { archivePermission: 'documents' } },
    { path: 'settings', name: 'archive-settings', component: () => import('./views/ArchiveSettings.vue'), meta: { archivePermission: 'settings' } },
    { path: 'settings/categories', name: 'archive-categories', component: () => import('./views/ArchiveCategories.vue'), meta: { archivePermission: 'categories' } },
    { path: 'convert-pdf', name: 'archive-convert-pdf', component: () => import('./views/ArchivePdfConversion.vue'), meta: { archivePermission: 'convert_pdf' } },
    { path: 'pdf-pending', name: 'archive-pdf-pending', component: () => import('./views/ArchivePdfPending.vue'), meta: { archivePermission: 'pdf_pending' } }
  ] }
]
