import { AlertCircle, ArrowUpRight, Check, ChevronRight, CircleDashed, FlaskConical, TriangleAlert } from 'lucide-react'
import type { ComponentType, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { dateTime, labelRepair } from './api'
import type { Attempt, Memory, Run } from './api'

export function Header({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return <header className="page-header"><div><h1>{title}</h1><p>{description}</p></div>{children}</header>
}
export function Panel({ title, icon: Icon, children }: { title: string; icon?: ComponentType<{size?: number}>; children: ReactNode }) {
  return <section className="panel"><h2>{Icon && <Icon size={19} />}{title}</h2>{children}</section>
}
export function ErrorBox({ error, retry }: { error: unknown; retry?: () => void }) {
  if (!error) return null
  return <div className="notice error" role="alert"><AlertCircle size={18} /><div>{error instanceof Error ? error.message : String(error)}
    {retry && <button className="text-button" onClick={retry}>Retry</button>}</div></div>
}
export function Loading({ text = 'Loading…' }: { text?: string }) {
  return <div className="empty" role="status"><CircleDashed className="spin" size={22} />{text}</div>
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}
export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={`pill ${tone}`}>{children}</span>
}
export function MemoryRecord({ record, use }: { record: Memory; use?: string }) {
  const m = record.metadata
  return <details className="memory-record">
    <summary><ChevronRight size={16} /><span><strong>{m.service || 'Hindsight record'}</strong><small>{labelRepair(m.repair || record.id)}</small></span>
      <Pill tone={m.outcome === 'passed' ? 'success' : m.outcome === 'failed' ? 'danger' : 'neutral'}>{m.outcome || 'Retained'}</Pill></summary>
    <div className="memory-body">
      {use && <Pill tone="accent">{use}</Pill>}
      {record.relevance && <p><strong>Context fit:</strong> {record.relevance}</p>}
      <dl><dt>Document</dt><dd>{record.id}</dd>
        {m.incident_id && <><dt>Incident</dt><dd><Link to={`/workbench/${m.incident_id}`}>{m.incident_id}<ArrowUpRight size={12} /></Link></dd></>}
        <dt>Environment</dt><dd>{m.environment || 'Unavailable'}</dd>
        <dt>Mechanism</dt><dd>{m.fingerprint?.replaceAll('_', ' ') || 'Unavailable'}</dd>
        {(m.recorded_at || record.created_at) && <><dt>Recorded</dt><dd>{dateTime(m.recorded_at || record.created_at!)}</dd></>}
        {m.test && <><dt>Test</dt><dd>{m.test}</dd></>}</dl>
      {m.evidence && <pre>{m.evidence}</pre>}
      {record.facts.map((fact) => <blockquote key={fact.id}>{fact.text}<small>Hindsight fact · {fact.id}</small></blockquote>)}
    </div>
  </details>
}
export function DiagnosisView({ run }: { run: Run }) {
  const d = run.diagnosis
  return <>
    {run.warning && <div className="notice warning"><TriangleAlert size={17} /><span>{run.warning}</span></div>}
    {d ? <div className="diagnosis">
      <div className="result-head"><h3>{d.likely_cause}</h3><Pill tone="accent">{d.confidence} confidence</Pill></div>
      <p>{d.summary}</p>
      <div className="recommendation"><small>Proposed repair</small><strong>{labelRepair(d.proposed_repair)}</strong><p>{d.rationale}</p></div>
      <p className="muted"><strong>Uncertainty:</strong> {d.uncertainty}</p>
    </div> : <p className="muted">AI diagnosis unavailable. Synthetic repairs can be tested manually.</p>}
    <div className="section-label"><h3>Historical evidence</h3><Pill tone={run.memory_state === 'recalled' ? 'accent' : 'neutral'}>{run.memory_state === 'recalled' ? 'Hindsight' : run.memory_state}</Pill></div>
    {run.evidence.length === 0 && <p className="muted">{run.memory_state === 'disabled' ? 'Historical evidence was withheld.' : run.memory_state === 'degraded' ? 'Recall could not complete.' : 'No matching experience was returned.'}</p>}
    {run.evidence.map((record) => <MemoryRecord key={record.id} record={record}
      use={d?.supporting_memory_ids.includes(record.id) ? 'Cited in recommendation' : d?.caution_memory_ids.includes(record.id) ? 'Cited as a caution' : 'Retrieved · uncited'} />)}
  </>
}
export function VerificationView({ attempt, retry }: { attempt: Attempt; retry?: () => void }) {
  const v = attempt.experience.verification
  return <article className="verification">
    <div className="result-head"><strong>{labelRepair(v.repair)}</strong>
      <Pill tone={v.passed ? 'success' : 'danger'}>{v.passed ? <Check size={13} /> : <AlertCircle size={13} />}{v.passed ? 'Passed' : 'Failed'}</Pill></div>
    <p className="mono">{v.processed} served · {v.rejected} rejected · {v.open_after_drain} still checked out</p>
    <details><summary><FlaskConical size={15} />{v.test}</summary><pre>{v.evidence.join('\n')}</pre></details>
    <div className="retention">
      <Pill tone={attempt.retention === 'saved' ? 'accent' : attempt.retention === 'failed' ? 'danger' : 'neutral'}>{
        {saved: 'Retained in Hindsight', failed: 'Retention failed', pending: 'Retention pending', disabled: 'Retention disabled'}[attempt.retention]
      }</Pill>
      {attempt.retention === 'saved' && <span className="mono record-id">{attempt.id}</span>}
      {retry && ['pending', 'failed'].includes(attempt.retention) && <button className="text-button" onClick={retry}>Retry retention</button>}
    </div>
    {attempt.retention_error && <ErrorBox error={attempt.retention_error} />}
  </article>
}
