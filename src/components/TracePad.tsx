import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { readTrace, templates } from '../domain/geometry'
import type { Point } from '../domain/geometry'

const points = (route: Point[]) => route.map(({ x, y }) => x + ',' + y).join(' ')

export default function TracePad({ gesture, value, onRecord }: { gesture: string; value: string; onRecord: (value: string) => void }) {
  const [drawing, setDrawing] = useState<Point[] | null>(null)
  const active = useRef<{ pointer: number; route: Point[] } | null>(null)
  const reference = templates[gesture] ?? []
  const trail = drawing ?? readTrace(value) ?? []

  function position(event: PointerEvent<SVGSVGElement>): Point {
    const bounds = event.currentTarget.getBoundingClientRect()
    const scale = (offset: number, length: number) => Math.round(Math.min(100, Math.max(0, 100 * offset / length)) * 10) / 10
    return { x: scale(event.clientX - bounds.left, bounds.width), y: scale(event.clientY - bounds.top, bounds.height) }
  }
  function start(event: PointerEvent<SVGSVGElement>) {
    if (active.current || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const route = [position(event)]
    active.current = { pointer: event.pointerId, route }
    setDrawing(route.slice())
  }
  function append(event: PointerEvent<SVGSVGElement>) {
    const stroke = active.current
    if (!stroke || stroke.pointer !== event.pointerId) return
    const point = position(event)
    const last = stroke.route.at(-1)
    if (stroke.route.length < 2000 && (last?.x !== point.x || last.y !== point.y)) stroke.route.push(point)
    return stroke
  }
  function finish(event: PointerEvent<SVGSVGElement>, keep: boolean) {
    if (active.current?.pointer !== event.pointerId) return
    const stroke = keep ? append(event) : undefined
    active.current = null
    setDrawing(null)
    if (stroke && stroke.route.length > 1) onRecord(points(stroke.route).replaceAll(' ', ';'))
  }

  return <div className="trace-capture">
    <p id="trace-instructions">沿虚线从起点拖到终点。松开后自动填入触点坐标，也可以手动录入。</p>
    <svg className="plot-diagram trace-pad" aria-label="手势采集画板" aria-describedby="trace-instructions" role="img"
      viewBox="0 0 100 100" preserveAspectRatio="none" onPointerDown={start} onPointerMove={event => {
        const stroke = append(event)
        if (stroke) setDrawing(stroke.route.slice())
      }} onPointerUp={event => finish(event, true)} onPointerCancel={event => finish(event, false)} onLostPointerCapture={event => finish(event, false)}>
      <polyline points={points(reference)} data-tone="neutral" />
      {reference[0] && <circle cx={reference[0].x} cy={reference[0].y} r="2" />}
      {trail.length > 0 && <polyline points={points(trail)} data-tone="good" />}
    </svg>
  </div>
}
