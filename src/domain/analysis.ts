import type { Item, Parameters, Result } from '../core/types'
import { compare, readTrace, templates, type Point } from './geometry'

function bounded(value: unknown, min: number, max: number, fallback: number) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback
}

export function evaluate(items: Item[], parameters: Parameters): Result {
  const threshold = bounded(parameters.threshold, 0, 100, 83)
  const minRoute = bounded(parameters.minRoute, 2, 250, 20)
  const count = Math.round(bounded(parameters.samples, 8, 48, 25))
  const findings: Result['findings'] = []
  const marks: Result['plot']['marks'] = []
  const pairs: Array<{ label: string; score: number; ok: boolean; trace: Point[]; reference: Point[] }> = []
  let passed = 0
  for (const item of items) {
    const gesture = String(item.values.gesture)
    const reference = Object.hasOwn(templates, gesture) ? templates[gesture] : undefined
    const trace = readTrace(String(item.values.trace))
    if (!reference || !trace) {
      findings.push({ id: item.id, title: item.name, detail: '请选课卡，并依次填写至少两个不同的 0–100 触点。', value: '需重录', tone: 'warn' })
      continue
    }
    const result = compare(trace, reference, count)
    const score = Number(result.score.toFixed(1))
    const length = Number(result.length.toFixed(1))
    const tooShort = result.length < minRoute
    const ok = score >= threshold && !tooShort
    if (ok) passed++
    const follow = tooShort ? `需划足 ${minRoute} 格` : !ok ? '从起点重练方向与转折' : '可以进入下一项'
    findings.push({ id: item.id, title: item.name, detail: `${gesture} · 行程 ${length} 格 · 方向 ${(result.direction * 100).toFixed(0)}% · ${follow}`, value: `${score} 分`, tone: ok ? 'good' : 'warn' })
    marks.push({ label: item.name, value: score, limit: threshold, group: ok ? '已通过' : '需重练' })
    pairs.push({ label: item.name, score, ok, trace: result.samples, reference })
  }
  const preview = [...pairs].sort((a, b) => Number(a.ok) - Number(b.ok) || a.score - b.score)[0]
  const retry = items.length - passed
  const average = pairs.length ? pairs.reduce((sum, row) => sum + row.score, 0) / pairs.length : 0
  return {
    headline: !items.length ? '还没有手势实录' : retry ? `${retry} 笔需要重练` : '本组手势均达标',
    summary: `采用 ${count} 点等距重采样，合格分 ${threshold}，行程至少 ${minRoute} 格。`,
    metrics: [
      { label: '课卡通过', value: `${passed} / ${items.length}`, detail: '分值和行程同时达线' },
      { label: '实录均分', value: pairs.length ? average.toFixed(1) : '—', detail: '仅纳入触点格式有效的轨迹' },
      { label: '待重录', value: `${items.length - pairs.length} 笔`, detail: '触点或课卡待修正' },
    ],
    findings,
    plot: {
      title: preview ? `轨迹叠图 · ${preview.label}` : '课卡与实录轨迹', unit: '分', variant: 'bars', marks,
      layout: preview ? {
        width: 100, height: 100,
        paths: [
          { points: preview.reference.map(point => [point.x, point.y]), tone: 'neutral' },
          { points: preview.trace.map(point => [point.x, point.y]), tone: preview.ok ? 'good' : 'warn' },
        ],
      } : undefined,
    },
  }
}
