import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowRight, BookOpen, Database, Link2, Search, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, dateTime, labelRepair } from '../api'
import type { Memory, Reflection } from '../api'
import { Empty, ErrorBox, Header, Loading, MemoryDetail, outcomeTone, Panel, Pill } from '../ui'

type Mode = 'documents' | 'recall' | 'reflect'
interface Results { bank: string; items: Memory[] }
interface Documents extends Results { total: number }

export function Explorer() {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [mode, setMode] = useState<Mode>('documents')
  const [selection, setSelection] = useState('')
  const bank = useQuery({ queryKey: ['memories', page], queryFn: () => api<Documents>(`/memories?offset=${page * 20}`) })
  const recall = useMutation({ mutationFn: (value: string) => api<Results>('/memories/recall', { query: value }) })
  const reflect = useMutation({ mutationFn: (value: string) => api<Reflection>('/memories/reflect', { query: value }) })
  const submitted = query.trim()
  const canSearch = submitted.length >= 3
  const result = mode === 'documents' ? bank.data : recall.data
  const rows = result?.items
  const selected = rows?.find((record) => record.id === selection) ?? rows?.[0]
  const loading = mode === 'documents' ? bank.isPending : mode === 'recall' ? recall.isPending : reflect.isPending
  const error = mode === 'documents' ? bank.error : mode === 'recall' ? recall.error : reflect.error
  const retry = mode === 'documents' ? () => void bank.refetch() : canSearch
    ? () => mode === 'recall' ? recall.mutate(submitted) : reflect.mutate(submitted) : undefined

  const search = (next: 'recall' | 'reflect') => {
    if (!canSearch || recall.isPending || reflect.isPending) return
    setSelection('')
    setMode(next)
    if (next === 'recall') recall.mutate(submitted)
    else reflect.mutate(submitted)
  }
  const choosePage = (next: number) => { setPage(next); setSelection('') }

  return <>
    <Header title="Memory explorer" description="Follow a retained repair from its source incident to the facts Hindsight can recall." />
    <div className="memory-search">
      <form onSubmit={(event) => { event.preventDefault(); search('recall') }}>
        <label htmlFor="memory-query">Ask about a past incident</label>
        <div className="memory-search-field"><Search size={20} /><input id="memory-query" value={query} onChange={(event) => setQuery(event.target.value)}
          required minLength={3} maxLength={1000} placeholder="What failed when Checkout ran out of connections?" /></div>
        <button className="button primary" disabled={!canSearch || recall.isPending || reflect.isPending}>Recall evidence</button>
        <button type="button" className="button secondary" disabled={!canSearch || recall.isPending || reflect.isPending} onClick={() => search('reflect')}>
          <Sparkles size={16} />Reflect
        </button>
      </form>
    </div>
    <div className="library-label">
      <div><Database size={18} /><strong>{mode === 'documents' ? 'Retained documents' : mode === 'recall' ? 'Recalled experiences' : 'Hindsight reflection'}</strong>
        {mode === 'documents' && bank.data && <Pill>{bank.data.total} documents</Pill>}
        {result?.bank && <span className="bank-name">{result.bank}</span>}</div>
      {mode !== 'documents' && <button type="button" className="text-button" onClick={() => { setMode('documents'); setSelection('') }}>Browse retained documents</button>}
    </div>
    <ErrorBox error={error} retry={retry} />
    {loading && <Loading text={mode === 'documents' ? 'Loading the Hindsight bank…' : 'Querying Hindsight…'} />}
    {!loading && mode === 'reflect' && reflect.data &&
      <Panel title="Reflection and sources" icon={Sparkles}>
        <p className="reflection">{reflect.data.text}</p>
        {!!reflect.data.sources.length && <h3 className="detail-title">Referenced facts</h3>}
        {reflect.data.sources.map((fact, i) => <blockquote key={fact.id || i}>{fact.text}<small>{fact.document_id}</small></blockquote>)}
      </Panel>
    }
    {!loading && mode !== 'reflect' && selected && <div className="explorer-grid">
      <div className="memory-list" aria-label="Memory documents">
        {rows?.map((record) => {
          const info = record.metadata
          const recorded = info.recorded_at || record.created_at
          return <button type="button" className="memory-row" aria-pressed={selected.id === record.id} key={record.id} onClick={() => setSelection(record.id)}>
            <span className="memory-row-track"><i className={`status-dot ${info.outcome === 'passed' ? 'green' : info.outcome === 'failed' ? 'red' : ''}`} /></span>
            <span className="memory-row-text"><small>{info.service || 'Hindsight'}{recorded ? ` · ${dateTime(recorded)}` : ''}</small>
              <strong>{labelRepair(info.repair || record.id)}</strong></span>
            <Pill tone={outcomeTone(info.outcome)}>{info.outcome || 'Retained'}</Pill>
          </button>
        })}
        {mode === 'documents' && bank.data && bank.data.total > 20 && <div className="pager">
          <button type="button" className="button secondary" disabled={page === 0} onClick={() => choosePage(page - 1)}>Previous</button>
          <button type="button" className="button secondary" disabled={(page + 1) * 20 >= bank.data.total} onClick={() => choosePage(page + 1)}>Next</button>
        </div>}
      </div>
      <Panel title={labelRepair(selected.metadata.repair || 'Hindsight document')} icon={Link2}>
        <div className="provenance">
          {selected.metadata.incident_id && <><Link to={"/workbench/" + selected.metadata.incident_id}><Link2 size={15} /> Source incident</Link><ArrowRight size={14} /></>}
          <span><Database size={15} /> Hindsight document</span>
          {selected.facts.length > 0 && <><ArrowRight size={14} /><span>{selected.facts.length} recalled {selected.facts.length === 1 ? 'fact' : 'facts'}</span></>}
        </div>
        <MemoryDetail record={selected} />
      </Panel>
    </div>}
    {!loading && mode !== 'reflect' && !selected && <Empty><BookOpen size={26} />
      <strong>{error ? 'The memory bank could not be read' : mode === 'recall' ? 'No matching experiences' : 'No retained experiences yet'}</strong>
      <span>Run a repair in the workbench to verify and retain its outcome.</span>
      <Link to="/workbench?scenario=checkout&guide=1">Open Checkout <ArrowRight size={15} /></Link>
    </Empty>}
  </>
}
