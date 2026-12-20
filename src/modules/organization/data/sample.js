// Fictional demo data. Generate only the levels that the chart visits.
const leaders = [
  ['امیر رضایی','مدیرعامل',0], ['لیلا نادری','مدیر دفتر مدیرعامل',1],
  ['رضا مرادی','مدیر حقوقی',3], ['مهدی افشار','معاون فناوری اطلاعات',0],
  ['نازنین احمدی','معاون منابع انسانی',2], ['سارا بهرامی','مدیر برنامه‌ریزی',1],
  ['علی اکبری','معاون مالی',0], ['آرمان راد','مدیر عملیات',3],
  ['مریم حسینی','مدیر روابط عمومی',2], ['نوید کریمی','مدیر بازرگانی',0],
  ['الهام شریفی','مدیر تضمین کیفیت',1],
]
const topUnits = [
  'دفتر مدیرعامل', 'مدیریت حقوقی', 'معاونت فناوری اطلاعات', 'معاونت منابع انسانی',
  'مدیریت برنامه‌ریزی', 'معاونت مالی', 'مدیریت عملیات', 'مدیریت روابط عمومی',
  'مدیریت بازرگانی', 'مدیریت تضمین کیفیت',
]
const units = ['توسعه','برنامه‌ریزی','پشتیبانی','کنترل کیفیت','امور اجرایی','تحلیل داده','هماهنگی','ارزیابی','آموزش','خدمات']
const families = ['فراهانی','صالحی','پورمحمدی','نوری','بهنامی','امینی','آذری','رستگار','احمدی','کرمی','رضایی','عابدی','موسوی','کاویانی','یوسفی','مرادی','شمس','حیدری','زمانی','سلطانی','طالبی','امیری','شریفی']
const givenNames = ['آیدا','باران','پریسا','ترانه','حدیث','دریا','رها','فرناز','گلناز','مانا','نگار','هستی','بهرام','پارسا','سامان','کیان','نوژن']
const demoBranches = [0, 1, 2]
const demoLeaves = [0, 1, 9]
export const appointments = {}
const nodeId = path => path ? `unit-${path}` : 'ceo'
// A small, intentionally mixed branch: post → unit → unit → post → post.
const mixedNodes = {
  '2': { kind: 'unit', title: 'واحد فناوری دیجیتال', children: ['20', '21'] },
  '20': { kind: 'unit', title: 'اداره زیرساخت دیجیتال', children: ['200'] },
  '21': { kind: 'post', title: 'مسئول هماهنگی فناوری', children: [] },
  '200': { kind: 'post', title: 'سرپرست عملیات زیرساخت', children: ['2000'] },
  '2000': { kind: 'post', title: 'کارشناس شبکه سازمانی', children: [] },
}
function childPaths(path) {
  const indexes = path.length === 0 ? units.map((_, i) => i)
    : path.length === 3 ? demoLeaves : path.length < 3 ? demoBranches : []
  return mixedNodes[path]?.children ?? indexes.map(i => path + i)
}
function demoName(path) {
  const [division, department, group, leaf] = [...path].map(Number)
  const ordinal = path.length === 2 ? division * 3 + department
    : path.length === 3 ? 30 + division * 9 + department * 3 + group
    : 120 + division * 27 + department * 9 + group * 3 + demoLeaves.indexOf(leaf)
  return `${givenNames[Math.floor(ordinal / families.length)]} ${families[ordinal % families.length]}`
}
function demoTitle(path, role) {
  if (path.length < 2) return role
  const [division, ...topics] = [...path].map(Number)
  const topic = units[topics.at(-1)]
  const base = `${['','','مدیر','سرپرست','کارشناس'][path.length]} ${topic}`
  if (path === '000' || path === '0009') return base
  return `${base} (${[...topics.slice(0, -1).reverse().map(i => units[i]), topUnits[division]].join('، ')})`
}
function nearestUnit(path) {
  for (let length = path.length; length > 0; length--) {
    const node = mixedNodes[path.slice(0, length)]
    if (node?.kind === 'unit') return node.title
  }
}
function describe(path) {
  const level = path.length, index = Number(path.slice(-1)), code = Number('1' + path)
  const id = nodeId(path), sample = mixedNodes[path]
  if (sample?.kind === 'unit') return { id, kind: 'unit', title: sample.title, unitName: sample.title }
  const [leader, role, palette] = leaders[level === 0 ? 0 : level === 1 ? index + 1 : 1 + (code * 7 + Math.floor(code / 10)) % 10]
  const name = level < 2 ? leader : demoName(path)
  const title = sample?.title ?? demoTitle(path, role)
  const unitName = nearestUnit(path) ?? (level === 0 ? 'حوزه مدیریت عامل' : level === 1 ? topUnits[index]
    : level === 2 ? `اداره ${units[index]}` : `گروه ${units[Number(path[2])]}`)
  return { id, kind: 'post', name, title, unitName, palette, staffId: String((level < 2 ? 1100 : 10000) + code), extension: String(3100 + code) }
}
const additionalAppointments = {
  '0': [
    ['2101', 'مهسا کاظمی', 2, 'هم‌زمان', '2025-09-23', null],
    ['2102', 'حامد فروتن', 3, 'سرپرست', '2023-03-21', '2025-03-20'],
    ['2103', 'شیرین توکلی', 1, 'اصلی', '2021-03-21', '2023-03-20'],
  ],
  '1': [
    ['2111', 'پیمان نصیری', 0, 'اصلی', '2022-03-21', '2025-03-20'],
  ],
}
function describeAppointments(path, { name, title, palette, staffId, extension }) {
  return [
    { id: staffId, appointmentId: `${nodeId(path)}-primary`, name, title, palette, extension,
      kind: 'اصلی', startedOn: '2025-03-21', endedOn: null },
    ...(additionalAppointments[path] ?? []).map(([id, name, palette, kind, startedOn, endedOn]) => ({
      id, appointmentId: `${nodeId(path)}-${id}-${startedOn}`, name, title, palette, kind, startedOn, endedOn,
      extension: String(4000 + Number(id)),
    })),
  ]
}
function makeNode(path) {
  const info = describe(path), { id, kind, title, unitName } = info
  if (kind === 'post') {
    appointments[id] = describeAppointments(path, info).map(appointment => ({
      ...appointment, photo: null, email: `staff${appointment.id}@example.com`,
    }))
  }
  const paths = childPaths(path)
  let children
  return { id, kind, title, unitName, hasChildren: paths.length > 0, get children() {
    return children ??= paths.map(makeNode)
  } }
}
export const organization = makeNode('')

const normalizeSearch = text => text.normalize('NFKC').toLowerCase()
  .replace(/ي|ى/g, 'ی').replace(/ك/g, 'ک').replace(/[\u0640\u064B-\u065F\u0670]/g, '')
  .replace(/\p{Cf}|\s/gu, '')
let searchIndex
function* records(path = '') {
  const info = describe(path), { kind, unitName } = info
  const titleKey = normalizeSearch(info.title), unitKey = normalizeSearch(unitName)
  if (kind === 'unit') {
    yield { kind, name: unitName, title: info.title, unitName, path, keys: [unitKey, titleKey, unitKey] }
  } else {
    for (const { id: staffId, appointmentId, name, title, startedOn, endedOn } of describeAppointments(path, info)) {
      yield { kind, name, title, unitName, staffId, appointmentId, startedOn, endedOn, path,
        keys: [normalizeSearch(name), titleKey, unitKey] }
    }
  }
  for (const child of childPaths(path)) yield* records(child)
}
export function searchPeople(query, limit = 8) {
  const key = normalizeSearch(query)
  if (!key) return { count: 0, matches: [] }
  const terms = query.trim().split(/\s+/u).map(normalizeSearch).filter(Boolean)
  // Index small text records without instantiating the tree or opening branches.
  searchIndex ??= Array.from(records())
  const ranked = Array.from({ length: 7 }, () => [])
  const counts = Array(ranked.length).fill(0)
  for (const person of searchIndex) {
    const { keys } = person
    const [nameKey, titleKey, unitKey] = keys
    const rank = nameKey === key ? 0 : titleKey === key || unitKey === key ? 1
      : nameKey.startsWith(key) ? 2 : titleKey.startsWith(key) || unitKey.startsWith(key) ? 3
      : nameKey.includes(key) ? 4 : titleKey.includes(key) || unitKey.includes(key) ? 5
      : terms.length > 1 && terms.every(term => keys.some(field => field.includes(term))) ? 6 : -1
    if (rank < 0) continue
    counts[rank]++
    if (ranked[rank].length < limit) ranked[rank].push(person)
  }
  // An exact name, post title, or unit name excludes broader matches.
  const hasExact = counts[0] + counts[1] > 0
  const groups = hasExact ? ranked.slice(0, 2) : ranked
  const count = (hasExact ? counts.slice(0, 2) : counts).reduce((sum, n) => sum + n, 0)
  const matches = groups.flat().slice(0, limit).map(({ keys: _keys, ...person }) => ({
    ...person,
    trail: Array.from({ length: person.path.length + 1 }, (_, i) => nodeId(person.path.slice(0, i))),
    branchName: Array.from({ length: person.path.length }, (_, i) => describe(person.path.slice(0, i)).title).join(' / '),
  }))
  return { count, matches }
}
