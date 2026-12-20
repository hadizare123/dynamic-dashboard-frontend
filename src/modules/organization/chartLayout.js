// Coordinates are physical, not logical RTL offsets. A side is captured at click time.
export function layoutChart(root, opened) {
  const cards = [], lines = [], connections = new Map()
  function card(node, cx, y, side = 1) {
    const item = { node, x: cx - 123, y, side, open: opened.has(node.id) }
    cards.push(item)
    return item
  }
  function branch(node, left, y) {
    const head = card(node, left + 123, y)
    if (!head.open || !node.children?.length) return { cx: left + 123, end: left + 246 }
    const remaining = [], west = [], east = []
    for (const child of node.children) {
      const side = opened.get(child.id)
      if (!side) remaining.push(child)
      else (side < 0 ? west : east).push(child)
    }
    const top = y + 150, axes = []
    let end = left
    const start = () => end + (axes.length ? 68 : 0)
    function add(child) {
      const result = branch(child, start(), top)
      axes.push({ x: result.cx, targets: [{ id: child.id, tail: '' }] })
      end = result.end
    }
    west.reverse().forEach(add)
    if (remaining.length) {
      const single = remaining.length === 1
      const width = single ? 246 : 564, spine = start() + width / 2
      end = start() + width
      const targets = []
      axes.push({ x: spine, targets })
      if (!single) lines.push(`M${spine} ${top}V${top + 41 + 120 * Math.floor((remaining.length - 1) / 2)}`)
      remaining.forEach((child, i) => {
        const side = i % 2 ? -1 : 1
        const row = top + 120 * Math.floor(i / 2), cx = spine + (single ? 0 : side * 159)
        card(child, cx, row, side)
        targets.push({ id: child.id, tail: single ? '' : `V${row + 41}H${cx}` })
        if (!single) lines.push(`M${spine} ${row + 41}H${cx}`)
      })
    }
    east.forEach(add)
    const cx = (axes[0].x + axes[axes.length - 1].x) / 2, joint = y + 120
    head.x = cx - 123
    const stem = `M${cx} ${y+81}V${joint}`
    lines.push(stem)
    for (const { x: axis, targets } of axes) {
      const r = Math.sign(axis - cx) * 11
      const bend = r ? `H${axis-r}Q${axis} ${joint} ${axis} ${joint+11}V${top+1}` : `V${top+1}`
      lines.push(`M${cx} ${joint}${bend}`)
      for (const { id, tail } of targets) connections.set(id, `${stem}${bend}${tail}`)
    }
    return { cx, end }
  }
  const { end } = branch(root, 0, 0)
  return { cards, path: lines.join(' '), connections, width: end, height: cards.reduce((h,c) => Math.max(h,c.y+82), 0) }
}
