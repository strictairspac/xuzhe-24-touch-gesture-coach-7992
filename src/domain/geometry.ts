export type Point = { x: number; y: number }

export const templates: Readonly<Record<string, Point[]>> = {
  右划: [{ x: 18, y: 50 }, { x: 82, y: 50 }],
  上推: [{ x: 50, y: 82 }, { x: 50, y: 18 }],
  折角: [{ x: 22, y: 80 }, { x: 22, y: 27 }, { x: 82, y: 27 }],
  回钩: [{ x: 18, y: 38 }, { x: 71, y: 38 }, { x: 80, y: 47 }, { x: 80, y: 56 }, { x: 71, y: 65 }, { x: 40, y: 65 }],
}

const distance = (left: Point, right: Point) => Math.hypot(right.x - left.x, right.y - left.y)

export function readTrace(input: string): Point[] | null {
  const raw = input.trim().split(/[;；]/)
  if (raw.length < 2 || raw.length > 2000) return null
  const points: Point[] = []
  for (const token of raw) {
    const fields = token.trim().split(/[,，]/).map(field => field.trim())
    if (fields.length !== 2 || fields.some(field => !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(field))) return null
    const [x, y] = fields.map(Number)
    if (x < 0 || x > 100 || y < 0 || y > 100) return null
    const point = { x, y }
    if (!points.length || distance(points[points.length - 1], point) > 1e-9) points.push(point)
  }
  return points.length > 1 ? points : null
}

function shape(points: Point[], count: number) {
  let total = 0
  const cumulative = [0]
  for (let i = 1; i < points.length; i++) {
    total += distance(points[i - 1], points[i])
    cumulative.push(total)
  }
  let edge = 1
  const sampled = Array.from({ length: count }, (_, index) => {
    const target = total * index / (count - 1)
    while (edge < cumulative.length - 1 && cumulative[edge] < target) edge++
    const ratio = (target - cumulative[edge - 1]) / (cumulative[edge] - cumulative[edge - 1])
    const a = points[edge - 1]
    const b = points[edge]
    return { x: a.x + ratio * (b.x - a.x), y: a.y + ratio * (b.y - a.y) }
  })
  const directions = sampled.slice(1).map((point, index) => {
    const last = sampled[index]
    const length = distance(last, point)
    return length < 1e-9 ? { x: 0, y: 0 } : { x: (point.x - last.x) / length, y: (point.y - last.y) / length }
  })
  return { total, sampled, directions }
}

function align(a: Point[], b: Point[]) {
  const size = a.length
  const window = Math.max(1, Math.floor(size * 0.14))
  let row = Array<number>(size + 1).fill(Infinity)
  row[0] = 0
  for (let i = 1; i <= size; i++) {
    const next = Array<number>(size + 1).fill(Infinity)
    for (let j = Math.max(1, i - window); j <= Math.min(size, i + window); j++) {
      const cosine = a[i - 1].x * b[j - 1].x + a[i - 1].y * b[j - 1].y
      const delta = (1 - Math.min(1, Math.max(-1, cosine))) / 2
      next[j] = delta + Math.min(row[j - 1], row[j] + 0.035, next[j - 1] + 0.035)
    }
    row = next
  }
  return Math.max(0, 1 - row[size] / size)
}

export function compare(trace: Point[], reference: Point[], count: number) {
  const actual = shape(trace, count)
  const ideal = shape(reference, count)
  const first = actual.sampled[0]
  const origin = ideal.sampled[0]
  const averageOffset = actual.sampled.reduce((total, point, index) => {
    const expected = ideal.sampled[index]
    return total + Math.hypot((point.x - first.x) / actual.total - (expected.x - origin.x) / ideal.total,
      (point.y - first.y) / actual.total - (expected.y - origin.y) / ideal.total)
  }, 0) / count
  const direction = align(actual.directions, ideal.directions)
  const routeRatio = Math.min(actual.total, ideal.total) / Math.max(actual.total, ideal.total)
  const score = 100 * (0.58 * direction + 0.25 * (1 - Math.min(1, averageOffset * 2)) + 0.17 * routeRatio)
  return { score, direction, length: actual.total, samples: actual.sampled }
}
