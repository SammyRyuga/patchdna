import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Database, FlaskConical, GitCompareArrows, Play } from 'lucide-react'
import { api, dateTime, labelRepair } from '../api'
import type { Comparison, Sample, Scenario } from '../api'
import { DiagnosisView, Empty, ErrorBox, Header, Loading, Panel, Pill, VerificationView } from '../ui'

export function Compare() {
  const [scenario, select] = useState<Scenario>('billing')
  const client = useQueryClient()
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
  const [before, after] = result?.branches || []
  const b = before?.run.diagnosis?.proposed_repair
  const a = after?.run.diagnosis?.proposed_repair
  const difference = a && b ? a === b ? `Both runs proposed ${labelRepair(a)}.` : `Proposed repair changed from ${labelRepair(b)} to ${labelRepair(a)}.` : 'Both diagnoses are required to compare repair decisions.'
  return <>
    <Header title="Before / after" description="Compare the same incident with and without historical evidence." />
    <Panel title="Controlled comparison" icon={FlaskConical}>
      <form className="actions-row" onSubmit={(event) => { event.preventDefault(); run.mutate() }}>
        <label>Scenario<select value={scenario} onChange={(event) => select(event.target.value as Scenario)} disabled={run.isPending}>
          {samples.data?.map((sample) => <option key={sample.id} value={sample.id}>{sample.label}</option>)}</select></label>
        <button className="button primary" disabled={run.isPending || !samples.isSuccess}><Play size={16} />{run.isPending ? 'Running both investigations…' : 'Run comparison'}</button>
      </form>
      <p className="muted">Same model, incident, prompt, and verifier. The Hindsight branch recalls checkout history. Comparison runs leave that history intact.</p>
      <ErrorBox error={run.error || previous.error || samples.error} />
    </Panel>
    {run.isPending && <Loading text="Running live reasoning for the baseline and Hindsight branches…" />}
    {!result && !run.isPending && <Empty><GitCompareArrows size={27} />Run a comparison after retaining checkout outcomes.</Empty>}
    {result && <><div className="comparison-summary">
      <div><Pill tone="accent">Synthetic</Pill> <strong>{result.incident.service}</strong> <small>{dateTime(result.created_at)}</small></div>
      <p>{difference} {after?.run.memory_state === 'degraded' && 'Hindsight recall was degraded in this run.'}</p>
    </div><div className="compare-grid">{result.branches.map(({ run: branch, attempt }) =>
      <Panel key={branch.id} title={branch.memory ? 'With Hindsight' : 'Without memory'} icon={branch.memory ? Database : GitCompareArrows}>
        <DiagnosisView run={branch} />
        <div className="section-label"><h3>Verification</h3><Pill>{attempt ? '1 attempt' : '0 attempts'}</Pill></div>
        {attempt ? <VerificationView attempt={attempt} /> : <p className="muted">No executable repair was proposed.</p>}
      </Panel>)}</div></>}
  </>
}
