import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AgentPanel } from './AgentPanel.tsx'
import { CallbackList } from './CallbackList.tsx'
import { CreateForm } from './CreateForm.tsx'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <h1>Callback desk</h1>
      <div className="top">
        <CreateForm />
        <AgentPanel />
      </div>
      <CallbackList />
    </QueryClientProvider>
  )
}
