import { useQuery } from '@tanstack/react-query'
import { Activity, ArrowRight, ArrowUpRight, CheckCircle2, Database, FlaskConical, GitCompareArrows, Layers3, Terminal, XCircle } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { api, dateTime } from '../api'
import type { DashboardData, Status } from '../api'
import { Empty, ErrorBox, Header, Loading, Panel, Pill } from '../ui'

const ActivityChart = lazy(() => import('./ActivityChart'))

export function Dashboard({ status }: { status?: Status }) {
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api<DashboardData>('/dashboard') })
  const stats = [
    { label: 'Total incidents', count: q.data?.total, Icon: Layers3, tone: 'blue' },
    { label: 'Verified resolutions', count: q.data?.resolved, Icon: CheckCircle2, tone: 'green' },
    { label: 'Failed repairs', count: q.data?.failed, Icon: XCircle, tone: 'red' },
    { label: 'Hindsight documents', count: status?.memory_count, Icon: Database, tone: 'violet' },
  ]
  return <>
    <Header title="Incident overview" description="Investigate failures and carry verified repair outcomes into the next incident.">
      <Link className="button primary" to="/workbench"><Terminal size={17} />Analyze an incident<ArrowUpRight size={16} /></Link>
    </Header>
    <section className="mission">
      <div><div className="mission-tag"><FlaskConical size={15} /> Guided demo</div>
        <h2>The AI that remembers<br className="hero-break" /> the fixes that failed.</h2>
        <p>Reproduce a connection leak, verify two repairs, then investigate a fresh incident with the resulting Hindsight evidence.</p>
        <Link className="button mission-action" to="/workbench?scenario=checkout">Open checkout scenario<ArrowRight size={17} /></Link>
      </div>
      <ol className="flow">
        <li><span className="flow-icon red"><XCircle size={20} /></span><div><strong>Verify a failed repair</strong><small>Checkout API · Pool capacity</small></div></li>
        <li><span className="flow-icon violet"><Database size={19} /></span><div><strong>Retain the evidence</strong><small>Hindsight · Verified outcome</small></div></li>
        <li><span className="flow-icon blue"><GitCompareArrows size={19} /></span><div><strong>Test a fresh investigation</strong><small>Billing worker · Similar symptoms</small></div></li>
      </ol>
    </section>
    <ErrorBox error={q.error} retry={() => void q.refetch()} />
    <div className="stats">{stats.map(({ label, count, Icon, tone }) => <div className="stat" key={label}>
      <span className={`flow-icon ${tone}`}><Icon size={19} /></span><div><small>{label}</small><strong>{count ?? '—'}</strong></div>
    </div>)}</div>
    <div className="dashboard-grid">
      <Panel title="Recent investigations" icon={Terminal}>
        {q.isPending && <Loading />}
        {q.data?.recent.length === 0 && <Empty><Terminal size={25} /><span>No investigations yet. Start with a guided scenario.</span></Empty>}
        {q.data?.recent.map((item) => <Link className="table-row" key={item.id} to={`/workbench/${item.id}`}>
          <span><strong>{item.service}</strong><small>{dateTime(item.created_at)}{item.scenario && ' · Synthetic'}</small></span>
          <Pill tone={item.resolved ? 'success' : 'neutral'}>{item.resolved ? 'Verified' : 'Open'}</Pill><ArrowUpRight size={15} />
        </Link>)}
      </Panel>
      <Panel title="Verification activity" icon={Activity}>
        {q.data?.activity.length ? <Suspense fallback={<Loading text="Loading verification chart…" />}><ActivityChart data={q.data.activity} /></Suspense>
          : <Empty><Activity size={25} />Activity appears when a verification is executed.</Empty>}
        <div className="section-label"><h3>Services observed</h3></div>
        {q.data?.services?.length ? q.data.services.map((item) => <div className="service-row" key={item.service}><span>{item.service}</span><small>{item.resolved}/{item.total} verified</small></div>)
          : <p className="muted">No services in the incident log.</p>}
      </Panel>
    </div>
  </>
}
