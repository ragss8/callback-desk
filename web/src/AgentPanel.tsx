import type { Agent } from './api.ts'

type Props = { agents?: Agent[]; error?: string; onRetry: () => void }

export function AgentPanel({ agents, error, onRetry }: Props) {
  return (
    <section>
      <h2>Agents</h2>
      {error && (
        <p className="error" role="alert">
          {error} <button onClick={onRetry}>Retry</button>
        </p>
      )}
      {!agents && !error && <p>Loading agents…</p>}
      {agents?.length === 0 && <p>No agents. Run npm run db:reset to add them.</p>}
      <ul className="agents">
        {agents?.map((agent) => (
          <li key={agent.id} className={agent.isActive ? '' : 'muted'}>
            <span>
              {agent.name} <small>{agent.language}</small>
            </span>
            <span>
              {agent.isActive ? '' : 'inactive · '}
              {agent.openCount} of {agent.maxOpen} open
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
