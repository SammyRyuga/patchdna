import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BrainCircuit, CirclePlus, FileUp, FlaskConical, Play, Terminal } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, dateTime, labelRepair } from '../api'
import type { Attempt, Incident, Input, Repair, Run, Sample, Status } from '../api'
import { DiagnosisView, Empty, ErrorBox, Header, Loading, Panel, Pill, VerificationView } from '../ui'

const blank: Input = { service: '', environment: '', context: '', logs: '' }
const allowed: Repair[] = ['increase_pool', 'restore_cleanup', 'bound_concurrency']

export function Workbench({ status }: { status?: Status }) {
  const { incidentId } = useParams()
  const [params] = useSearchParams()
  return <Investigation key={incidentId || params.get('scenario') || 'new'} incidentId={incidentId} suggested={params.get('scenario')} status={status} />
}

function Investigation({ incidentId, suggested, status }: { incidentId?: string; suggested: string | null; status?: Status }) {
  const navigate = useNavigate()
  const cache = useQueryClient()
  const [input, setInput] = useState(blank)
  const [selected, setSelected] = useState(suggested || '')
  const [withMemory, setMemory] = useState(true)
  const [runChoice, selectRun] = useState('')
  const [repairChoice, selectRepair] = useState('')
  const [notice, setNotice] = useState('')
  const [fileError, setFileError] = useState('')
  const samples = useQuery({ queryKey: ['samples'], queryFn: () => api<Sample[]>('/demo/scenarios') })
  const item = useQuery({ queryKey: ['incident', incidentId], queryFn: () => api<Incident>(`/incidents/${incidentId}`), enabled: !!incidentId })
  const sample = samples.data?.find((option) => option.id === selected)
  const run = item.data?.runs?.find((entry) => entry.id === runChoice) || item.data?.runs?.[0]
  const attempts = useQuery({ queryKey: ['attempts', run?.id], queryFn: () => api<Attempt[]>(`/runs/${run?.id}/attempts`), enabled: !!run })
  const invalidate = () => {
    void cache.invalidateQueries({ queryKey: ['incident', incidentId] })
    void cache.invalidateQueries({ queryKey: ['dashboard'] })
  }
  const create = useMutation({
    mutationFn: () => selected ? api<Incident>('/demo/seed', { scenario: selected }) : api<Incident>('/incidents', input),
    onSuccess: (created) => { invalidate(); navigate(`/workbench/${created.id}`) },
  })
  const analyze = useMutation({
    mutationFn: () => api<Run>(`/incidents/${incidentId}/analyze`, { memory: withMemory }),
    onSuccess: (result) => {
      cache.setQueryData<Incident>(['incident', incidentId], (old) => old && ({ ...old, runs: [result, ...(old.runs || [])] }))
      invalidate(); selectRun(result.id); selectRepair('')
      setNotice(result.diagnosis ? 'Investigation recorded.' : 'Investigation recorded with provider warnings.')
    },
  })
  const verify = useMutation({
    mutationFn: (repair: Repair) => api<Attempt>(`/runs/${run?.id}/verify`, { repair }),
    onSuccess: (result) => {
      void cache.invalidateQueries({ queryKey: ['attempts', run?.id] })
      void cache.invalidateQueries({ queryKey: ['status'] })
      void cache.invalidateQueries({ queryKey: ['memories'] })
      invalidate()
      setNotice(result.retention === 'saved' ? 'Verification recorded in Hindsight.' : 'Verification recorded locally.')
    },
  })
  const update = (key: keyof Input, value: string) => { setSelected(''); setInput({ ...input, [key]: value }) }
  const upload = async (file?: File) => {
    if (!file) return
    if (file.size > 64_000) { setFileError('Choose a text log under 64 KB.'); return }
    try {
      const logs = await file.text()
      if (logs.includes('\0') || logs.length > 16_000) throw new Error()
      update('logs', logs); setFileError('')
    } catch { setFileError('Choose a text log with at most 16,000 characters.') }
  }
  const repair = (repairChoice || run?.diagnosis?.proposed_repair || '') as Repair
  const fields = item.data || sample || input
  const draftLocked = !!incidentId || !!selected
  return <>
    <Header title="Incident workbench" description="Run a fresh investigation and inspect the evidence behind each repair.">
      {incidentId && <Link className="button secondary" to="/workbench"><CirclePlus size={17} />New incident</Link>}
    </Header>
    {notice && <div className="toast" role="status">{notice}<button className="text-button" onClick={() => setNotice('')}>Dismiss</button></div>}
    <ErrorBox error={item.error || samples.error} retry={() => { if (incidentId) void item.refetch(); void samples.refetch() }} />
    <div className="workbench-grid">
      <Panel title="Incident input" icon={Terminal}>
        {item.isPending && incidentId ? <Loading /> : <form onSubmit={(event) => { event.preventDefault(); create.mutate() }}>
          {!incidentId && <label>Scenario<select value={selected} onChange={(event) => setSelected(event.target.value)} required={status?.demo_only}>
            <option value="">{status?.demo_only ? 'Select a synthetic scenario' : 'Custom incident'}</option>
            {samples.data?.map((option) => <option value={option.id} key={option.id}>{option.label}</option>)}</select></label>}
          {item.data && <div className="record-heading"><Pill tone={item.data.scenario ? 'accent' : 'neutral'}>{item.data.scenario ? 'Synthetic incident' : 'Workspace incident'}</Pill><small>{dateTime(item.data.created_at)}</small></div>}
          <div className="fields"><label>Service<input required maxLength={100} value={fields.service} readOnly={draftLocked} onChange={(event) => update('service', event.target.value)} /></label>
            <label>Environment<input required maxLength={100} value={fields.environment} readOnly={draftLocked} onChange={(event) => update('environment', event.target.value)} /></label></div>
          <label>Environment context<textarea rows={2} maxLength={1000} value={fields.context} readOnly={draftLocked} onChange={(event) => update('context', event.target.value)} /></label>
          <label>Incident logs<textarea required maxLength={16000} placeholder="Paste the relevant error and request trace" rows={10}
            value={fields.logs} readOnly={draftLocked} onChange={(event) => update('logs', event.target.value)} /></label>
          {!draftLocked && !status?.demo_only && <><label className="file"><FileUp size={17} />Upload text log<input aria-label="Upload text log" type="file" accept=".log,.txt,.json,text/plain" onChange={(event) => void upload(event.target.files?.[0])} /></label>
            <p className="muted">Remove secrets and personal data before sending logs to Groq.</p></>}
          {!incidentId && <button className="button primary" disabled={create.isPending || (!!selected && !sample) || (!!status?.demo_only && !selected)}><CirclePlus size={17} />{create.isPending ? 'Creating…' : 'Create incident'}</button>}
          <ErrorBox error={fileError || create.error} />
        </form>}
        {item.data && <div className="actions-row"><label className="checkbox"><input type="checkbox" checked={withMemory} onChange={(event) => setMemory(event.target.checked)} />Use Hindsight memory</label>
          <button className="button primary" disabled={analyze.isPending} onClick={() => analyze.mutate()}><Play size={16} />{analyze.isPending ? 'Analyzing…' : 'Start analysis'}</button></div>}
      </Panel>
      <Panel title="Investigation results" icon={BrainCircuit}>
        {status && <div className="record-heading">
          <Pill>{status.groq === 'configured' ? 'Groq key configured' : 'Groq setup required'}</Pill>
          {status.demo_only && <Pill tone="accent">Synthetic demo</Pill>}
        </div>}
        {analyze.isPending && <Loading text={withMemory ? 'Recalling history and requesting a diagnosis…' : 'Requesting a diagnosis…'} />}
        <ErrorBox error={analyze.error} retry={() => analyze.mutate()} />
        {!run && !analyze.isPending && <Empty><BrainCircuit size={29} />Create an incident and start analysis to see the diagnosis and verification tools.</Empty>}
        {run && <>
          {(item.data?.runs?.length || 0) > 1 && <label>Investigation run<select value={run.id} disabled={verify.isPending} onChange={(event) => { selectRun(event.target.value); selectRepair('') }}>
            {item.data?.runs?.map((entry) => <option key={entry.id} value={entry.id}>{dateTime(entry.created_at)} · {entry.memory ? 'With memory' : 'Without memory'}</option>)}</select></label>}
          <DiagnosisView run={run} />
          {item.data?.scenario && <>
            <div className="section-label"><h3><FlaskConical size={18} />Deterministic verification</h3><Pill>Synthetic</Pill></div>
            <form className="actions-row" onSubmit={(event) => { event.preventDefault(); if (allowed.includes(repair)) verify.mutate(repair) }}>
              <label>Repair to test<select value={allowed.includes(repair) ? repair : ''} onChange={(event) => selectRepair(event.target.value)}>
                <option value="">Choose a repair</option>{allowed.map((option) => <option key={option} value={option}>{labelRepair(option)}</option>)}</select></label>
              <button className="button secondary" disabled={!allowed.includes(repair) || verify.isPending}><Play size={16} />{verify.isPending ? 'Testing and saving…' : 'Run verification'}</button>
            </form>
            <ErrorBox error={verify.error || attempts.error} />
            {attempts.data?.map((attempt) => <VerificationView key={attempt.id} attempt={attempt} retry={() => { if (!verify.isPending) verify.mutate(attempt.experience.verification.repair) }} />)}
          </>}
        </>}
      </Panel>
    </div>
  </>
}
