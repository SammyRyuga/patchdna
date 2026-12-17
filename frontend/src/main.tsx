import '@fontsource-variable/dm-sans'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './styles.css'
import { lazy, StrictMode, Suspense, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import { Landing } from './pages/Landing'
import { Console } from './Console'
import { Loading } from './ui'

const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const Workbench = lazy(() => import('./pages/Workbench').then((m) => ({ default: m.Workbench })))
const Explorer = lazy(() => import('./pages/Explorer').then((m) => ({ default: m.Explorer })))
const Compare = lazy(() => import('./pages/Compare').then((m) => ({ default: m.Compare })))

const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15_000 } } })

function App() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    const titles: Record<string, string> = {
      dashboard: 'Incident overview', workbench: 'Incident workbench',
      memory: 'Memory explorer', compare: 'Before / after',
    }
    const section = pathname.split('/')[1]
    document.title = section ? `${titles[section] ?? 'Console'} · PatchDNA` : 'PatchDNA · Incident response with memory'
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])

  return <Suspense fallback={<div className="route-loading"><Loading /></div>}>
    <Routes>
      <Route index element={<Landing />} />
      <Route element={<Console />}>
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="workbench/:incidentId?" element={<Workbench />} />
        <Route path="memory" element={<Explorer />} />
        <Route path="compare" element={<Compare />} />
        <Route path="*" element={<div className="empty"><h1>Page unavailable</h1><Link to="/dashboard">Return to the overview</Link></div>} />
      </Route>
    </Routes>
  </Suspense>
}
createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider></StrictMode>,
)
