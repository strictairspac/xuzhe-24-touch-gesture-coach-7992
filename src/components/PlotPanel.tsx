import type { Plot } from '../core/types'
import { numberLabel } from '../core/workspace'

function chartScale(plot: Plot) {
  const values = plot.marks.flatMap(mark => [mark.value, mark.limit ?? mark.value])
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const size = hi - lo || 1
  return (value: number) => (value - lo) / size
}

export default function PlotPanel({ plot }: { plot: Plot }) {
  const layout = plot.layout
  const scale = chartScale(plot)
  const start = scale(0) * 100
  return <figure className="plot" data-variant={plot.variant}>
    <figcaption>{plot.title}<span className="chart-unit">{plot.unit}</span></figcaption>
    {layout && <svg className="plot-diagram" viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={plot.title}>
      {layout.blocks?.map((block, index) => <g key={index} data-tone={block.tone}>
        {block.label && <title>{block.label}</title>}
        <rect x={block.x} y={block.y} width={block.width} height={block.height} />
        {block.label && block.width >= layout.width / 12 && <text x={block.x + block.width / 2} y={block.y + block.height / 2}
          fontSize={layout.width / 43} textAnchor="middle" dominantBaseline="central">{block.label}</text>}
      </g>)}
      {layout.paths?.map((path, index) => <polyline key={index} data-tone={path.tone} points={path.points.map(point => point.join(',')).join(' ')} />)}
    </svg>}
    {!plot.marks.length && !layout && <p>当前输入没有可绘制的数据。</p>}
    <ol className="plot-list">{plot.marks.slice(0, 12).map((mark, index) => {
      const position = scale(mark.value) * 100
      return <li className="plot-row" key={index}>
        <span title={[mark.label, mark.group].filter(Boolean).join(' · ')}>{mark.label}</span>
        <span className="track" aria-hidden="true"><span className="track-fill" style={{ left: Math.min(start, position) + '%', width: Math.abs(position - start) + '%' }} />
          {mark.limit !== undefined && <span className="track-limit" style={{ left: 'min(calc(100% - 2px), ' + (scale(mark.limit) * 100) + '%)' }} />}
        </span><output>{numberLabel(mark.value)}</output>
      </li>
    })}</ol>
    {plot.marks.length > 12 && <small>展示前 12 项，完整发现见下方和导出文件。</small>}
  </figure>
}
