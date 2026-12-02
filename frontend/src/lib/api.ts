export interface DocumentRecord {
  id: string
  original_filename: string
  stored_filename: string
  status: string
  page_count: number
  chunk_count: number
}

export interface Source {
  document_id: string
  chunk_id: string
  filename: string
  page_number: number | null
  chunk_index: number
  score: number
  text: string
}

export interface QueryResult {
  answer: string
  sources: Source[]
}

export interface ConversationTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface EvalChunk { id: string; chunk_index: number; page_number: number | null; text: string }
export interface EvalExample { question: string; document_id: string; relevant_chunk_ids: string[] }
export interface EvalVersion { id: string; label: string; status: string; description: string }
export interface EvalGroup { version: string; metrics: Record<string, number | null>; examples: Array<{example_index: number; question: string; answer: string; faithfulness: number | null; sources?: Array<{filename:string;page_number:number|null;text:string}>}> }
export interface EvalRun { id: string; dataset_name: string; created_at: string; results: EvalGroup[] }

async function evalRequest<T>(path: string, init?: RequestInit): Promise<T> { return request<T>(path, init) }
export const listEvalVersions = (): Promise<EvalVersion[]> => evalRequest('/evaluation/versions')
export const listEvalDatasets = (): Promise<Array<{id:string;name:string;examples:EvalExample[]}>> => evalRequest('/evaluation/datasets')
export const listEvalRuns = (dataset?: string): Promise<EvalRun[]> => evalRequest(`/evaluation/runs${dataset ? `?dataset_name=${encodeURIComponent(dataset)}` : ''}`)
export const listEvalChunks = (docId: string): Promise<EvalChunk[]> => evalRequest(`/evaluation/documents/${docId}/chunks`)
export const saveEvalDataset = (name: string, examples: EvalExample[]) => evalRequest('/evaluation/datasets', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,examples})})
export const runEvaluation = (dataset_name: string, versions: string[]) => evalRequest<EvalRun>('/evaluation/runs', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dataset_name,versions,ks:[1,3,5,10]})})
export const rateFaithfulness = (runId: string, version: string, exampleIndex: number, faithfulness: number) => evalRequest(`/evaluation/runs/${runId}/faithfulness/${version}/${exampleIndex}`, {method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({faithfulness})})

const ACCESS_KEY_STORAGE = 'docuchat.access-key'
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
let memoryAccessKey = ''

function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function getAccessKey(): string {
  try {
    return sessionStorage.getItem(ACCESS_KEY_STORAGE) ?? memoryAccessKey
  } catch {
    return memoryAccessKey
  }
}

export function setAccessKey(key: string): void {
  memoryAccessKey = key
  try {
    if (key) sessionStorage.setItem(ACCESS_KEY_STORAGE, key)
    else sessionStorage.removeItem(ACCESS_KEY_STORAGE)
  } catch {
    // Session storage can be unavailable in private browsing modes.
  }
}

function extractDetail(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null

  const detail = (payload as { detail?: unknown }).detail
  if (typeof detail === 'string') return detail

  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (item && typeof item === 'object' && 'msg' in item) {
          return String((item as { msg: unknown }).msg)
        }
        return String(item)
      })
      .filter(Boolean)
    if (messages.length) return messages.join(' ')
  }

  const message = (payload as { message?: unknown }).message
  return typeof message === 'string' ? message : null
}

async function readError(response: Response): Promise<string> {
  try {
    const payload: unknown = await response.json()
    return extractDetail(payload) ?? `Request failed (${response.status}).`
  } catch {
    return `Request failed (${response.status}).`
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')

  const accessKey = getAccessKey()
  if (accessKey) headers.set('Authorization', `Bearer ${accessKey}`)

  let response: Response
  try {
    response = await fetch(apiUrl(path), { ...init, headers })
  } catch {
    throw new ApiError('The server could not be reached. Check that the API is running and try again.', 0)
  }

  if (!response.ok) {
    throw new ApiError(await readError(response), response.status)
  }

  return (await response.json()) as T
}

export function listDocuments(): Promise<DocumentRecord[]> {
  return request<DocumentRecord[]>('/documents')
}

export function deleteDocument(documentId: string): Promise<{ message: string; document_id: string }> {
  return request<{ message: string; document_id: string }>(`/documents/${documentId}`, {
    method: 'DELETE',
  })
}

export function queryDocuments(
  question: string,
  documentId: string,
  history: ConversationTurn[],
): Promise<QueryResult> {
  return request<QueryResult>('/rag/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      document_id: documentId,
      top_k: 4,
      history: history.slice(-8),
    }),
  })
}

export function summarizeDocument(documentId: string): Promise<QueryResult> {
  return request<QueryResult>('/rag/summarize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: 'Summarize the key points of this document.',
      document_id: documentId,
      top_k: 6,
      history: [],
    }),
  })
}

export function uploadDocument(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<DocumentRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', apiUrl('/documents/upload?process=true'))
    xhr.responseType = 'text'
    xhr.timeout = 10 * 60 * 1000

    const accessKey = getAccessKey()
    if (accessKey) xhr.setRequestHeader('Authorization', `Bearer ${accessKey}`)

    xhr.upload.addEventListener('progress', (event) => {
      if (!event.lengthComputable) return
      onProgress?.(Math.round((event.loaded / event.total) * 100))
    })

    xhr.addEventListener('error', () => {
      reject(new ApiError('The upload could not be completed. Check that the API is running.', 0))
    })

    xhr.addEventListener('timeout', () => {
      reject(new ApiError('The upload took too long. Large documents can take a moment to index — please try again.', 0))
    })

    xhr.addEventListener('load', () => {
      let payload: unknown = null
      try {
        payload = xhr.responseText ? JSON.parse(xhr.responseText) : null
      } catch {
        payload = null
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        const document = (payload as { document?: DocumentRecord } | null)?.document
        if (!document) {
          reject(new ApiError('The server returned an unexpected response.', xhr.status))
          return
        }
        resolve(document)
        return
      }

      reject(new ApiError(extractDetail(payload) ?? `Upload failed (${xhr.status}).`, xhr.status))
    })

    const body = new FormData()
    body.append('file', file)
    xhr.send(body)
  })
}

export async function checkHealth(): Promise<boolean> {
  try {
    const response = await fetch(apiUrl('/health'), { headers: { Accept: 'application/json' } })
    return response.ok
  } catch {
    return false
  }
}
