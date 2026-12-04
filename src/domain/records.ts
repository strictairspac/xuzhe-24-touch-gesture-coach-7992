import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  { key: 'gesture', label: '手势课卡', type: 'select', options: ['右划', '上推', '折角', '回钩'] },
  { key: 'trace', label: '实录触点（x,y; x,y）', type: 'text' },
]

export const seedRecords: Item[] = [
  { id: 'G-12', name: '一号台·取号右划', group: '新手第一轮', values: { gesture: '右划', trace: '18,50;24,51;40,49;51,51;68,50;82,50' }, note: '模拟在排队页右划展开号码详情。' },
  { id: 'G-18', name: '一号台·贴边右划', group: '新手第一轮', values: { gesture: '右划', trace: '16,58;30,48;42,44;56,44;64,53;79,51' }, note: '靠近工具栏时发生弧形偏转。' },
  { id: 'G-25', name: '二号台·上推提示条', group: '大字模式训练', values: { gesture: '上推', trace: '49,80;48,66;52,55;51,44;50,33;49,18' }, note: '画板高宽独立归一到课卡坐标。' },
  { id: 'G-26', name: '二号台·半程上推', group: '大字模式训练', values: { gesture: '上推', trace: '52,82;51,74;49,66;52,59;52,53' }, note: '尾段未划到提示条锚点。' },
  { id: 'G-30', name: '三号台·折角入栏', group: '转折专项', values: { gesture: '折角', trace: '22,79;20,63;23,38;23,27;39,26;62,27;81,27' }, note: '竖向到点后再向右拖入栏。' },
  { id: 'G-33', name: '三号台·切角入栏', group: '转折专项', values: { gesture: '折角', trace: '21,77;26,62;43,46;60,32;75,25;82,25' }, note: '直线略过课卡拐点。' },
  { id: 'G-42', name: '一号台·呼出回钩', group: '进阶复核', values: { gesture: '回钩', trace: '17,39;37,38;62,39;76,44;79,59;61,63;40,65' }, note: '回钩中段幅度略浅。' },
  { id: 'G-45', name: '一号台·反向回钩', group: '进阶复核', values: { gesture: '回钩', trace: '45,65;62,64;78,59;80,42;61,36;39,35;18,37' }, note: '从下笔终点反向描回起点，用于演示方向检查。' },
]
