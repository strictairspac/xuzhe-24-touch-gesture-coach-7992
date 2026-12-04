import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { workspace } from './core/state'

const store = createStore(() => ({ state: workspace.state() }))
workspace.subscribe(() => store.setState({ state: workspace.state() }))

export function useWorkspace() {
  return useStore(store).state
}

export { workspace }
