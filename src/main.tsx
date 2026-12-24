import axios from 'axios'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import './index.css'
import { router } from './router.ts'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // O padrão sem internet é pausar a consulta, sem erro: a tela mostrava lista vazia ou velha.
      networkMode: 'always',
      refetchOnReconnect: true,
      // Insistir depois de um 4xx (como o 429, limite de chamadas) só gasta mais do limite.
      retry: (failureCount, error) =>
        failureCount < 2 &&
        !(axios.isAxiosError(error) && error.response && error.response.status < 500),
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
