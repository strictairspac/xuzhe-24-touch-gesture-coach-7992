import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import type { Role } from './core/types'
import { meta, navItems, roles } from './core/workspace'
import { storageKey } from './core/storage'
import { useWorkspace, workspace } from './store'

export default function Shell() {
  const { role } = useWorkspace()
  const [error, setError] = useState('')
  useEffect(() => {
    function reload(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) workspace.sync()
    }
    window.addEventListener('storage', reload)
    return () => window.removeEventListener('storage', reload)
  }, [])
  return <div className="shell">
    <header className="masthead">
      <Link className="brand" to="/"><span className="brand-mark" aria-hidden="true">{meta.brand.slice(0, 1)}</span>{meta.brand}</Link>
      <nav aria-label="业务模块">
        {navItems.map(item => <NavLink key={item.path} to={item.path} end>{item.label}</NavLink>)}
      </nav>
      <label className="switch-role">演示身份<select value={role} onChange={async event => setError(await workspace.role(event.target.value as Role))}>
        {roles.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select></label>
    </header>
    {error && <p className="feedback" role="alert">{error}</p>}
    <Outlet />
  </div>
}
