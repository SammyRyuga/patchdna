import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, Database, GitCompareArrows, LayoutGrid, Menu, Terminal, X } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { api } from './api'
import type { Status } from './api'
import { Brand, repository } from './Brand'

export function useSystemStatus() {
  return useQuery({ queryKey: ['status'], queryFn: () => api<Status>('/system/status') })
}

const navigation = [
  { path: '/dashboard', label: 'Overview', icon: LayoutGrid },
  { path: '/workbench', label: 'Workbench', icon: Terminal },
  { path: '/memory', label: 'Memory explorer', icon: Database },
  { path: '/compare', label: 'Before / after', icon: GitCompareArrows },
]

export function Console() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const status = useSystemStatus()
  const health = useQuery({ queryKey: ['health'], queryFn: () => api<{ status: string }>('/health') })
  const current = navigation.find((item) => location.pathname.startsWith(item.path))
  const memory = status.data?.hindsight
  const memoryLabel = memory === 'connected' ? 'Hindsight reachable' : memory === 'setup_required'
    ? 'Hindsight setup required' : status.isPending ? 'Checking Hindsight' : 'Hindsight unavailable'
  return <div className="console">
    <a className="skip" href="#main">Skip to content</a>
    <aside className={`console-sidebar ${open ? 'is-open' : ''}`} id="console-navigation">
      <div className="console-brand"><Brand /></div>
      <div className="nav-group">Incident console</div>
      <nav aria-label="Incident console">
        {navigation.map(({ path, label, icon: Icon }) =>
          <NavLink key={path} to={path} onClick={() => setOpen(false)}>
            <Icon size={17} aria-hidden="true" /><span>{label}</span>
          </NavLink>,
        )}
      </nav>
      <div className="console-aside-footer">
        {status.data?.demo_only && <div><span className="status-dot amber" /> Synthetic demo</div>}
        <a href={repository}>Source on GitHub <ArrowUpRight size={14} aria-hidden="true" /></a>
      </div>
    </aside>
    <div className="console-shell">
      <header className="console-topbar">
        <button className="icon-button mobile-menu" type="button" aria-controls="console-navigation" aria-expanded={open}
          aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
        <div className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>{current?.label ?? 'Console'}</strong></div>
        <div className="connections">
          <span className="api-connection" title="PatchDNA API">
            <i className={`status-dot ${health.data?.status === 'ok' ? 'green' : health.isError ? 'red' : ''}`} />
            {health.data?.status === 'ok' ? 'API online' : health.isError ? 'API offline' : 'Checking API'}
          </span>
          <button type="button" onClick={() => { void status.refetch(); void health.refetch() }} title={status.data?.warning || 'Refresh service status'}>
            <i className={`status-dot ${memory === 'connected' ? 'green' : memory === 'setup_required' ? 'amber' : ''}`} />{memoryLabel}
          </button>
        </div>
      </header>
      <main id="main" className="console-main" tabIndex={-1}><Outlet /></main>
    </div>
  </div>
}
