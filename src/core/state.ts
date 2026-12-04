import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { adjustExam, drawAllFor, normalizeExam, saveScore, type QuotaChange } from '../domain/exam'
import { readState, withWorkspaceLock, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import type { CardKey, Item, Parameters, Role, Snapshot, State } from './types'

function blank(): State {
  return { items: structuredClone(seedRecords), runs: [], handoffs: [], role: 'operator', exam: normalizeExam(undefined) }
}

function hydrate(): State {
  const stored = readState()
  if (!stored) return blank()
  return { ...stored, exam: normalizeExam(stored.exam) }
}

type Outcome<T> = { next?: State; error?: string; value?: T; kept?: boolean }

export function createWorkspace() {
  let current: State = hydrate()
  const observers = new Set<() => void>()

  function publish(next: State) {
    current = next
    for (const refresh of observers) refresh()
  }

  function commit(next: State) {
    const error = writeState(next)
    if (!error) publish(next)
    return error
  }

  /**
   * 读改写事务：在锁内重新读取存储里的最新版本，再应用变更并写回。
   * 两个标签页同时提交时，后到者基于先到者的结果计算，
   * 因此不会超发，也不会覆盖对方的评分。
   */
  function transact<T>(apply: (draft: State) => Outcome<T>): Promise<{ error: string; value?: T; kept?: boolean }> {
    return withWorkspaceLock(() => {
      const stored = readState()
      const base: State = stored ? { ...stored, exam: normalizeExam(stored.exam) } : current
      const outcome = apply(base)
      if (outcome.error) {
        publish(base)
        return { error: outcome.error, kept: outcome.kept }
      }
      if (!outcome.next) {
        publish(base)
        return { error: '', value: outcome.value }
      }
      const error = writeState(outcome.next)
      publish(error ? base : outcome.next)
      return { error, value: outcome.value }
    })
  }

  function stamped(state: State, exam = state.exam): State {
    return { ...state, exam: { ...exam, revision: exam.revision + 1, updatedAt: new Date().toISOString() } }
  }

  function sync() {
    const stored = readState()
    if (stored) publish({ ...stored, exam: normalizeExam(stored.exam) })
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    sync,
    role(role: Role) {
      return withWorkspaceLock(() => {
        const stored = readState()
        const base: State = stored ? { ...stored, exam: normalizeExam(stored.exam) } : current
        const error = writeState({ ...base, role })
        publish(error ? base : { ...base, role })
        return error
      })
    },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          result: evaluate(items, parameters),
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      if (!current.runs.some(run => run.id === runId)) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },

    setupExam(change: QuotaChange) {
      return transact(draft => {
        if (draft.role === 'reader') return { error: '访客仅可查看已有结论。' }
        const result = adjustExam(draft.exam, change)
        if (result.error) return { error: result.error, kept: result.kept }
        return { next: stamped(draft, result.state!) }
      })
    },
    adjustQuotas(change: QuotaChange) {
      return transact(draft => {
        if (draft.role === 'reader') return { error: '访客仅可查看已有结论。' }
        const result = adjustExam(draft.exam, change)
        if (result.error) return { error: result.error, kept: result.kept }
        return { next: stamped(draft, result.state!) }
      })
    },
    draw(participantId: string, attemptId: string) {
      return transact(draft => {
        if (draft.role === 'reader') return { error: '访客仅可查看已有结论。' }
        const result = drawAllFor(draft.exam, [{ participantId, attemptId }], new Date().toISOString())
        if (result.error) return { error: result.error }
        return { next: stamped(draft, result.state!) }
      })
    },
    drawBatch(entries: Array<{ participantId: string; attemptId: string }>) {
      return transact(draft => {
        if (draft.role === 'reader') return { error: '访客仅可查看已有结论。' }
        const result = drawAllFor(draft.exam, entries, new Date().toISOString())
        if (result.error) return { error: result.error }
        return { next: stamped(draft, result.state!) }
      })
    },
    score(participantId: string, stage: 1 | 2, value: number, attemptId: string) {
      return transact(draft => {
        if (draft.role === 'reader') return { error: '访客仅可查看已有结论。' }
        const result = saveScore(draft.exam, participantId, stage, value, attemptId, new Date().toISOString())
        if (result.error) return { error: result.error }
        if (result.duplicate) return {}
        return { next: stamped(draft, result.state!) }
      })
    },
  }
}

export const workspace = createWorkspace()
