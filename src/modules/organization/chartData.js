const normalize = text => String(text ?? '').normalize('NFKC').toLowerCase()
  .replace(/[۰-۹٠-٩]/g, digit => String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10))
  .replace(/ي|ى/g, 'ی').replace(/ك/g, 'ک').replace(/[\u0640\u064B-\u065F\u0670]/g, '')
  .replace(/\p{Cf}|\s/gu, '')

export function buildChart(rows) {
  const nodes = new Map(rows.map(row => [row.oc_v_ad_org_id, {
    id: String(row.oc_v_ad_org_id), kind: row.isposition ? 'post' : 'unit',
    title: row.name, code: row.ucode, unitName: row.isposition ? '' : row.name, children: [], parentId: row.parent_id,
  }]))
  let root = null
  for (const node of nodes.values()) {
    if (node.parentId == null) root = node
    else nodes.get(node.parentId)?.children.push(node)
  }
  for (const node of nodes.values()) node.hasChildren = node.children.length > 0
  return root
}

export function searchChart(root, query, limit = 8, appointments = {}) {
  const key = normalize(query)
  if (!root || !key) return { count: 0, matches: [] }
  const found = []
  function visit(node, trail, titles) {
    const nextTrail = [...trail, node.id]
    if (normalize(node.title).includes(key) || (node.code != null && normalize(node.code).includes(key))) found.push({
      kind: node.kind, name: node.title, title: node.title, code: node.code, unitName: node.unitName,
      path: node.id, trail: nextTrail, branchName: titles.join(' / '),
    })
    for (const appointment of appointments[node.id] ?? []) {
      const name = appointment.name ?? [appointment.person_name, appointment.person_family].filter(Boolean).join(' ')
      const personnelIdentifier = appointment.personnelIdentifier ?? appointment.personnel_identifier
      if (normalize(name).includes(key) || normalize(personnelIdentifier).includes(key)) found.push({
        kind: 'person', name, title: node.title, code: personnelIdentifier, unitName: node.unitName,
        path: node.id, trail: nextTrail, branchName: titles.join(' / '),
        appointmentId: appointment.appointmentId, staffId: appointment.id,
      })
    }
    node.children.forEach(child => visit(child, nextTrail, [...titles, node.title]))
  }
  visit(root, [], [])
  return { count: found.length, matches: found.slice(0, limit) }
}
