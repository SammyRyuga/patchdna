import { AlertCircle, ArrowUpRight, Check, ChevronRight, CircleDashed, FlaskConical, TriangleAlert } from 'lucide-react'
import type { ComponentType, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { dateTime, labelRepair } from './api'
import type { Attempt, Memory, Run } from './api'

export function Header({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return <header className="page-header"><div><h1>{title}</h1><p>{description}</p></div>{children}</header>
}

export function Panel({ title, icon: Icon, children, className = '' }: {
  title: string; icon?: ComponentType<{ size?: number }>; children: ReactNode; className?: string
}) {
  return <section className={`panel ${className}`}><div className="panel-head"><h2>{Icon && <Icon size={17} />}{title}</h2></div>
    <div className="panel-content">{children}</div>
  </section>
}

export function ErrorBox({ error, retry }: { error: unknown; retry?: () => void }) {
  if (!error) return null
  return <div className="notice error" role="alert"><AlertCircle size={17} />
    <div>{error instanceof Error ? error.message : String(error)}</div>
    {retry && <button type="button" className="text-button" onClick={retry}>Retry</button>}
  </div>
}

export function Loading({ text = 'Loading…' }: { text?: string }) {
  return <div className="empty" role="status"><CircleDashed className="spin" size={21} />{text}</div>
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}
export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={`pill ${tone}`}>{children}</span>
}

export function outcomeTone(outcome?: string) {
  return outcome === 'passed' ? 'success' : outcome === 'failed' ? 'danger' : 'neutral'
}

export function MemoryDetail({ record, use }: { record: Memory; use?: string }) {
  const m = record.metadata
  const recorded = m.recorded_at || record.created_at
  return <div className="memory-detail">
    {use && <Pill tone="accent">{use}</Pill>}
    {record.relevance && <p className="memory-context"><strong>Context fit</strong> {record.relevance}</p>}
    <dl className="detail-list"><dt>Document</dt><dd>{record.id}</dd>
      {m.incident_id && <><dt>Source incident</dt><dd><Link to={`/workbench/${m.incident_id}`}>{m.incident_id}<ArrowUpRight size={12} /></Link></dd></>}
      {m.environment && <><dt>Environment</dt><dd>{m.environment}</dd></>}
      {m.fingerprint && <><dt>Mechanism</dt><dd>{m.fingerprint.replaceAll('_', ' ')}</dd></>}
      {recorded && <><dt>Recorded</dt><dd>{dateTime(recorded)}</dd></>}
      {m.test && <><dt>Test</dt><dd>{m.test}</dd></>}
    </dl>
    {m.evidence && <><h4 className="detail-title">Verification evidence</h4><pre className="trace">{m.evidence}</pre></>}
    {record.facts.length > 0 && <h4 className="detail-title">Retrieved facts</h4>}
    {record.facts.map((fact) => <blockquote key={fact.id}>{fact.text}<small>Hindsight fact · {fact.id}</small></blockquote>)}
  </div>
}

function MemoryRecord({ record, use }: { record: Memory; use: string }) {
  const m = record.metadata
  return <details className="memory-record">
    <summary><ChevronRight size={16} />
      <span><strong>{labelRepair(m.repair || 'Hindsight record')}</strong><small>{m.service || record.id} · {use}</small></span>
      <Pill tone={outcomeTone(m.outcome)}>{m.outcome || 'Retained'}</Pill>
    </summary>
    <MemoryDetail record={record} use={use} />
  </details>
}

export function RunEvidence({ run }: { run: Run }) {
  const d = run.diagnosis
  return <div className="run-evidence">
    <div className="section-label"><h3>Historical evidence</h3><Pill tone={run.memory_state === 'recalled' ? 'accent' : 'neutral'}>
      {run.memory_state === 'recalled' ? 'Hindsight' : run.memory_state === 'disabled' ? 'Memory disabled' : 'Recall unavailable'}
    </Pill></div>
    {run.evidence.length === 0 && <p className="muted">{run.memory_state === 'disabled' ? 'Historical evidence was withheld for this run.' : run.memory_state === 'degraded' ? 'Recall could not complete.' : 'Hindsight returned no matching experiences.'}</p>}
    {run.evidence.map((record) => <MemoryRecord key={record.id} record={record}
      use={d?.supporting_memory_ids.includes(record.id) ? 'Cited in recommendation' : d?.caution_memory_ids.includes(record.id) ? 'Cited as a caution' : 'Retrieved · uncited'} />)}
  </div>
}

export function DiagnosisView({ run, includeEvidence = true, showRepair = true }: { run: Run; includeEvidence?: boolean; showRepair?: boolean }) {
  const d = run.diagnosis
  return <>
    {run.warning && <div className="notice warning" role="status"><TriangleAlert size={17} /><span>{run.warning}</span></div>}
    {d ? <div className="diagnosis">
      <div className="result-head"><h3>{d.likely_cause}</h3><Pill tone="accent">{d.confidence} confidence</Pill></div>
      <p>{d.summary}</p>
      {showRepair ? <div className="recommendation"><small>Proposed repair</small><strong>{labelRepair(d.proposed_repair)}</strong><p>{d.rationale}</p></div> : <p className="muted"><strong>Reasoning</strong> {d.rationale}</p>}
      <p className="muted"><strong>Uncertainty</strong> {d.uncertainty}</p>
    </div> : <p className="muted">AI diagnosis unavailable. Synthetic repairs can be tested manually.</p>}
    {includeEvidence && <RunEvidence run={run} />}
  </>
}

export function VerificationView({ attempt, retry }: { attempt: Attempt; retry?: () => void }) {
  const v = attempt.experience.verification
  return <article className="verification">
    <div className="result-head"><strong>{labelRepair(v.repair)}</strong>
      <Pill tone={v.passed ? 'success' : 'danger'}>{v.passed ? <Check size={13} /> : <AlertCircle size={13} />}{v.passed ? 'Passed' : 'Failed'}</Pill></div>
    <p className="mono verification-counts">{v.processed} served · {v.rejected} rejected · {v.open_after_drain} still checked out</p>
    <details><summary><FlaskConical size={15} />{v.test}</summary><pre className="trace">{v.evidence.join('\n')}</pre></details>
    <div className="retention">
      <Pill tone={attempt.retention === 'saved' ? 'accent' : attempt.retention === 'failed' ? 'danger' : 'neutral'}>{
        {saved: 'Retained in Hindsight', failed: 'Retention failed', pending: 'Retention pending', disabled: 'Retention disabled'}[attempt.retention]
      }</Pill>
      {attempt.retention === 'saved' && <span className="mono record-id">{attempt.id}</span>}
      {retry && ['pending', 'failed'].includes(attempt.retention) && <button type="button" className="text-button" onClick={retry}>Retry retention</button>}
    </div>
    {attempt.retention_error && <ErrorBox error={attempt.retention_error} />}
  </article>
}
