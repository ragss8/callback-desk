export type Status = 'WAITING' | 'ASSIGNED' | 'DONE'

export type Callback = {
  id: number
  customerName: string
  phone: string
  language: string
  status: Status
  agentId: number | null
  createdAt: string
}

export type NewCallback = {
  customerName: string
  phone: string
  language: string
  requestKey: string
}

export type Agent = {
  id: number
  name: string
  language: string
  isActive: boolean
  maxOpen: number
  openCount: number
}

export const PAGE_SIZE = 10

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init).catch(() => null)
  const body = await response?.json().catch(() => null)
  if (!response || !body) {
    throw new Error('Cannot reach the server. Check that the API is running and try again.')
  }
  if (!response.ok) throw new Error(body.message)
  return body
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

export const getAgents = () => request<Agent[]>('/agents')

export const getCallbacks = (status: Status | '', page: number) =>
  request<{ items: Callback[]; total: number }>(
    `/callbacks?status=${status}&page=${page}&pageSize=${PAGE_SIZE}`,
  )

export const createCallback = (callback: NewCallback) => post<Callback>('/callbacks', callback)

export const changeCallback = (id: number, action: 'assign' | 'complete') =>
  post<Callback>(`/callbacks/${id}/${action}`)
