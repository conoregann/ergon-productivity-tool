import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App } from './app/App'
import { AuthProvider } from './features/auth/AuthProvider'
import { applyColours, loadColours } from './app/colours'
import '@fontsource-variable/host-grotesk/wght.css'
import './app/styles.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true },
  },
})
document.documentElement.dataset.theme =
  localStorage.getItem('ergon-theme') === 'dark' ? 'dark' : 'light'
applyColours(loadColours())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
