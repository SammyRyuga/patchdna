import '@fontsource-variable/dm-sans'
import '@fontsource-variable/jetbrains-mono'
import './styles.css'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { BrowserRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Activity, Database, Dna, GitCompareArrows, LayoutGrid, Menu, TerminalSquare, X } from 'lucide-react'
import { api } from './api'
import type { Status } from './api'
import { Dashboard } from './pages/Dashboard'
import { Workbench } from './pages/Workbench'
import { Explorer } from './pages/Explorer'
import { Compare } from './pages/Compare'

const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15_000 } } })
const nav = [
  { path: '/', icon: LayoutGrid, label: 'Overview' },
  { path: '/workbench', icon: TerminalSquare, label: 'Incident workbench' },
  { path: '/memory', icon: Database, label: 'Memory explorer' },
  { path: '/compare', icon: GitCompareArrows, label: 'Before / after' },
]
function App() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const selected = nav.find((item) => item.path !== '/' && location.pathname.startsWith(item.path)) || nav[0]
  const status = useQuery({ queryKey: ['status'], queryFn: () => api<Status>('/system/status') })
  const health = useQuery({ queryKey: ['health'], queryFn: () => api<{status: string}>('/health') })
  const data = status.data
  return <div className="layout">
    <a className="skip" href="#main">Skip to content</a>
    <aside className={`sidebar ${open ? 'open' : ''}`} id="navigation">
      <NavLink className="brand" to="/" onClick={() => setOpen(false)}><span><Dna size={26} /></span><span>Patch<span className="brand-dna">DNA</span><small>Incident intelligence</small></span></NavLink>
      <nav aria-label="Primary">{nav.map(({ path, icon: Icon, label }) =>
        <NavLink key={path} end={path === '/'} to={path} onClick={() => setOpen(false)}><Icon size={19} />{label}</NavLink>)}</nav>
      <div className="sidebar-footer"><span className="dot violet" /><span>Synthetic incident lab<small>Verification runs in a simulation</small></span></div>
    </aside>
    <div className="workspace">
      <div className="topbar">
        <button className="icon-button mobile-menu" aria-controls="navigation" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>{open ? <X size={20} /> : <Menu size={20} />}</button>
        <div className="breadcrumb">Workspace <b>/</b> <strong>{selected.label}</strong></div>
        <div className="connections">
          <span title="Backend API"><i className={`dot ${health.data ? 'green' : health.isError ? 'red' : ''}`} />{health.data ? 'API online' : health.isError ? 'API offline' : 'API checking'}</span>
          <button onClick={() => { void status.refetch(); void health.refetch() }} title={data?.warning || 'Refresh API and Hindsight status'}><Database size={14} /><i className={`dot ${data?.hindsight === 'connected' ? 'violet' : ''}`} />{
            status.isPending ? 'Checking memory' : status.isError ? 'Hindsight unknown' : data?.hindsight === 'connected' ? 'Hindsight ready' : data?.hindsight === 'unavailable' ? 'Hindsight unavailable' : 'Hindsight setup'
          }</button>
        </div>
      </div>
      <main id="main"><Routes>
        <Route path="/" element={<Dashboard status={data} />} />
        <Route path="/workbench/:incidentId?" element={<Workbench status={data} />} />
        <Route path="/memory" element={<Explorer />} />
        <Route path="/compare" element={<Compare />} />
        <Route path="*" element={<div className="empty">Page unavailable. <NavLink to="/">Return to overview</NavLink></div>} />
      </Routes><footer><Activity size={14} />PatchDNA<span>Evidence-backed incident investigation</span></footer></main>
    </div>
  </div>
}
createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider></StrictMode>,
)
