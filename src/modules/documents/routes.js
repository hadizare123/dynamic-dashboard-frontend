const settingsGroup = { id: 'settings', label: 'تنظیمات بایگانی', icon: '⚙' }

export const documentRoutes = [
  { path: '/documents', component: () => import('./components/ArchiveMenu.vue'), meta: { standalone: true, systemCode: 'archive' }, children: [
    { path: '', redirect: { name: 'archive-home' } },
    { path: 'home', name: 'archive-home', component: () => import('./views/ArchiveHome.vue'), meta: { semanticTheme: true } },
    // archiveMenu adds a route to both the sidebar and the home cards.
    // groups lists optional parent groups from outermost to innermost.
    { path: 'personnel', name: 'documents', component: () => import('./views/DocumentsView.vue'), meta: { semanticTheme: true, archivePermission: 'documents', archiveMenu: { label: 'پرونده‌های پرسنل', icon: '▤' } } },
    { path: 'settings', name: 'archive-settings', component: () => import('./views/ArchiveSettings.vue'), meta: { semanticTheme: true, archivePermission: 'settings', archiveMenu: { label: 'تنظیمات بایگانی', icon: '⚙'} } },
    { path: 'settings/categories', name: 'archive-categories', component: () => import('./views/ArchiveCategories.vue'), meta: { semanticTheme: true, archivePermission: 'categories', archiveMenu: { label: 'تعریف دسته‌بندی', icon: '▱'} } },
    { path: 'convert-pdf', name: 'archive-convert-pdf', component: () => import('./views/ArchivePdfConversion.vue'), meta: { semanticTheme: true, archivePermission: 'convert_pdf', archiveMenu: { label: 'تبدیل به PDF', icon: '⇄' } } },
    { path: 'pdf-pending', name: 'archive-pdf-pending', component: () => import('./views/ArchivePdfPending.vue'), meta: { semanticTheme: true, archivePermission: 'pdf_pending', archiveMenu: { label: 'در انتظار تأیید', icon: '◷' } } }
  ] }
]
