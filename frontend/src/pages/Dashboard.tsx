import { lazy, Suspense } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity, ArrowRight, ArrowUpRight, Database, FlaskConical, Terminal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, dateTime } from '../api'
import type { DashboardData } from '../api'
import { useSystemStatus } from '../Console'
import { Empty, ErrorBox, Header, Loading, Panel, Pill } from '../ui'

const ActivityChart = lazy(() => import('./ActivityChart'))

export function Dashboard() {
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api<DashboardData>('/dashboard') })
  const { data: status } = useSystemStatus()
  const stats = [
    { label: 'Incidents', value: q.data?.total, context: 'Workspace record' },
    { label: 'Verified resolutions', value: q.data?.resolved, context: 'Passed repair' },
    { label: 'Failed repairs', value: q.data?.failed, context: 'Failed verification' },
    { label: 'Retained experiences', value: status?.memory_count, context: status?.hindsight === 'connected' ? 'Hindsight documents' : 'Hindsight count unavailable' },
  ]
  return <>
    <Header title="Incident overview" description="Track investigations, verified outcomes, and the evidence worth carrying forward.">
      <Link className="button primary" to="/workbench">New investigation <ArrowUpRight size={16} /></Link>
    </Header>
    <ErrorBox error={q.error} retry={() => void q.refetch()} />
    <dl className="metric-strip">{stats.map(({ label, value, context }) => <div key={label}>
      <dt>{label}</dt><dd>{value ?? '—'}</dd><small>{context}</small>
    </div>)}</dl>
    <div className="dashboard-grid">
      <Panel title="Investigation ledger" icon={Terminal}>
        {q.isPending && <Loading />}
        {q.data?.recent.length === 0 && <Empty><Terminal size={25} /><strong>No investigations yet</strong>
          <span>Start with a synthetic Checkout incident to see how a failed repair is recorded.</span>
          <Link to="/workbench?scenario=checkout&guide=1">Start Checkout <ArrowRight size={15} /></Link>
        </Empty>}
        {q.data?.recent.map((item) => <Link className="table-row" key={item.id} to={`/workbench/${item.id}`}>
          <span className="ledger-name"><span className={`status-dot ${item.resolved ? 'green' : 'amber'}`} /><span><strong>{item.service}</strong>
            <small>{dateTime(item.created_at)}{item.scenario && ' · Synthetic'}</small></span></span>
          <Pill tone={item.resolved ? 'success' : 'neutral'}>{item.resolved ? 'Verified' : 'Open'}</Pill><ArrowUpRight size={15} />
        </Link>)}
      </Panel>
      <Panel title="Verification activity" icon={Activity}>
        {q.data?.activity.length ? <Suspense fallback={<Loading text="Loading verification chart…" />}><ActivityChart data={q.data.activity} /></Suspense>
          : <Empty><Activity size={25} />Activity appears after the first verification.</Empty>}
        {q.data?.services.length ? <>
          <div className="section-label"><h3>Services observed</h3></div>
          {q.data.services.map((service) => <div className="service-row" key={service.service}><span>{service.service}</span><small>{service.resolved}/{service.total} verified</small></div>)}
        </> : null}
      </Panel>
    </div>
    <div className="dashboard-shortcuts">
      <Link to="/workbench?scenario=checkout&guide=1"><FlaskConical size={23} /><span><strong>Guided incident</strong><small>Run two verified repairs against Checkout.</small></span><ArrowRight size={17} /></Link>
      <Link to="/memory"><Database size={23} /><span><strong>Explore retained evidence</strong><small>Trace Hindsight records to their source incidents.</small></span><ArrowRight size={17} /></Link>
    </div>
  </>
}
