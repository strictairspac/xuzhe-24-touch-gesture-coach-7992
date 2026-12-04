import { scenarios } from '../domain/controls'

export default function ScenarioPicker({ active, onChoose }: { active: number; onChoose: (index: number) => void }) {
  return <div className="scenarios" aria-label="演算方案">
    {scenarios.map((scenario, index) => <button type="button" data-testid={'preset-' + index} className="scenario"
      key={scenario.name} aria-pressed={active === index} onClick={() => onChoose(index)}>
      <strong>{scenario.name}</strong><small>{scenario.description}</small>
    </button>)}
  </div>
}
