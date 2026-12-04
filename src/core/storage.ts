import { meta } from './workspace'
import type { State } from './types'

export const storageKey = meta.slug + ':workspace:v1'
const lockName = meta.slug + ':workspace-lock'

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
    if (!['operator', 'reviewer', 'reader'].includes(data.role)) return
    return data
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}

/**
 * 跨标签页串行化写入。没有 Web Locks 的旧浏览器退化为直接执行，
 * 此时的读改写仍会在每次提交前重新读取最新状态。
 */
export async function withWorkspaceLock<T>(task: () => T): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (locks?.request) {
    return locks.request(lockName, { mode: 'exclusive' }, () => task())
  }
  return task()
}
