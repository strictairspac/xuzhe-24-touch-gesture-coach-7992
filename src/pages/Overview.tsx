import { Link } from 'react-router-dom'
import { meta } from '../core/workspace'
import { evaluate } from '../domain/analysis'
import { scenarios } from '../domain/controls'
import { useWorkspace } from '../store'
import PlotPanel from '../components/PlotPanel'

export default function Overview() {
  const { items, runs, handoffs, exam } = useWorkspace()
  const current = runs[0] || { result: evaluate(items, scenarios[0].values) }
  const graduated = exam.participants.filter(participant => participant.stage1?.pass && participant.stage2?.pass).length
  return <main>
    <section className="hero">
      <div className="hero-copy">
        <span className="hero-kicker">{meta.direction}</span>
        <h1>{meta.title.split('·').at(-1)}</h1>
        <p>{meta.intro}</p>
        <div className="actions">
          <Link className="app-link" to="/workbench">{meta.modules[2]} →</Link>
          <Link to="/records">{meta.modules[1]}</Link>
          <Link to="/exam">结业抽考 →</Link>
        </div>
      </div>
      <div className="hero-figure"><PlotPanel plot={current.result.plot} /></div>
    </section>
    <div className="overview-grid">
      <section className="panel"><h2>今日工作</h2><p>{meta.scenario}</p><ol className="inline-list">{meta.playbook.slice(0, 3).map(step => <li key={step}>{step}</li>)}</ol></section>
      <section className="panel"><h2>工作区进度</h2><p>{items.length} 条{meta.unit} · {runs.length} 份演算 · {handoffs.length} 份已签发交接凭证</p>
        <p>结业抽考：{exam.participants.length} 人 · {exam.participants.filter(participant => participant.draw).length} 人已抽签 · {graduated} 人结业</p>
        <Link className="app-link" to="/handoff">查看{meta.modules[3]}</Link>
      </section>
    </div>
  </main>
}
