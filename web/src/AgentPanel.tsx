import { useQuery } from '@tanstack/react-query'
import { getAgents } from './api.ts'

export function AgentPanel() {
  const { data: agents, error, isPending, refetch } = useQuery({
    queryKey: ['agents'],
    queryFn: getAgents,
  })

  return (
    <section>
      <h2>Agents</h2>
      {error && (
        <p className="error" role="alert">
          {error.message} <button onClick={() => refetch()}>Retry</button>
        </p>
      )}
      {isPending && <p>Loading agents…</p>}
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
