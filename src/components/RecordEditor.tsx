import { useEffect, useRef, useState } from 'react'
import { fields } from '../domain/records'
import type { Item } from '../core/types'
import { Button } from '../library'
import TracePad from './TracePad'
import FieldInput from './FieldInput'

type Props = { source: Item; onSave: (item: Item) => string; onRemove: (id: string) => string; onClose: () => void }
export default function RecordEditor({ source, onSave, onRemove, onClose }: Props) {
  const [item, setItem] = useState(() => ({ ...source, values: { ...source.values } }))
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.querySelector('input')?.focus()
    return () => previous?.focus()
  }, [])
  function finish(message: string) {
    if (message) setError(message)
    else onClose()
  }
  return <div className="edit-layer" onKeyDown={event => { if (event.key === 'Escape') onClose() }}>
    <section className="edit-sheet" role="dialog" aria-modal="true" aria-labelledby="editor-heading" ref={dialog}>
      <div className="editor-title"><h2 id="editor-heading">{source.id ? '编辑记录' : '新增记录'}</h2><Button onClick={onClose}>关闭</Button></div>
      <form className="form-grid" noValidate onSubmit={event => { event.preventDefault(); finish(onSave(item)) }}>
        <label className="field"><span>记录名称</span><input value={item.name} onChange={event => setItem({ ...item, name: event.target.value })} /></label>
        <label className="field"><span>记录分组</span><input value={item.group} onChange={event => setItem({ ...item, group: event.target.value })} /></label>
        <div className="form-grid compact">{fields.map(field => <FieldInput key={field.key} field={field} value={item.values[field.key] ?? ''}
          onValue={value => setItem({ ...item, values: { ...item.values, [field.key]: value } })} />)}</div>
        <TracePad gesture={String(item.values.gesture)} value={String(item.values.trace ?? '')}
          onRecord={trace => setItem(previous => ({ ...previous, values: { ...previous.values, trace } }))} />
        <label className="field"><span>备注</span><textarea rows={2} value={item.note} onChange={event => setItem({ ...item, note: event.target.value })} /></label>
        {error && <p role="alert" className="feedback">{error}</p>}
        <div className="actions action-row"><Button primary type="submit">保存记录</Button>
          {source.id && <Button onClick={() => confirm ? finish(onRemove(item.id)) : setConfirm(true)}>{confirm ? '确认删除' : '删除记录'}</Button>}
        </div>
      </form>
    </section>
  </div>
}
