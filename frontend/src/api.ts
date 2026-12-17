export type Scenario = 'checkout' | 'billing' | 'traffic'
export type Repair = 'observe' | 'increase_pool' | 'restore_cleanup' | 'bound_concurrency' | 'collect_more_evidence'
export const repairs: Record<Repair, string> = {
  observe: 'Observe baseline', increase_pool: 'Increase pool capacity',
  restore_cleanup: 'Restore connection cleanup', bound_concurrency: 'Bound request concurrency',
  collect_more_evidence: 'Collect more evidence',
}
export interface Input { service: string; environment: string; logs: string; context: string }
export interface Incident extends Input { id: string; scenario: Scenario | null; created_at: string; runs?: Run[] }
export interface Sample extends Input { id: Scenario; label: string }
export interface Memory {
  id: string; metadata: Record<string, string>; facts: { id: string; text: string }[]
  applicability?: 'match' | 'different' | 'uncertain'; relevance?: string; created_at?: string
}
export interface Diagnosis {
  summary: string; likely_cause: string; proposed_repair: Repair; rationale: string
  uncertainty: string; confidence: string; supporting_memory_ids: string[]; caution_memory_ids: string[]
}
export interface Run {
  id: string; diagnosis: Diagnosis | null; evidence: Memory[]; memory: boolean
  memory_state: 'recalled' | 'disabled' | 'degraded'; warning: string | null; created_at: string
}
export interface Attempt {
  id: string
  experience: {
    verification: { test: string; repair: Repair; passed: boolean; evidence: string[]; processed: number; rejected: number; open_after_drain: number }
  }
  retention: 'pending' | 'saved' | 'failed' | 'disabled'; retention_error: string | null
}
export interface Status {
  api: string; hindsight: string; memory_count: number | null; warning: string | null
  groq: string; model: string; demo_only: boolean
}
export interface DashboardData {
  total: number; resolved: number; failed: number
  activity: { day: string; passed: number; failed: number }[]
  recent: (Pick<Incident, 'id' | 'service' | 'scenario' | 'created_at'> & { resolved: boolean })[]
  services: { service: string; total: number; resolved: number }[]
}
export interface Comparison {
  incident: Incident; created_at: string; branches: { run: Run; attempt: Attempt | null }[]
}
export interface Reflection { text: string; sources: { id: string; document_id: string; text: string }[] }
const root = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
export async function api<T>(route: string, data?: unknown): Promise<T> {
  let result: Response
  try {
    result = await fetch(root + route, {
      method: data === undefined ? 'GET' : 'POST',
      headers: data === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: data === undefined ? undefined : JSON.stringify(data),
      signal: AbortSignal.timeout(175_000),
    })
  } catch {
    throw new Error('The API could not be reached in time. Check the backend and retry.')
  }
  if (!result.ok) {
    const issue = (await result.json().catch(() => ({}))).detail
    const detail = Array.isArray(issue) ? issue.map((item) => item.msg).join(' ') : issue
    throw new Error(typeof detail === 'string' ? detail : `The API returned HTTP ${result.status}.`)
  }
  return result.json()
}
export const dateTime = (value: string) => new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium', timeStyle: 'short',
}).format(new Date(value))
export const labelRepair = (value: string) => repairs[value as Repair] || value
