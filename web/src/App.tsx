import { useState } from 'react'
import { AgentPanel } from './AgentPanel.tsx'
import { CallbackList } from './CallbackList.tsx'
import { CreateForm } from './CreateForm.tsx'
import { type Agent, useLoad } from './api.ts'

export default function App() {
  const [version, setVersion] = useState(0)
  const refresh = () => setVersion((v) => v + 1)
  const agents = useLoad<Agent[]>('/agents', version)

  return (
    <>
      <h1>Callback desk</h1>
      <div className="top">
        <CreateForm onCreated={refresh} />
        <AgentPanel agents={agents.data} error={agents.error} onRetry={refresh} />
      </div>
      <CallbackList version={version} agents={agents.data} onChange={refresh} />
    </>
  )
}
