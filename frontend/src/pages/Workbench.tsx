import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, BrainCircuit, Check, CirclePlus, FileUp, FlaskConical, Play, Terminal } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, dateTime, labelRepair } from '../api'
import type { Attempt, Incident, Input, Repair, Run, Sample } from '../api'
import { useSystemStatus } from '../Console'
import { DiagnosisView, Empty, ErrorBox, Header, Loading, Panel, Pill, RunEvidence, VerificationView } from '../ui'

const blank: Input = { service: '', environment: '', context: '', logs: '' }
const allowed: Repair[] = ['increase_pool', 'restore_cleanup', 'bound_concurrency']
const tabs = ['Diagnosis', 'Evidence', 'Verification'] as const
type Tab = typeof tabs[number]

function Guide({ stage, billing, onRepair }: { stage: number; billing: boolean; onRepair: (repair: Repair) => void }) {
  const steps = ['Open Checkout', 'Analyze the failure', 'Test both repairs', 'Investigate Billing']
  const notes = [
    'Create the Checkout incident to load its synthetic log and pool context.',
    'Start analysis to open the investigation. The synthetic verifier works when reasoning providers are unavailable.',
    'Test increased capacity, then test connection cleanup. Inspect the open connections and retention status in each result.',
    billing ? 'Start a fresh investigation with memory enabled. Inspect the recalled evidence, then run the comparison.' : 'Open Billing to see whether a later investigation can use the earlier Checkout outcomes.',
  ]
  return <aside className="guide-rail" aria-label="Guided Checkout and Billing experiment">
    <div className="guide-top"><strong><FlaskConical size={17} /> Guided incident</strong><Pill tone="accent">Synthetic demo</Pill></div>
    <ol>{steps.map((entry, index) => <li key={entry} data-state={stage === index ? 'current' : stage > index ? 'done' : 'upcoming'}
      aria-current={stage === index ? 'step' : undefined}>
      <span className="guide-index">{stage > index ? <Check size={13} /> : index + 1}</span><span>{entry}</span>
    </li>)}</ol>
    <div className="guide-detail"><p>{notes[stage]}</p>
      {stage === 2 && <div className="guide-actions">
        <button className="text-button" type="button" onClick={() => onRepair('increase_pool')}>Select capacity increase</button>
        <button className="text-button" type="button" onClick={() => onRepair('restore_cleanup')}>Select cleanup</button>
      </div>}
      {stage === 3 && <Link to={billing ? '/compare' : '/workbench?scenario=billing&guide=1'}>
        {billing ? 'Open the comparison' : 'Open Billing'} <ArrowRight size={15} />
      </Link>}
    </div>
  </aside>
}

export function Workbench() {
  const { incidentId } = useParams()
  const [params] = useSearchParams()
  const suggested = params.get('scenario')
  return <Investigation key={incidentId || suggested || 'new'} incidentId={incidentId} suggested={suggested} guided={params.get('guide') === '1'} />
}

function Investigation({ incidentId, suggested, guided }: { incidentId?: string; suggested: string | null; guided: boolean }) {
  const navigate = useNavigate()
  const cache = useQueryClient()
  const { data: status } = useSystemStatus()
  const [input, setInput] = useState(blank)
  const [selected, setSelected] = useState(suggested || '')
  const [withMemory, setMemory] = useState(true)
  const [runChoice, selectRun] = useState('')
  const [repairChoice, selectRepair] = useState('')
  const [tab, setTab] = useState<Tab>('Diagnosis')
  const [notice, setNotice] = useState('')
  const [fileError, setFileError] = useState('')
  const samples = useQuery({ queryKey: ['samples'], queryFn: () => api<Sample[]>('/demo/scenarios') })
  const item = useQuery({ queryKey: ['incident', incidentId], queryFn: () => api<Incident>(`/incidents/${incidentId}`), enabled: !!incidentId })
  const sample = samples.data?.find((option) => option.id === selected)
  const run = item.data?.runs?.find((entry) => entry.id === runChoice) || item.data?.runs?.[0]
  const attempts = useQuery({ queryKey: ['attempts', run?.id], queryFn: () => api<Attempt[]>(`/runs/${run?.id}/attempts`), enabled: !!run })

  const refreshIncident = () => {
    void cache.invalidateQueries({ queryKey: ['incident', incidentId] })
    void cache.invalidateQueries({ queryKey: ['dashboard'] })
  }
  const create = useMutation({
    mutationFn: () => selected ? api<Incident>('/demo/seed', { scenario: selected }) : api<Incident>('/incidents', input),
    onSuccess: (created) => {
      cache.setQueryData(['incident', created.id], created)
      refreshIncident()
      navigate(`/workbench/${created.id}${guided ? '?guide=1' : ''}`)
    },
  })
  const analyze = useMutation({
    mutationFn: () => api<Run>(`/incidents/${incidentId}/analyze`, { memory: withMemory }),
    onSuccess: (result) => {
      cache.setQueryData<Incident>(['incident', incidentId], (old) => old && ({ ...old, runs: [result, ...(old.runs ?? [])] }))
      refreshIncident()
      selectRun(result.id)
      selectRepair('')
      setTab(guided && !result.diagnosis && item.data?.scenario === 'checkout' ? 'Verification' : 'Diagnosis')
      setNotice(result.diagnosis ? 'Investigation recorded.' : 'Investigation recorded with provider warnings.')
    },
  })
  const verify = useMutation({
    mutationFn: (repair: Repair) => api<Attempt>(`/runs/${run?.id}/verify`, { repair }),
    onSuccess: (result) => {
      cache.setQueryData<Attempt[]>(['attempts', run?.id], (old = []) => {
        return old.some((attempt) => attempt.id === result.id)
          ? old.map((attempt) => attempt.id === result.id ? result : attempt)
          : [...old, result]
      })
      void cache.invalidateQueries({ queryKey: ['attempts', run?.id] })
      void cache.invalidateQueries({ queryKey: ['status'] })
      void cache.invalidateQueries({ queryKey: ['memories'] })
      refreshIncident()
      setNotice(result.retention === 'saved' ? 'Verification recorded in Hindsight.' : 'Verification recorded locally.')
    },
  })
  const update = (key: keyof Input, value: string) => {
    setSelected('')
    setInput({ ...input, [key]: value })
  }
  const upload = async (file?: File) => {
    if (!file) return
    if (file.size > 64_000) { setFileError('Choose a text log under 64 KB.'); return }
    try {
      const logs = await file.text()
      if (logs.includes('\0') || logs.length > 16_000) throw new Error()
      update('logs', logs)
      setFileError('')
    } catch { setFileError('Choose a text log with at most 16,000 characters.') }
  }
  const chooseRepair = (repair: Repair) => {
    if (!run) return
    selectRepair(repair)
    setTab('Verification')
  }

  const repair = (repairChoice || run?.diagnosis?.proposed_repair || '') as Repair
  const fields = item.data || sample || input
  const isReadOnly = Boolean(incidentId || selected)
  const activeScenario = item.data?.scenario || selected
  const billing = activeScenario === 'billing'
  const showGuide = guided && (billing || activeScenario === 'checkout' || (!!incidentId && item.isPending))
  const seen = new Set(attempts.data?.map((attempt) => attempt.experience.verification.repair))
  const stage = billing ? 3 : !incidentId ? 0 : !run ? 1 : seen.has('increase_pool') && seen.has('restore_cleanup') ? 3 : 2

  return <>
    <Header title="Incident workbench" description="Examine the signal, trace the diagnosis, and verify a repair against a reproducible incident.">
      {incidentId && <Link className="button secondary" to="/workbench"><CirclePlus size={17} />New incident</Link>}
    </Header>
    {showGuide && <Guide stage={stage} billing={billing} onRepair={chooseRepair} />}
    {notice && <div className="toast" role="status">{notice}<button type="button" className="text-button" onClick={() => setNotice('')}>Dismiss</button></div>}
    <ErrorBox error={item.error || samples.error} retry={() => { if (incidentId) void item.refetch(); else void samples.refetch() }} />

    <div className="workbench-grid">
      <Panel title={incidentId ? 'Incident record' : 'Incident input'} icon={Terminal}>
        {item.isPending && incidentId ? <Loading /> : <form onSubmit={(event) => { event.preventDefault(); if (!incidentId) create.mutate() }}>
          {!incidentId && <label>Scenario<select value={selected} onChange={(event) => setSelected(event.target.value)} required={status?.demo_only}>
            <option value="">{status?.demo_only ? 'Select a synthetic scenario' : 'Custom incident'}</option>
            {samples.data?.map((option) => <option value={option.id} key={option.id}>{option.label}</option>)}</select></label>}
          {item.data && <div className="record-heading">
            <Pill tone={item.data.scenario ? 'accent' : 'neutral'}>{item.data.scenario ? 'Synthetic incident' : 'Workspace incident'}</Pill><small>{dateTime(item.data.created_at)}</small>
          </div>}
          <div className="fields">
            <label>Service<input required maxLength={100} value={fields.service} readOnly={isReadOnly} onChange={(event) => update('service', event.target.value)} /></label>
            <label>Environment<input required maxLength={100} value={fields.environment} readOnly={isReadOnly} onChange={(event) => update('environment', event.target.value)} /></label>
          </div>
          <label>Environment context<textarea rows={2} maxLength={1000} value={fields.context} readOnly={isReadOnly} onChange={(event) => update('context', event.target.value)} /></label>
          <label className="log-label">Incident logs<textarea required maxLength={16000} placeholder="Paste the relevant error and request trace" rows={9}
            value={fields.logs} readOnly={isReadOnly} onChange={(event) => update('logs', event.target.value)} /></label>
          {!isReadOnly && !status?.demo_only && <><label className="file"><FileUp size={17} />Upload text log<input aria-label="Upload text log" type="file" accept=".log,.txt,.json,text/plain" onChange={(event) => void upload(event.target.files?.[0])} /></label>
            <p className="muted">Remove secrets and personal data before sending logs to Groq.</p></>}
          {!incidentId && <button className="button primary" disabled={create.isPending || (!!selected && !sample) || (!!status?.demo_only && !selected)}>
            <CirclePlus size={17} />{create.isPending ? 'Creating…' : 'Create incident'}
          </button>}
          <ErrorBox error={fileError || create.error} />
        </form>}
        {item.data && <div className="actions-row input-actions">
          <label className="checkbox"><input type="checkbox" checked={withMemory} onChange={(event) => setMemory(event.target.checked)} />Use Hindsight memory</label>
          <button className="button primary" type="button" disabled={analyze.isPending || verify.isPending} onClick={() => analyze.mutate()}>
            <Play size={16} />{analyze.isPending ? 'Analyzing…' : 'Start analysis'}
          </button>
        </div>}
      </Panel>
      <Panel title="Investigation results" icon={BrainCircuit} className="investigation-panel">
        {status && <div className="record-heading">
          <Pill>{status.groq === 'configured' ? 'Groq key configured' : 'Groq setup required'}</Pill>
          {status.demo_only && <Pill tone="accent">Synthetic demo</Pill>}
        </div>}
        {analyze.isPending && <Loading text={withMemory ? 'Recalling history and requesting a diagnosis…' : 'Requesting a diagnosis…'} />}
        <ErrorBox error={analyze.error} retry={() => analyze.mutate()} />
        {!run && !analyze.isPending && <Empty><BrainCircuit size={31} /><strong>Ready for a new investigation</strong>
          <span>Create an incident and start analysis to see the diagnosis and verification tools.</span></Empty>}
        {run && <>
          {(item.data?.runs?.length || 0) > 1 && <label>Investigation run<select value={run.id} disabled={verify.isPending} onChange={(event) => { selectRun(event.target.value); selectRepair(''); setTab('Diagnosis') }}>
            {item.data?.runs?.map((entry) => <option key={entry.id} value={entry.id}>{dateTime(entry.created_at)} · {entry.memory ? 'With memory' : 'Without memory'}</option>)}</select></label>}
          <div className="panel-tabs" role="group" aria-label="Investigation results">
            {tabs.filter((name) => name !== 'Verification' || item.data?.scenario).map((name) =>
              <button type="button" key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>
                {name}{name === 'Evidence' && run.evidence.length > 0 && <span>{run.evidence.length}</span>}
                {name === 'Verification' && !!attempts.data?.length && <span>{attempts.data.length}</span>}
              </button>)}
          </div>
          {tab === 'Diagnosis' && <DiagnosisView run={run} includeEvidence={false} />}
          {tab === 'Evidence' && <RunEvidence run={run} />}
          {tab === 'Verification' && item.data?.scenario && <>
            <div className="section-label"><h3><FlaskConical size={17} />Deterministic verification</h3><Pill>Synthetic</Pill></div>
            <form className="actions-row verify-form" onSubmit={(event) => { event.preventDefault(); if (allowed.includes(repair)) verify.mutate(repair) }}>
              <label>Repair to test<select value={allowed.includes(repair) ? repair : ''} onChange={(event) => selectRepair(event.target.value)}>
                <option value="">Choose a repair</option>{allowed.map((option) => <option key={option} value={option}>{labelRepair(option)}</option>)}</select></label>
              <button className="button secondary" disabled={!allowed.includes(repair) || verify.isPending || analyze.isPending}><Play size={16} />{verify.isPending ? 'Testing and saving…' : 'Run verification'}</button>
            </form>
            <ErrorBox error={verify.error || attempts.error} />
            {attempts.isPending && <Loading text="Loading verification records…" />}
            {attempts.data?.length === 0 && <p className="muted">The verification trace will appear here after the first repair test.</p>}
            {attempts.data?.map((attempt) => <VerificationView key={attempt.id} attempt={attempt} retry={() => {
              if (!verify.isPending) verify.mutate(attempt.experience.verification.repair)
            }} />)}
          </>}
        </>}
      </Panel>
    </div>
  </>
}
