import type { Metric } from '../core/types'

export default function MetricsStrip({ metrics }: { metrics: Metric[] }) {
  return <dl className="metrics">{metrics.map(metric => <div className="metric" key={metric.label}>
    <dt>{metric.label}</dt><dd><strong>{metric.value}</strong><small>{metric.detail}</small></dd>
  </div>)}</dl>
}
