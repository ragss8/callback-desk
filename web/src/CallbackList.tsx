import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { type Callback, PAGE_SIZE, type Status, changeCallback, getAgents, getCallbacks } from './api.ts'

const STATUS_LABELS: Record<Status, string> = {
  WAITING: 'Waiting',
  ASSIGNED: 'Assigned',
  DONE: 'Done',
}

export function CallbackList() {
  const [status, setStatus] = useState<Status | ''>('')
  const [page, setPage] = useState(1)

  const queryClient = useQueryClient()
  const { data: agents } = useQuery({ queryKey: ['agents'], queryFn: getAgents })
  const callbacks = useQuery({
    queryKey: ['callbacks', status, page],
    queryFn: () => getCallbacks(status, page),
    placeholderData: keepPreviousData,
  })
  const change = useMutation({
    mutationFn: ({ callback, action }: { callback: Callback; action: 'assign' | 'complete' }) =>
      changeCallback(callback.id, action),
    onSettled: () => queryClient.invalidateQueries(),
  })

  const { data } = callbacks
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))
  if (data && !callbacks.isPlaceholderData && page > pages) setPage(pages)

  const actionButton = (callback: Callback, action: 'assign' | 'complete', label: string) => (
    <button
      disabled={change.isPending}
      // Ignore the second click of a double-click.
      onClick={(event) => event.detail <= 1 && change.mutate({ callback, action })}
    >
      {change.isPending && change.variables.callback.id === callback.id ? 'Working…' : label}
    </button>
  )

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

      {change.error && (
        <p className="error" role="alert">
          #{change.variables.callback.id} {change.variables.callback.customerName}: {change.error.message}
        </p>
      )}
      {callbacks.error && (
        <p className="error" role="alert">
          {callbacks.error.message} <button onClick={() => callbacks.refetch()}>Retry</button>
        </p>
      )}
      {callbacks.isPending && <p>Loading callbacks…</p>}
      {data?.total === 0 && (
        <p>{status ? `No ${STATUS_LABELS[status].toLowerCase()} callbacks.` : 'No callbacks yet.'}</p>
      )}

      {data && data.items.length > 0 && (
        <div className="scroll">
          <table aria-busy={callbacks.isFetching}>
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
                  <td>{agents?.find((agent) => agent.id === callback.agentId)?.name ?? '–'}</td>
                  <td>{new Date(callback.createdAt).toLocaleString()}</td>
                  <td>
                    {callback.status === 'WAITING' && actionButton(callback, 'assign', 'Assign')}
                    {callback.status === 'ASSIGNED' && actionButton(callback, 'complete', 'Complete')}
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
