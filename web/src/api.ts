import { useEffect, useState } from 'react'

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

export type Agent = {
  id: number
  name: string
  language: string
  isActive: boolean
  maxOpen: number
  openCount: number
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init).catch(() => null)
  const body = await response?.json().catch(() => null)
  if (!response || !body) {
    throw new Error('Cannot reach the server. Check that the API is running and try again.')
  }
  if (!response.ok) throw new Error(body.message)
  return body
}

export const post = <T>(path: string, body?: unknown) =>
  request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

export function useLoad<T>(path: string, version: number) {
  const key = `${version} ${path}`
  const [result, setResult] = useState<{ key?: string; data?: T; error?: string }>({})

  useEffect(() => {
    let outdated = false
    request<T>(path).then(
      (data) => !outdated && setResult({ key, data }),
      (error: Error) => !outdated && setResult({ key, error: error.message }),
    )
    return () => {
      outdated = true
    }
  }, [key, path])

  return { ...result, loading: result.key !== key }
}
