import { canHaveCondition, canvasSql, projectionKey, validHavingValue } from './canvasSql'

const fail = message => { throw new Error(message) }
const unsupported = () => fail('این بخش از SQL روی بوم قابل نمایش نیست. متن و بوم دست‌نخورده ماندند.')
const fieldKey = ({ key, name }) => JSON.stringify([key, name])
const operators = new Set(['=', '<>', '!=', '<', '<=', '>', '>='])
const tokenPattern = /\s+|"(?:[^"]|"")*"|'(?:[^']|'')*'|[A-Za-z_][A-Za-z_0-9]*|-?\d+(?:\.\d+)?|<=|>=|<>|!=|[,.*();=<>]/gy

function tokenize(sql) {
  const tokens = []
  tokenPattern.lastIndex = 0
  while (tokenPattern.lastIndex < sql.length) {
    const match = tokenPattern.exec(sql)
    if (!match) unsupported()
    const raw = match[0]
    if (!/^\s/.test(raw)) tokens.push({ raw, word: raw.toUpperCase(), at: match.index })
  }
  return tokens
}

function parse(sql, cards) {
  const tokens = tokenize(sql)
  let i = 0
  const used = new Set(), aliases = new Map(), nodes = [], links = [], whereKeys = new Set()
  const peek = () => tokens[i]?.word
  const eat = word => peek() === word && Boolean(++i)
  const need = word => { if (!eat(word)) unsupported() }
  const take = () => tokens[i++]?.raw ?? unsupported()
  const quoted = () => {
    const raw = take()
    if (!raw.startsWith('"')) fail('برای همگام‌سازی، نام جدول، اسکیما و ستون را مثل SQL تولیدشدهٔ بوم داخل کوتیشن دوتایی نگه دارید.')
    return raw.slice(1, -1).replaceAll('""', '"')
  }
  const alias = () => {
    const value = take()
    if (!/^t[1-9][0-9]*$/.test(value)) fail('برای همگام‌سازی، نام مستعار کارت را مثل t1 نگه دارید.')
    return value
  }
  const table = () => {
    const schema = quoted()
    need('.')
    const relation = quoted()
    eat('AS')
    const id = alias()
    const node = cards.find(card => card.alias === id && (card.sqlSchema ?? card.schema) === schema && (card.sqlName ?? card.name) === relation)
    if (!node || used.has(node.key)) fail('جدول و نام مستعار باید روی بوم موجود باشند. جدول جدید را ابتدا از فهرست بوم اضافه کنید.')
    if (node.loading || !node.ready || node.error) fail('ابتدا صبر کنید ستون‌های کارت‌ها بارگذاری شوند.')
    used.add(node.key)
    aliases.set(id, node)
    nodes.push(node)
    return node
  }
  const column = () => {
    const id = alias()
    need('.')
    const name = quoted()
    return () => {
      const node = aliases.get(id)
      const col = node?.columns.find(item => (item.sql_name ?? item.name) === name)
      if (!col) fail(`ستون ${id}.${name} در کارت‌های این کوئری پیدا نشد.`)
      return { key: node.key, name: col.name, kind: col.kind }
    }
  }
  const expr = () => {
    if (!['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'].includes(peek())) return column()
    let aggregate = take().toUpperCase()
    need('(')
    if (aggregate === 'COUNT' && eat('DISTINCT')) aggregate = 'COUNT_DISTINCT'
    const ref = column()
    need(')')
    return () => {
      const base = ref()
      if (base.kind === 'other' || (['SUM', 'AVG'].includes(aggregate) && base.kind !== 'number')) unsupported()
      return { ...base, aggregate }
    }
  }
  const list = (parseItem, delimiter = ',') => {
    const items = [parseItem()]
    while (eat(delimiter)) items.push(parseItem())
    return items
  }
  need('SELECT')
  const distinct = eat('DISTINCT')
  const output = eat('*') ? [] : list(expr)
  need('FROM')
  table()
  while (['JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS'].includes(peek())) {
    const type = peek() === 'JOIN' ? 'INNER' : take().toUpperCase()
    if (['LEFT', 'RIGHT', 'FULL'].includes(type)) eat('OUTER')
    need('JOIN')
    const joined = table()
    if (type === 'CROSS') continue
    need('ON')
    links.push(...list(() => {
      const a = column()()
      need('=')
      const b = column()()
      if ((a.key === joined.key) === (b.key === joined.key) || a.kind !== b.kind || a.kind === 'other') unsupported()
      const keep = end => end.key === joined.key ? ['RIGHT', 'FULL'].includes(type) : ['LEFT', 'FULL'].includes(type)
      return { a, b, keepA: keep(a), keepB: keep(b) }
    }, 'AND'))
  }
  let where = null
  if (eat('WHERE')) {
    const start = tokens[i]?.at ?? unsupported()
    const operand = () => {
      if (/^-?\d+(?:\.\d+)?$/.test(peek() ?? '') || tokens[i]?.raw.startsWith("'")) return take()
      whereKeys.add(column()().key)
    }
    do {
      const left = operand()
      if (eat('IS')) {
        if (left !== undefined) unsupported()
        eat('NOT')
        need('NULL')
      } else {
        if (!operators.has(take())) unsupported()
        operand()
      }
    } while (eat('AND'))
    where = { text: sql.slice(start, tokens[i]?.at).trim(), keys: [...whereKeys] }
  }
  const groups = eat('GROUP') ? (need('BY'), list(() => column()())) : []
  const having = eat('HAVING') ? list(() => {
    const item = expr()()
    const op = take()
    const value = take()
    if (!canHaveCondition(item.aggregate, item.kind) || !operators.has(op) || !validHavingValue(value)) unsupported()
    return { ...item, op: op === '!=' ? '<>' : op, value }
  }, 'AND') : []
  const order = eat('ORDER') ? (need('BY'), list(() => {
    const item = expr()()
    if (item.kind === 'other') unsupported()
    return { ...item, direction: eat('DESC') ? 'DESC' : (eat('ASC'), 'ASC') }
  })) : []
  eat(';')
  if (i !== tokens.length || groups.some(col => col.kind === 'other') || new Set(groups.map(fieldKey)).size !== groups.length) unsupported()
  return { nodes, links, output: output.map(resolve => resolve()), groups, having, order, where, distinct }
}

export function syncSqlToCanvas(sql, cards) {
  if (sql.length > 65_536) unsupported()
  const model = parse(sql, cards)
  const fieldMap = new Map()
  const havings = new Map(model.having.map(item => [projectionKey(item), item]))
  for (const { key, name, kind, aggregate } of model.output) {
    const identity = fieldKey({ key, name })
    if (!fieldMap.has(identity)) fieldMap.set(identity, { key, name, kind, functions: [] })
    const field = fieldMap.get(identity)
    const condition = havings.get(projectionKey({ key, name, aggregate }))
    if (aggregate) field.functions.push({ aggregate, having: condition ? { op: condition.op, value: condition.value } : null })
  }
  const fields = [...fieldMap.values()]
  const projections = fields.flatMap(({ key, name, functions }) => functions.length ? functions.map(fn => ({ key, name, ...fn })) : [{ key, name }])
  const regenerated = canvasSql(model.nodes, model.links, projections, model.groups, model.distinct, model.order, model.where?.text)
  if (!regenerated.startsWith('SELECT ')) fail(regenerated.replace(/^-- /, ''))
  // Refuse any import the canvas cannot regenerate (including projection order and JOIN shape).
  if (JSON.stringify(model) !== JSON.stringify(parse(regenerated, cards))) fail('ساختار SQL در بوم دقیقاً قابل بازسازی نیست؛ مثلاً ترتیب ستون‌ها و توابع باید با چیدمان بوم سازگار باشد.')
  return { ...model, fields }
}
