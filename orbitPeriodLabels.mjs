const VISITED = 0xffffffff
const REFERENCE_FONT_SIZE = 100

function collectRegions(periods, width, measure, { minSize, padding }) {
  const regionIds = new Uint32Array(periods.length)
  const queue = new Uint32Array(periods.length)
  const regions = [null]

  for (let start = 0; start < periods.length; start++) {
    const period = periods[start]
    if (!period || regionIds[start]) continue
    let length = 0
    let sumX = 0
    let sumY = 0

    // 4 近傍で連結した領域を集め、画素の重心を求める。
    function visit(index) {
      if (periods[index] === period && !regionIds[index]) {
        regionIds[index] = VISITED
        queue[length++] = index
      }
    }

    visit(start)
    for (let j = 0; j < length; j++) {
      const i = queue[j]
      const x = i % width
      sumX += x
      sumY += Math.floor(i / width)
      if (x > 0) visit(i - 1)
      if (x < width - 1) visit(i + 1)
      visit(i - width)
      visit(i + width)
    }

    const ink = measure(period)
    const minWidth = ink.width * minSize + 2 * padding
    const minHeight = ink.height * minSize + 2 * padding
    if (length < Math.ceil(minWidth) * Math.ceil(minHeight)) continue

    const id = regions.length
    regions.push({
      period,
      ink,
      centerX: sumX / length + 0.5,
      centerY: sumY / length + 0.5,
      label: null,
      distance: Infinity,
    })
    for (let j = 0; j < length; j++) regionIds[queue[j]] = id
  }
  return { regions, regionIds }
}

function fitLabel(region, left, top, right, bottom, { minSize, maxSize, padding }) {
  const { ink, centerX, centerY, label: current } = region
  const size = Math.floor(Math.min(
    maxSize,
    (right - left - 2 * padding) / ink.width,
    (bottom - top - 2 * padding) / ink.height,
  ))
  if (size < minSize || (current && size < current.size)) return

  // はじめに文字サイズを優先し、同じサイズなら領域の重心に近い位置を選ぶ。
  const halfWidth = (ink.width * size) / 2 + padding
  const halfHeight = (ink.height * size) / 2 + padding
  const x = Math.max(left + halfWidth, Math.min(right - halfWidth, centerX))
  const y = Math.max(top + halfHeight, Math.min(bottom - halfHeight, centerY))
  const distance = (x - centerX) ** 2 + (y - centerY) ** 2
  if (current?.size === size && distance >= region.distance) return

  region.distance = distance
  region.label = { period: region.period, size, x, y, left, top, right, bottom }
}

export function findOrbitPeriodLabels(periods, width, height, measure, options) {
  const { regions, regionIds } = collectRegions(periods, width, measure, options)
  if (regions.length === 1) return []

  // 列ごとに同じ領域が何画素連続したかを保持し、各行を底辺とする矩形を調べる。
  const heights = new Uint32Array(width)
  const columns = new Uint32Array(width)
  const starts = new Uint32Array(width)
  for (let y = 0; y < height; y++) {
    let depth = 0
    let previous = 0
    const row = y * width
    for (let x = 0; x <= width; x++) {
      const id = x < width ? regionIds[row + x] : 0
      const region = regions[id]
      const h = region ? (regionIds[row + x - width] === id ? heights[x] + 1 : 1) : 0
      if (x < width) heights[x] = h
      const limit = id === previous ? h : 0
      let left = x
      // 高さが減る位置で矩形を確定する。各列の追加・取り出しは行ごとに高々1回。
      while (depth && heights[columns[depth - 1]] > limit) {
        depth--
        left = starts[depth]
        fitLabel(regions[previous], left, y + 1 - heights[columns[depth]], x, y + 1, options)
      }
      if (h && (!depth || heights[columns[depth - 1]] < h)) {
        starts[depth] = id === previous ? left : x
        columns[depth++] = x
      }
      previous = id
    }
  }
  return regions.flatMap((region) => region?.label ? [region.label] : [])
}

export function drawOrbitPeriodLabels(ctx, periods, pixelRatio) {
  const minSize = Math.ceil(7 * pixelRatio)
  const maxSize = Math.floor(36 * pixelRatio)
  const strokeWidth = 1.5 * pixelRatio
  const padding = strokeWidth / 2 + 1
  const measurements = new Map()

  ctx.save()
  ctx.font = `700 ${REFERENCE_FONT_SIZE}px system-ui, sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#18222d'
  ctx.fillStyle = '#fff'

  function measure(period) {
    if (!measurements.has(period)) {
      const text = ctx.measureText(String(period))
      const left = text.actualBoundingBoxLeft ?? 0
      const right = text.actualBoundingBoxRight ?? text.width
      const ascent = text.actualBoundingBoxAscent ?? REFERENCE_FONT_SIZE
      const descent = text.actualBoundingBoxDescent ?? 0
      measurements.set(period, {
        width: (left + right) / REFERENCE_FONT_SIZE,
        height: (ascent + descent) / REFERENCE_FONT_SIZE,
        offsetX: (left - right) / 2,
        offsetY: (ascent - descent) / 2,
      })
    }
    return measurements.get(period)
  }

  const labels = findOrbitPeriodLabels(periods, ctx.canvas.width, ctx.canvas.height, measure, {
    minSize, maxSize, padding,
  })
  for (const { period, size, x, y, left, top, right, bottom } of labels) {
    const text = String(period)
    const { offsetX, offsetY } = measure(period)
    const scale = size / REFERENCE_FONT_SIZE
    const bounds = new Path2D()
    bounds.rect(left, top, right - left, bottom - top)
    ctx.save()
    ctx.clip(bounds)
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.lineWidth = strokeWidth / scale
    ctx.strokeText(text, offsetX, offsetY)
    ctx.fillText(text, offsetX, offsetY)
    ctx.restore()
  }
  ctx.restore()
}
