import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { BookOpen, Database, Search, Sparkles } from 'lucide-react'
import { api } from '../api'
import type { Memory, Reflection } from '../api'
import { Empty, ErrorBox, Header, Loading, MemoryRecord, Panel, Pill } from '../ui'

export function Explorer() {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [mode, setMode] = useState<'documents' | 'recall' | 'reflect'>('documents')
  const bank = useQuery({ queryKey: ['memories', page], queryFn: () => api<{bank: string; total: number; items: Memory[]}>(`/memories?offset=${page * 20}`) })
  const recall = useMutation({ mutationFn: (value: string) => api<{bank: string; items: Memory[]}>('/memories/recall', { query: value }) })
  const reflect = useMutation({ mutationFn: (value: string) => api<Reflection>('/memories/reflect', { query: value }) })
  const rows = mode === 'documents' ? bank.data?.items : recall.data?.items
  return <>
    <Header title="Memory explorer" description="Inspect the failed and successful repairs stored in the Hindsight demo bank." />
    <div className="explorer-grid">
      <Panel title="Search historical evidence" icon={Search}>
        <form onSubmit={(event) => { event.preventDefault(); setMode('recall'); recall.mutate(query.trim()) }}>
          <label>Question or symptom<textarea value={query} onChange={(event) => setQuery(event.target.value)} required minLength={3} maxLength={1000} rows={4} placeholder="What happened when checkout increased its pool capacity?" /></label>
          <div className="actions-row"><button className="button primary" disabled={query.trim().length < 3 || recall.isPending}><Search size={16} />Recall experiences</button>
            <button type="button" className="button secondary" disabled={query.trim().length < 3 || reflect.isPending} onClick={() => { setMode('reflect'); reflect.mutate(query.trim()) }}><Sparkles size={16} />Reflect</button></div>
        </form>
        <p className="muted">Recall returns indexed facts and their source documents. Reflect asks Hindsight for a synthesis with references.</p>
      </Panel>
      <Panel title={mode === 'documents' ? 'Retained documents' : mode === 'recall' ? 'Recalled experiences' : 'Hindsight reflection'} icon={Database}>
        <div className="record-heading">{bank.data?.bank && <Pill tone="accent">{bank.data.bank}</Pill>}
          {mode === 'documents' && bank.data && <span>{bank.data.total} documents</span>}
          {mode !== 'documents' && <button className="text-button" onClick={() => setMode('documents')}>Browse documents</button>}</div>
        {mode === 'documents' && <><ErrorBox error={bank.error} retry={() => void bank.refetch()} />{bank.isPending && <Loading />}</>}
        {mode === 'recall' && <><ErrorBox error={recall.error} retry={query.trim().length >= 3 ? () => recall.mutate(query.trim()) : undefined} />{recall.isPending && <Loading text="Recalling Hindsight experiences…" />}</>}
        {mode === 'reflect' ? <>
          <ErrorBox error={reflect.error} retry={query.trim().length >= 3 ? () => reflect.mutate(query.trim()) : undefined} />
          {reflect.isPending && <Loading text="Hindsight is reflecting…" />}
          {reflect.isSuccess && <><div className="reflection">{reflect.data.text}</div>
            <h3>Referenced facts</h3>{reflect.data.sources.map((fact, i) => <blockquote key={fact.id || i}>{fact.text}<small>{fact.document_id}</small></blockquote>)}</>}
        </> : <>
          {rows?.length === 0 && <Empty><BookOpen size={24} />{mode === 'documents' ? 'No retained outcomes. Run verification in the workbench.' : 'No matching experiences were returned.'}</Empty>}
          {rows?.map((record) => <MemoryRecord record={record} key={record.id} />)}
          {mode === 'documents' && bank.data && bank.data.total > 20 && <div className="actions-row">
            <button className="button secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
            <button className="button secondary" disabled={(page + 1) * 20 >= bank.data.total} onClick={() => setPage(page + 1)}>Next</button>
          </div>}
        </>}
      </Panel>
    </div>
  </>
}
