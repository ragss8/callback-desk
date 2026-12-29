import { useState } from 'react'
import { type Agent, type Callback, type Status, post, useLoad } from './api.ts'

const PAGE_SIZE = 10
const STATUS_LABELS: Record<Status, string> = {
  WAITING: 'Waiting',
  ASSIGNED: 'Assigned',
  DONE: 'Done',
}

type Props = { version: number; agents?: Agent[]; onChange: () => void }

export function CallbackList({ version, agents, onChange }: Props) {
  const [status, setStatus] = useState<Status | ''>('')
  const [page, setPage] = useState(1)
  const [actionError, setActionError] = useState('')
  const { data, error, loading } = useLoad<{ items: Callback[]; total: number }>(
    `/callbacks?status=${status}&page=${page}&pageSize=${PAGE_SIZE}`,
    version,
  )
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))
  if (data && !loading && page > pages) setPage(pages)

  async function act(callback: Callback, action: 'assign' | 'complete') {
    setActionError('')
    try {
      await post(`/callbacks/${callback.id}/${action}`)
    } catch (error) {
      setActionError(`#${callback.id} ${callback.customerName}: ${(error as Error).message}`)
    }
    onChange()
  }

  return (
    <section>
      <header>
        <h2>Callbacks</h2>
        <label>
          Status{' '}
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as Status | '')
              setPage(1)
            }}
          >
            <option value="">All</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </header>

      {actionError && (
        <p className="error" role="alert">
          {actionError}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error} <button onClick={onChange}>Retry</button>
        </p>
      )}
      {!data && !error && <p>Loading callbacks…</p>}
      {data?.total === 0 && (
        <p>{status ? `No ${STATUS_LABELS[status].toLowerCase()} callbacks.` : 'No callbacks yet.'}</p>
      )}

      {data && data.items.length > 0 && (
        <div className="scroll">
          <table aria-busy={loading}>
            <thead>
              <tr>
                <th>#</th>
                <th>Customer</th>
                <th>Phone</th>
                <th>Language</th>
                <th>Status</th>
                <th>Agent</th>
                <th>Created</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((callback) => (
                <tr key={callback.id}>
                  <td>{callback.id}</td>
                  <td className="name">{callback.customerName}</td>
                  <td>{callback.phone}</td>
                  <td>{callback.language}</td>
                  <td>
                    <span className={`status ${callback.status}`}>{STATUS_LABELS[callback.status]}</span>
                  </td>
                  <td>{agents?.find((agent) => agent.id === callback.agentId)?.name ?? callback.agentId ?? '–'}</td>
                  <td>{new Date(callback.createdAt).toLocaleString()}</td>
                  <td>
                    {callback.status === 'WAITING' && (
                      <ActionButton label="Assign" disabled={loading} onAction={() => act(callback, 'assign')} />
                    )}
                    {callback.status === 'ASSIGNED' && (
                      <ActionButton label="Complete" disabled={loading} onAction={() => act(callback, 'complete')} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.total > 0 && (
        <nav aria-label="Pages">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>
            Page {page} of {pages} ({data.total} in total)
          </span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </nav>
      )}
    </section>
  )
}

type ActionButtonProps = { label: string; disabled: boolean; onAction: () => Promise<void> }

function ActionButton({ label, disabled, onAction }: ActionButtonProps) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      disabled={busy || disabled}
      onClick={async (event) => {
        // Ignore the second click of a double-click.
        if (event.detail > 1) return
        setBusy(true)
        await onAction()
        setBusy(false)
      }}
    >
      {busy ? 'Working…' : label}
    </button>
  )
}
