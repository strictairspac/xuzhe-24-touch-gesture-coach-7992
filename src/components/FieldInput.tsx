import type { Field, InputValue } from '../core/types'
import { fieldValue } from '../core/validation'

type Props = { field: Field; value: InputValue; onValue: (value: InputValue) => void }
export default function FieldInput({ field, value, onValue }: Props) {
  return <label className="field">
    <span>{field.label}{field.unit && <small>{field.unit}</small>}</span>
    {field.type === 'select'
      ? <select value={value} name={field.key} onChange={event => onValue(event.target.value)}>
          {field.options?.map(option => <option key={option}>{option}</option>)}
        </select>
      : <input value={value} name={field.key} type={field.type} min={field.min} max={field.max}
          step={field.step ?? 'any'} onChange={event => onValue(fieldValue(event.target.value, field))} />}
  </label>
}
