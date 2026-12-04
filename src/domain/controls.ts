import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  { key: 'threshold', label: '课卡合格分', type: 'number', unit: '分', min: 0, max: 100 },
  { key: 'minRoute', label: '起算行程', type: 'number', unit: '格', min: 2, max: 250 },
  { key: 'samples', label: '等距离采样点', type: 'number', unit: '点', min: 8, max: 48 },
]

export const scenarios: Scenario[] = [
  { name: '课堂热身', description: '接受适度偏离，先找方向明显反转和跨过拐点的练习。', values: { threshold: 83, minRoute: 20, samples: 25 } },
  { name: '独立操作检核', description: '提高合格分，并要求基础滑动行程达到 42 格。', values: { threshold: 94, minRoute: 42, samples: 25 } },
  { name: '小屏短距练习', description: '手势目标缩短，用较少重采样点进行首轮反馈。', values: { threshold: 78, minRoute: 12, samples: 13 } },
]
