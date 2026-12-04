import { useEffect, useRef, useState } from 'react'
import type { CardKey } from '../core/types'
import { meta } from '../core/workspace'
import { cardKeys, examSummary, participantStatus, remainingCounts } from '../domain/exam'
import { useWorkspace, workspace } from '../store'
import { Button, StatusPill } from '../library'
import SectionHead from '../components/SectionHead'

const cardOrder: CardKey[] = cardKeys

type Draft = { classSize: string; passScore: string; quotas: Record<CardKey, string> }

function toDraft(exam: ReturnType<typeof useWorkspace>['exam']): Draft {
  return {
    classSize: String(exam.classSize),
    passScore: String(exam.passScore),
    quotas: {
      右划: String(exam.quotas.右划),
      上推: String(exam.quotas.上推),
      折角: String(exam.quotas.折角),
      回钩: String(exam.quotas.回钩),
    },
  }
}

export default function Exam() {
  const { exam, role } = useWorkspace()
  const [draft, setDraft] = useState<Draft>(() => toDraft(exam))
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [scores, setScores] = useState<Record<string, string>>({})
  const [pendingScore, setPendingScore] = useState<Record<string, string>>({})
  const summary = examSummary(exam)
  const remaining = remainingCounts(exam)
  const canEdit = role !== 'reader'
  const draftSource = useRef('')
  const draftKey = `${exam.classSize}|${exam.passScore}|${cardOrder.map(card => exam.quotas[card]).join(',')}`
  useEffect(() => {
    if (draftSource.current === draftKey) return
    draftSource.current = draftKey
    setDraft(toDraft(exam))
  }, [draftKey, exam])

  function updateDraft(next: Partial<Draft>) {
    setDraft({ ...draft, ...next })
  }

  async function saveSetup() {
    setBusy(true)
    const result = await workspace.setupExam({
      classSize: Number(draft.classSize),
      passScore: Number(draft.passScore),
      quotas: {
        右划: Number(draft.quotas.右划),
        上推: Number(draft.quotas.上推),
        折角: Number(draft.quotas.折角),
        回钩: Number(draft.quotas.回钩),
      },
    })
    setBusy(false)
    setMessage(result.error)
    setDraft(toDraft(workspace.state().exam))
  }

  async function drawOne(participantId: string) {
    setBusy(true)
    const result = await workspace.draw(participantId, crypto.randomUUID())
    setBusy(false)
    setMessage(result.error)
  }

  async function drawAll() {
    const entries = exam.participants
      .filter(participant => !participant.draw)
      .map(participant => ({ participantId: participant.id, attemptId: crypto.randomUUID() }))
    if (!entries.length) {
      setMessage('所有学员都已抽签。')
      return
    }
    setBusy(true)
    const result = await workspace.drawBatch(entries)
    setBusy(false)
    setMessage(result.error)
  }

  async function saveScore(participantId: string, stage: 1 | 2) {
    const key = participantId + ':' + stage
    const raw = (scores[key] ?? '').trim()
    if (!raw) {
      setMessage('请填写本关得分。')
      return
    }
    const attemptId = pendingScore[key] ?? crypto.randomUUID()
    setPendingScore(previous => ({ ...previous, [key]: attemptId }))
    setBusy(true)
    const result = await workspace.score(participantId, stage, Number(raw), attemptId)
    setBusy(false)
    setMessage(result.error)
    if (!result.error) {
      setPendingScore(previous => {
        const next = { ...previous }
        delete next[key]
        return next
      })
      setScores(previous => {
        const next = { ...previous }
        delete next[key]
        return next
      })
    }
  }

  return <main>
    <SectionHead title="结业抽考" hint="录入班级人数和各课卡名额，为学员抽两张不同课卡；首关达标后才亮出第二张，两关都达标才记为结业。" />

    <div className="work-grid">
      <div className="result-stack">
        <section className="panel">
          <div className="actions"><h2>抽考安排</h2>
            <StatusPill tone={summary.undrawn ? 'warn' : 'good'}>{summary.undrawn ? `${summary.undrawn} 人未抽签` : '抽签完成'}</StatusPill>
          </div>
          <div className="form-grid compact">
            <label className="field"><span>班级人数</span>
              <input type="number" min={0} max={200} name="classSize" data-testid="class-size" disabled={!canEdit}
                value={draft.classSize} onChange={event => updateDraft({ classSize: event.target.value })} />
            </label>
            <label className="field"><span>达标分</span>
              <input type="number" min={0} max={100} name="passScore" data-testid="pass-score" disabled={!canEdit}
                value={draft.passScore} onChange={event => updateDraft({ passScore: event.target.value })} />
            </label>
          </div>
          <div className="form-grid compact">
            {cardOrder.map(card => <label className="field" key={card}>
              <span>{card}名额<small>已发 {summary.issued[card]} · 未发 {remaining[card]}</small></span>
              <input type="number" min={0} name={'quota-' + card} data-testid={'quota-' + card} disabled={!canEdit}
                value={draft.quotas[card]} onChange={event => updateDraft({ quotas: { ...draft.quotas, [card]: event.target.value } })} />
            </label>)}
          </div>
          <div className="actions action-row">
            <Button primary type="button" data-testid="save-setup" disabled={!canEdit || busy} onClick={saveSetup}>保存安排</Button>
            <Button type="button" data-testid="draw-all" disabled={role === 'reader' || busy || !summary.undrawn} onClick={drawAll}>为未抽签学员抽签</Button>
          </div>
          {!canEdit && <p>访客仅可查看抽考结果；调整名额请切换到录入员或复核员。</p>}
          {message && <p className="feedback" role="alert">{message}</p>}
          <p><small>调整只作用于未发名额；已发出的课卡不回收。名额不足以让未开考的人拿齐两张时，沿用原安排。</small></p>
        </section>

        <section className="panel">
          <h2>学员名单</h2>
          {!exam.participants.length ? <div className="empty">先在抽考安排里录入班级人数并保存安排。</div> :
            <div className="table-scroll"><table aria-label="结业抽考学员">
              <thead><tr><th scope="col">学员</th><th scope="col">状态</th><th scope="col">课卡一</th><th scope="col">课卡二</th>
                <th scope="col">首关</th><th scope="col">第二关</th><th scope="col">操作</th></tr></thead>
              <tbody>{exam.participants.map((participant, index) => {
                const stage1 = participant.stage1
                const stage2 = participant.stage2
                const revealed = Boolean(stage1?.pass)
                return <tr key={participant.id} data-testid={'student-' + index}>
                  <th scope="row">{participant.name}</th>
                  <td><StatusPill tone={participant.stage1?.pass && participant.stage2?.pass ? 'good' : participant.draw ? 'neutral' : 'warn'}>{participantStatus(participant)}</StatusPill></td>
                  <td data-testid={'card1-' + index}>{participant.draw ? participant.draw.cards[0] : '—'}</td>
                  <td data-testid={'card2-' + index}>{revealed ? participant.draw!.cards[1] : participant.draw ? '待首关达标' : '—'}</td>
                  <td>{stage1 ? `${stage1.score} 分 · ${stage1.pass ? '达标' : '未达标'}` : '—'}</td>
                  <td>{revealed ? (stage2 ? `${stage2.score} 分 · ${stage2.pass ? '达标' : '未达标'}` : '待考核') : '未开放'}</td>
                  <td>{!participant.draw
                    ? <Button className="small-button" data-testid={'draw-' + index} disabled={role === 'reader' || busy}
                        onClick={() => drawOne(participant.id)}>抽签</Button>
                    : <small>{participant.graduatedAt ? '已结业' : revealed ? '可考核第二关' : '待首关评分'}</small>}</td>
                </tr>
              })}</tbody>
            </table></div>}
        </section>
      </div>

      <div className="result-stack">
        <section className="panel">
          <h2>考核评分</h2>
          <p><small>每关评分以本次提交为准；保存失败后用同一按钮重试，不会重复记账或重复扣名额。</small></p>
          {exam.participants.filter(participant => participant.draw).length === 0 && <p>还没有学员抽签。</p>}
          {exam.participants.map((participant, index) => {
            if (!participant.draw) return null
            const stage1 = participant.stage1
            const stage2 = participant.stage2
            const stage2Open = Boolean(stage1?.pass)
            const graduated = Boolean(stage1?.pass && stage2?.pass)
            return <div key={participant.id} className="score-block" data-testid={'score-panel-' + index}>
              <h3>{participant.name}{graduated && <StatusPill tone="good">已结业</StatusPill>}</h3>
              <div className="form-grid compact">
                <label className="field"><span>首关评分（{participant.draw.cards[0]}）</span>
                  <input type="number" min={0} max={100} data-testid={'score-' + index + '-1'} disabled={role === 'reader' || busy || Boolean(stage1?.pass)}
                    value={scores[participant.id + ':1'] ?? (stage1 ? String(stage1.score) : '')}
                    onChange={event => setScores({ ...scores, [participant.id + ':1']: event.target.value })} />
                </label>
                <div className="actions"><Button type="button" data-testid={'save-' + index + '-1'} disabled={role === 'reader' || busy || Boolean(stage1?.pass)}
                  onClick={() => saveScore(participant.id, 1)}>保存首关评分</Button></div>
              </div>
              {stage1 && !stage1.pass && <p className="feedback">首关未达标，第二张课卡暂不开放；可以重新考核首关。</p>}
              {stage2Open && <div className="form-grid compact" data-testid={'stage2-' + index}>
                <label className="field"><span>第二关评分（{participant.draw.cards[1]}）</span>
                  <input type="number" min={0} max={100} data-testid={'score-' + index + '-2'} disabled={role === 'reader' || busy || Boolean(stage2?.pass)}
                    value={scores[participant.id + ':2'] ?? (stage2 ? String(stage2.score) : '')}
                    onChange={event => setScores({ ...scores, [participant.id + ':2']: event.target.value })} />
                </label>
                <div className="actions"><Button type="button" data-testid={'save-' + index + '-2'} disabled={role === 'reader' || busy || Boolean(stage2?.pass)}
                  onClick={() => saveScore(participant.id, 2)}>保存第二关评分</Button></div>
              </div>}
              {stage2 && !stage2.pass && <p className="feedback">第二关未达标，可以重考。</p>}
            </div>
          })}
        </section>
        <section className="panel">
          <h2>结业进度</h2>
          <p>{summary.drawn} / {exam.participants.length} 人已抽签 · {summary.stage1Pass} 人首关达标 · {summary.graduated} 人两关达标记为结业</p>
          <p><small>{meta.handoff}在教练交接页签发；抽考记录随浏览器状态保存，重新打开页面可继续。</small></p>
        </section>
      </div>
    </div>
  </main>
}
