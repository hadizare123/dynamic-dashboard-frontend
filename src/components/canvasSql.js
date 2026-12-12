const quote = name => '"' + name.replaceAll('"', '""') + '"'
const table = node => [quote(node.sqlSchema ?? node.schema), quote(node.sqlName ?? node.name)].join('.') + ' ' + node.alias
const identity = ({ key, name }) => JSON.stringify([key, name])
export const validHavingValue = value => /^-?[0-9]{1,18}(?:\.[0-9]{1,10})?$/.test(value) && !/[\r\n]/.test(value)
export const canHaveCondition = (aggregate, kind) => aggregate === 'COUNT' || (Boolean(aggregate) && kind === 'number')

export function canvasSql(nodes, links, fields = [], groups = []) {
  if (!nodes.length) return ''
  if (nodes.some(node => node.loading || node.error)) return '-- ابتدا باید ستون‌های همهٔ کارت‌ها خوانده شوند.'
  if (nodes.length > 32 || links.length > 256 || fields.length > 256 || groups.length > 256) return '-- تعداد کارت‌ها، اتصال‌ها یا ستون‌های انتخابی از ظرفیت بوم بیشتر است.'
  const index = new Map(nodes.map(node => [node.key, node]))
  const column = end => {
    const node = index.get(end.key)
    return node.alias + '.' + quote(node.columns?.find(col => col.name === end.name)?.sql_name ?? end.name)
  }
  const groupIds = new Set(groups.map(identity))
  const grouped = groups.length || fields.some(field => field.aggregate)
  if (grouped && !fields.length) return '-- برای GROUP BY حداقل یک ستون خروجی انتخاب کنید.'
  if (grouped && fields.some(field => !field.aggregate && !groupIds.has(identity(field)))) {
    return '-- در کوئری گروهی، هر ستون خروجی باید گروه‌بندی شود یا تابع تجمعی داشته باشد.'
  }
  if (fields.some(field => field.having && !validHavingValue(field.having.value.trim()))) return '-- مقدار HAVING باید یک عدد معتبر باشد؛ مثلاً 100 یا 12.5.'
  const expr = field => field.aggregate ? `${field.aggregate}(${column(field)})` : column(field)
  const included = new Set([nodes[0].key])
  const lines = ['SELECT ' + (fields.length ? fields.map(expr).join(', ') : '*'), 'FROM ' + table(nodes[0])]
  while (included.size < nodes.length) {
    const crossing = links.filter(link => included.has(link.a.key) !== included.has(link.b.key))
    const first = crossing[0]
    const key = first ? (included.has(first.a.key) ? first.b.key : first.a.key) : nodes.find(node => !included.has(node.key)).key
    const node = nodes.find(item => item.key === key)
    const conditions = crossing.filter(link => link.a.key === key || link.b.key === key)
    if (!first) lines.push('CROSS JOIN ' + table(node))
    else {
      const types = conditions.map(link => {
        const [left, right] = included.has(link.a.key) ? [link.keepA, link.keepB] : [link.keepB, link.keepA]
        return left ? (right ? 'FULL OUTER' : 'LEFT OUTER') : (right ? 'RIGHT OUTER' : 'INNER')
      })
      if (new Set(types).size > 1) return '-- نوع اتصال شرط‌های هم‌زمان این جدول سازگار نیست؛ نوع اتصال‌ها را یکسان کنید.'
      lines.push(types[0] + ' JOIN ' + table(node), '  ON ' + conditions.map(link => column(link.a) + ' = ' + column(link.b)).join('\n AND '))
    }
    included.add(key)
  }
  if (groups.length) lines.push('GROUP BY ' + groups.map(column).join(', '))
  const having = fields.filter(field => field.having).map(field => `${expr(field)} ${field.having.op} ${field.having.value.trim()}`)
  if (having.length) lines.push('HAVING ' + having.join('\n   AND '))
  const order = fields.filter(field => field.sort).map(field => `${expr(field)} ${field.sort}`)
  if (order.length) lines.push('ORDER BY ' + order.join(', '))
  return lines.join('\n')
}
