import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Database, FlaskConical, GitCompareArrows, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, dateTime, labelRepair } from '../api'
import type { Comparison, Sample, Scenario } from '../api'
import { useSystemStatus } from '../Console'
import { DiagnosisView, ErrorBox, Header, Loading, Panel, Pill, RunEvidence, VerificationView } from '../ui'

function Branch({ summary }: { summary: Comparison['branches'][number] }) {
  const { run, attempt } = summary
  const repair = run.diagnosis?.proposed_repair
  const verification = attempt?.experience.verification
  return <Panel title={run.memory ? 'With Hindsight' : 'Without memory'} icon={run.memory ? Database : GitCompareArrows}
    className={`comparison-lane ${run.memory ? 'augmented' : 'baseline'}`}>
    <div className="lane-verdict">
      <small>Proposed repair</small>
      <strong>{repair ? labelRepair(repair) : 'No proposal available'}</strong>
      <div><Pill tone={verification ? verification.passed ? 'success' : 'danger' : 'neutral'}>
        {verification ? verification.passed ? 'Verified' : 'Failed verification' : 'No verification run'}
      </Pill><span>{run.evidence.length} {run.evidence.length === 1 ? 'experience' : 'experiences'} retrieved</span></div>
    </div>
    <DiagnosisView run={run} includeEvidence={false} showRepair={false} />
    <div className="section-label"><h3>Verification</h3><Pill>{attempt ? '1 attempt' : '0 attempts'}</Pill></div>
    {attempt ? <VerificationView attempt={attempt} /> : <p className="muted">No executable repair was proposed.</p>}
    <RunEvidence run={run} />
  </Panel>
}

export function Compare() {
  const [scenario, select] = useState<Scenario>('billing')
  const client = useQueryClient()
  const { data: status } = useSystemStatus()
  const previous = useQuery({ queryKey: ['comparison'], queryFn: () => api<Comparison | null>('/demo/comparison') })
  const samples = useQuery({ queryKey: ['samples'], queryFn: () => api<Sample[]>('/demo/scenarios') })
  const run = useMutation({
    mutationFn: () => api<Comparison>('/demo/run', { scenario }),
    onSuccess: (result) => {
      client.setQueryData(['comparison'], result)
      void client.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
  const result = previous.data
  const [before, after] = result?.branches ?? []
  const beforeRepair = before?.run.diagnosis?.proposed_repair
  const afterRepair = after?.run.diagnosis?.proposed_repair
  const difference = beforeRepair && afterRepair
    ? beforeRepair === afterRepair
      ? `Both runs proposed ${labelRepair(beforeRepair)}.`
      : `The proposal changed from ${labelRepair(beforeRepair)} to ${labelRepair(afterRepair)}.`
    : 'Both branches need a diagnosis to compare the repair decisions.'
  return <>
    <Header title="Before / after" description="Give two investigations the same incident. Only one can use the evidence from previous repairs." />
    <section className="comparison-control" aria-label="Controlled comparison">
      <div className="comparison-control-copy"><FlaskConical size={22} /><div><h2>Shared incident</h2>
        <p>Same model, incident, prompt, and verifier. Only the Hindsight branch receives Checkout history.</p></div></div>
      <form onSubmit={(event) => { event.preventDefault(); run.mutate() }}>
        <label>Scenario<select value={scenario} onChange={(event) => select(event.target.value as Scenario)} disabled={run.isPending}>
          {samples.data?.map((sample) => <option key={sample.id} value={sample.id}>{sample.label}</option>)}</select></label>
        <button className="button primary" disabled={run.isPending || !samples.isSuccess}><Play size={16} />{run.isPending ? 'Running comparison…' : 'Run comparison'}</button>
      </form>
    </section>
    {status && (status.groq === 'setup_required' || status.hindsight !== 'connected') &&
      <div className="comparison-notice"><span className="status-dot amber" />
        {status.groq === 'setup_required' ? 'Groq setup is required for a diagnosis. ' : ''}
        {status.hindsight !== 'connected' ? 'Hindsight recall is currently unavailable.' : ''}
      </div>}
    <ErrorBox error={run.error || previous.error || samples.error} />
    {run.isPending && <Loading text="Running both investigations against the same incident…" />}
    {previous.isPending && !run.isPending && <Loading text="Loading the latest comparison…" />}
    {result && !run.isPending && <>
      <div className="comparison-summary">
        <div><Pill tone="accent">Synthetic</Pill> <strong>{result.incident.service}</strong> <small>{dateTime(result.created_at)}</small></div>
        <div className="comparison-delta">
          <p>{difference}</p>
          {after?.run.memory_state === 'degraded' && <Pill>Hindsight recall unavailable</Pill>}
          {before && after?.run.memory_state === 'recalled' && <Pill tone="accent">
            {before.run.evidence.length} without memory <ArrowRight size={12} /> {after.run.evidence.length} with Hindsight
          </Pill>}
        </div>
      </div>
      <div className="compare-grid">{result.branches.map((summary) => <Branch key={summary.run.id} summary={summary} />)}</div>
    </>}
    {!result && !run.isPending && !previous.isPending && <>
      <div className="compare-grid">
        <Panel title="Without memory" icon={GitCompareArrows} className="comparison-lane baseline">
          <p className="branch-empty">The baseline receives the current incident and applies the same deterministic verification.</p>
        </Panel>
        <Panel title="With Hindsight" icon={Database} className="comparison-lane augmented">
          <p className="branch-empty">The memory branch can cite past outcomes if Hindsight returns relevant records.</p>
        </Panel>
      </div>
      <div className="compare-follow"><p>Want a prior outcome to compare against?</p><Link to="/workbench?scenario=checkout&guide=1">Verify the Checkout repairs <ArrowRight size={16} /></Link></div>
    </>}
  </>
}
