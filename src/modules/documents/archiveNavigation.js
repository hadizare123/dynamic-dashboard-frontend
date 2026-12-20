import { computed } from 'vue'
import { isAdministrator, sessionUser } from '../../api/authApi'
import { documentRoutes } from './routes'

export const archiveHome = { name: 'archive-home' }
export const archiveGroupLocation = path => ({ ...archiveHome, query: path.length ? { group: path.join('/') } : {} })

export function buildArchiveMenu(routes, canView) {
  const tree = []
  function visit(records, inheritedMeta = {}) {
    for (const record of records) {
      const meta = { ...inheritedMeta, ...record.meta }
      const menu = record.meta?.archiveMenu
      if (record.name && menu && canView(meta)) {
        let children = tree
        let groupPath = []
        for (const { id, label, icon } of menu.groups ?? []) {
          groupPath = [...groupPath, id]
          let group = children.find(item => item.kind === 'group' && item.id === id)
          if (!group) {
            group = { kind: 'group', id, key: `group:${id}`, label, icon, to: archiveGroupLocation(groupPath), children: [] }
            children.push(group)
          }
          children = group.children
        }
        children.push({ kind: 'form', key: record.name, label: menu.label, icon: menu.icon, to: { name: record.name } })
      }
      if (record.children) visit(record.children, meta)
    }
  }
  visit(routes)
  return tree
}

export function useArchiveMenu() {
  return computed(() => {
    const user = sessionUser.value
    if (!user) return []
    const admin = isAdministrator()
    return buildArchiveMenu(documentRoutes, meta => admin || (
      !meta.requiresAdmin &&
      (!meta.systemCode || user.allowedSystems?.includes(meta.systemCode)) &&
      (!meta.archivePermission || !!user.archiveAccess?.[meta.archivePermission])
    ))
  })
}
