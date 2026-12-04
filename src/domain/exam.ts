import type { CardKey, ExamState, ExamScore, Participant } from '../core/types'

export const cardKeys: CardKey[] = ['右划', '上推', '折角', '回钩']

export const defaultExam = (): ExamState => ({
  revision: 0,
  updatedAt: new Date().toISOString(),
  classSize: 0,
  quotas: { 右划: 0, 上推: 0, 折角: 0, 回钩: 0 },
  passScore: 80,
  participants: [],
})

function nonNegative(value: unknown, fallback: number) {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? Math.floor(number) : fallback
}

function bounded(value: unknown, min: number, max: number, fallback: number) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback
}

function readCards(value: unknown): [CardKey, CardKey] | null {
  if (!Array.isArray(value) || value.length !== 2) return null
  const [a, b] = value
  if (!cardKeys.includes(a) || !cardKeys.includes(b) || a === b) return null
  return [a, b]
}

function readScore(raw: unknown, passScore: number): ExamScore | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as Partial<ExamScore>
  const score = Number(data.score)
  if (!Number.isFinite(score)) return null
  return {
    score,
    at: typeof data.at === 'string' ? data.at : '',
    // 达标是评分当时的结论，保留历史；旧数据缺字段时才按当前达标分补算。
    pass: typeof data.pass === 'boolean' ? data.pass : score >= passScore,
    attemptId: typeof data.attemptId === 'string' ? data.attemptId : '',
  }
}

/** 读取浏览器里可能已经过期的结构，补全缺省字段。 */
export function normalizeExam(raw: unknown): ExamState {
  const base = defaultExam()
  if (!raw || typeof raw !== 'object') return base
  const data = raw as Partial<ExamState> & { participants?: unknown[] }
  const quotas = { ...base.quotas }
  for (const key of cardKeys) quotas[key] = nonNegative(data.quotas?.[key], 0)
  const passScore = bounded(data.passScore, 0, 100, base.passScore)
  const participants: Participant[] = Array.isArray(data.participants)
    ? (data.participants as Partial<Participant>[]).map((item, index) => {
        const cards = readCards(item?.draw?.cards)
        const drawAt = typeof item?.draw?.at === 'string' ? item.draw.at : ''
        const drawAttempt = typeof item?.draw?.attemptId === 'string' ? item.draw.attemptId : ''
        return {
          id: typeof item?.id === 'string' && item.id ? item.id : 'p' + index,
          name: typeof item?.name === 'string' && item.name ? item.name : '学员 ' + (index + 1),
          draw: cards ? { attemptId: drawAttempt || 'p' + index + '-draw', at: drawAt, cards } : null,
          stage1: readScore(item?.stage1, passScore),
          stage2: readScore(item?.stage2, passScore),
          graduatedAt: typeof item?.graduatedAt === 'string' ? item.graduatedAt : null,
        }
      })
    : []
  const classSize = Math.min(participants.length, nonNegative(data.classSize, participants.length))
  return {
    revision: nonNegative(data.revision, 0),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : base.updatedAt,
    classSize,
    quotas,
    passScore,
    participants,
  }
}

export function issuedCounts(exam: ExamState): Record<CardKey, number> {
  const counts = { 右划: 0, 上推: 0, 折角: 0, 回钩: 0 } as Record<CardKey, number>
  for (const participant of exam.participants) {
    if (!participant.draw) continue
    for (const card of participant.draw.cards) counts[card] += 1
  }
  return counts
}

export function remainingCounts(exam: ExamState): Record<CardKey, number> {
  const issued = issuedCounts(exam)
  const remaining = { 右划: 0, 上推: 0, 折角: 0, 回钩: 0 } as Record<CardKey, number>
  for (const key of cardKeys) remaining[key] = Math.max(0, exam.quotas[key] - issued[key])
  return remaining
}

export function undrawnCount(exam: ExamState) {
  return exam.participants.filter(participant => !participant.draw).length
}

/**
 * 剩余名额能否让每个未抽签的人各拿两张不同的课卡。
 * 同一张课卡对同一人只出现一次，所以单卡可用量按人数封顶；
 * 总量还至少要是人数乘以二。这是二分图配对可行的充要条件。
 */
export function canFitEveryone(remaining: Record<CardKey, number>, people: number) {
  if (people <= 0) return true
  const capacity = cardKeys.reduce((sum, key) => sum + Math.min(remaining[key], people), 0)
  const distinct = cardKeys.filter(key => remaining[key] > 0).length
  return capacity >= people * 2 && distinct >= 2
}

export function feasiblePairs(remaining: Record<CardKey, number>, people: number): [CardKey, CardKey][] {
  const pairs: [CardKey, CardKey][] = []
  for (let i = 0; i < cardKeys.length; i++) {
    for (let j = i + 1; j < cardKeys.length; j++) {
      const a = cardKeys[i]
      const b = cardKeys[j]
      if (remaining[a] <= 0 || remaining[b] <= 0) continue
      remaining[a] -= 1
      remaining[b] -= 1
      const ok = canFitEveryone(remaining, people - 1)
      remaining[a] += 1
      remaining[b] += 1
      if (ok) pairs.push([a, b])
    }
  }
  return pairs
}

function hash(text: string) {
  let value = 2166136261
  for (let index = 0; index < text.length; index++) {
    value ^= text.charCodeAt(index)
    value = Math.imul(value, 16777619)
  }
  return value >>> 0
}

/**
 * 在可行组合中抽一对：优先消耗余量充足的课卡，保住紧张名额；
 * 用本次抽签的 attemptId 做稳定散列，同一次提交重试会得到同一组合。
 */
export function pickPair(remaining: Record<CardKey, number>, people: number, salt: string): [CardKey, CardKey] | null {
  const pairs = feasiblePairs(remaining, people)
  if (!pairs.length) return null
  const slack = (pair: [CardKey, CardKey]) => Math.min(remaining[pair[0]], remaining[pair[1]])
  const best = pairs.reduce((value, pair) => Math.max(value, slack(pair)), -Infinity)
  const chosen = pairs.filter(pair => slack(pair) === best)
  return chosen[hash(salt) % chosen.length]
}

/**
 * 抽签会把两张课卡同时计入已发名额。
 * attemptId 是幂等键：保存失败后用同一个键重试，只会发一次，不会重复扣名额。
 */
export function drawFor(exam: ExamState, participantId: string, attemptId: string, at: string) {
  const participant = exam.participants.find(item => item.id === participantId)
  if (!participant) return { error: '没有找到这位学员。' }
  if (participant.draw) {
    if (participant.draw.attemptId === attemptId) {
      return { state: exam, cards: participant.draw.cards, duplicate: true }
    }
    return { error: '这位学员已经抽过签。' }
  }
  const pair = pickPair(remainingCounts(exam), undrawnCount(exam), attemptId)
  if (!pair) return { error: '课卡名额不够让未开考的学员都拿齐两张，请先调整名额。' }
  const next: Participant = { ...participant, draw: { attemptId, at, cards: pair } }
  return {
    state: { ...exam, participants: exam.participants.map(item => item.id === participantId ? next : item) },
    cards: pair,
  }
}

/** 给一批学员依次抽签。已抽过的人跳过；任何一步失败，整批沿用原安排、不写入。 */
export function drawAllFor(exam: ExamState, entries: Array<{ participantId: string; attemptId: string }>, at: string) {
  let next = exam
  for (const entry of entries) {
    const participant = next.participants.find(item => item.id === entry.participantId)
    if (!participant || participant.draw) continue
    const result = drawFor(next, entry.participantId, entry.attemptId, at)
    if (result.error) return { error: result.error }
    next = result.state!
  }
  return { state: next }
}

/**
 * 记录一关评分。attemptId 是本次提交的幂等键：
 * 保存失败后用同一个键重试只会写一次。课卡在抽签时已计入名额，
 * 评分本身不再扣减，因此重试不会重复扣名额。
 */
export function saveScore(
  exam: ExamState,
  participantId: string,
  stage: 1 | 2,
  score: number,
  attemptId: string,
  at: string,
) {
  const participant = exam.participants.find(item => item.id === participantId)
  if (!participant) return { error: '没有找到这位学员。' }
  if (!participant.draw) return { error: '请先为这位学员抽签。' }
  if (!Number.isFinite(score) || score < 0 || score > 100) return { error: '得分应填写 0–100。' }
  if (stage === 2 && !(participant.stage1 && participant.stage1.pass)) {
    return { error: '首关达标后才能考核第二张课卡。' }
  }
  const existing = stage === 1 ? participant.stage1 : participant.stage2
  if (existing && existing.attemptId && existing.attemptId === attemptId) {
    return { state: exam, duplicate: true }
  }
  if (existing?.pass) return { error: stage === 1 ? '首关已经达标。' : '第二关已经达标。' }
  const record: ExamScore = { score: Math.round(score * 10) / 10, at, pass: score >= exam.passScore, attemptId }
  const updated: Participant = {
    ...participant,
    stage1: stage === 1 ? record : participant.stage1,
    stage2: stage === 2 ? record : participant.stage2,
  }
  updated.graduatedAt = updated.stage1?.pass && updated.stage2?.pass ? (participant.graduatedAt ?? at) : null
  return { state: { ...exam, participants: exam.participants.map(item => item.id === participantId ? updated : item) } }
}

export type QuotaChange = { quotas?: Partial<Record<CardKey, number>>; classSize?: number; passScore?: number }

function nextName(participants: Participant[]) {
  const used = new Set<number>()
  for (const participant of participants) {
    const match = /^学员 (\d+)$/.exec(participant.name)
    if (match) used.add(Number(match[1]))
  }
  let index = 1
  while (used.has(index)) index++
  return '学员 ' + index
}

/**
 * 调整班级人数、未发名额与达标分。
 * 已抽出的课卡不回收；新安排若无法让未开考的人各拿两张，则沿用原安排。
 */
export function adjustExam(exam: ExamState, change: QuotaChange) {
  const issued = issuedCounts(exam)
  const quotas = { ...exam.quotas }
  if (change.quotas) {
    for (const key of cardKeys) {
      const value = change.quotas[key]
      if (value === undefined) continue
      const number = Number(value)
      if (!Number.isFinite(number) || number < 0 || Math.floor(number) !== number) {
        return { error: `「${key}」名额应填写非负整数，已沿用原安排。`, kept: true }
      }
      if (number < issued[key]) {
        return { error: `「${key}」已发出 ${issued[key]} 张，名额不能低于已发数量，已沿用原安排。`, kept: true }
      }
      quotas[key] = number
    }
  }
  const passScore = change.passScore === undefined ? exam.passScore : Number(change.passScore)
  if (!Number.isFinite(passScore) || passScore < 0 || passScore > 100) {
    return { error: '达标分应填写 0–100，已沿用原安排。', kept: true }
  }
  let classSize = change.classSize === undefined ? exam.classSize : Math.floor(Number(change.classSize))
  if (!Number.isFinite(classSize) || classSize < 0 || classSize > 200) {
    return { error: '班级人数应填写 0–200 的整数，已沿用原安排。', kept: true }
  }

  const drawnCount = exam.participants.filter(item => item.draw).length
  if (classSize < drawnCount) {
    return { error: `已有 ${drawnCount} 位学员抽出课卡，班级人数不能低于该数，已沿用原安排。`, kept: true }
  }
  const participants = [...exam.participants]
  while (participants.length > classSize) {
    const index = participants.map((item, i) => item.draw ? -1 : i).filter(i => i >= 0).at(-1)
    if (index === undefined) break
    participants.splice(index, 1)
  }
  while (participants.length < classSize) {
    participants.push({ id: 'p' + crypto.randomUUID(), name: nextName(participants), draw: null, stage1: null, stage2: null, graduatedAt: null })
  }
  const candidate: ExamState = { ...exam, quotas, passScore, classSize, participants }
  if (!canFitEveryone(remainingCounts(candidate), undrawnCount(candidate))) {
    return { error: '按新名额无法让尚未开考的学员都拿齐两张课卡，已沿用原安排。', kept: true }
  }
  return { state: candidate }
}

export function examSummary(exam: ExamState) {
  const issued = issuedCounts(exam)
  const remaining = remainingCounts(exam)
  const drawn = exam.participants.filter(item => item.draw).length
  const graduated = exam.participants.filter(item => item.stage1?.pass && item.stage2?.pass).length
  return {
    issued,
    remaining,
    drawn,
    undrawn: exam.participants.length - drawn,
    stage1Pass: exam.participants.filter(item => item.stage1?.pass).length,
    graduated,
  }
}

export function participantStatus(participant: Participant) {
  if (!participant.draw) return '未抽签'
  if (participant.stage1?.pass && participant.stage2?.pass) return '已结业'
  if (participant.stage1?.pass) return '待第二关'
  if (participant.stage1) return '首关未达标'
  return '待首关'
}
