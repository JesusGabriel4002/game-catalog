import axios from 'axios'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  Link,
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'

type Deal = {
  dealID: string
  title: string
  salePrice: string
  normalPrice: string
  savings: string
  steamRatingText: string | null
  steamRatingPercent: string
  thumb: string
  storeID: string
}

type Store = {
  storeID: string
  storeName: string
  isActive: number
}

type DealsResponse = {
  deals: Deal[]
  totalPages: number
}

type Filters = {
  search: string
  storeId: string
  maxPrice: string
  page: number
}

const PAGE_SIZE = 12

const api = axios.create({
  baseURL: 'https://www.cheapshark.com/api/1.0',
  timeout: 10_000,
})

async function fetchStores() {
  const response = await api.get<Store[]>('/stores')

  return response.data.filter((store) => store.isActive === 1)
}

async function fetchDeals(filters: Filters): Promise<DealsResponse> {
  const response = await api.get<Deal[]>('/deals', {
    params: {
      pageSize: PAGE_SIZE,
      pageNumber: filters.page,
      title: filters.search || undefined,
      storeID: filters.storeId || undefined,
      // Para a API, 50 exato quer dizer "sem limite".
      upperPrice: Number(filters.maxPrice) === 50 ? 50.001 : filters.maxPrice || undefined,
    },
  })

  return {
    deals: rankDealsBySearch(response.data, filters.search),
    // O cabeçalho é o índice da última página (a primeira é 0), não a quantidade.
    // Se o total for múltiplo exato de PAGE_SIZE, essa última página vem vazia.
    totalPages: Number(response.headers['x-total-page-count'] ?? 0) + 1,
  }
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function searchRank(title: string, query: string) {
  const normalizedTitle = title.trim().toLowerCase()
  const normalizedQuery = query.trim().toLowerCase()

  if (normalizedTitle === normalizedQuery) return 0

  const startsWord = new RegExp(`(?:^|\\s)${escapeRegExp(normalizedQuery)}(?:\\s|$)`, 'i')
  if (startsWord.test(normalizedTitle)) return 1
  if (normalizedTitle.startsWith(normalizedQuery)) return 2
  if (normalizedTitle.includes(normalizedQuery)) return 3

  return 4
}

function rankDealsBySearch(deals: Deal[], query: string) {
  const normalizedQuery = query.trim()
  if (!normalizedQuery) return deals

  return deals
    .map((deal, index) => ({ deal, index, rank: searchRank(deal.title, normalizedQuery) }))
    .sort((left, right) => left.rank - right.rank || left.index - right.index)
    .map(({ deal }) => deal)
}

function formatCurrency(value: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Number(value))
}

function formatSavings(value: string) {
  return `${Math.round(Number(value))}% OFF`
}

// A API também lista jogos a preço cheio, com savings 0.
function hasDiscount(deal: Deal) {
  return Math.round(Number(deal.savings)) > 0
}

function describeError(error: Error) {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined

  if (status === 429) {
    return 'CheapShark limits how many requests it accepts. Wait a few minutes and try again.'
  }
  if (status) return 'CheapShark returned an error. Try again in a few minutes.'

  return 'CheapShark did not answer. Check your connection and try again.'
}

function RootLayout() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <span className="logo">
            <span className="logo-mark" aria-hidden="true" />
            GameDeals
          </span>
          <nav className="top-nav" aria-label="Main navigation">
            <Link to="/" className="nav-link" activeProps={{ className: 'nav-link active' }}>
              Deals
            </Link>
            <Link
              to="/about"
              className="nav-link"
              activeProps={{ className: 'nav-link active' }}
            >
              About
            </Link>
          </nav>
        </div>
      </header>

      <main className="page-shell">
        <Outlet />
      </main>
    </div>
  )
}

function CatalogPage() {
  const [filters, setFilters] = useState<Filters>({
    search: '',
    storeId: '',
    maxPrice: '',
    page: 0,
  })
  const [draftSearch, setDraftSearch] = useState('')
  const [draftMaxPrice, setDraftMaxPrice] = useState('')
  const resultsRef = useRef<HTMLDivElement>(null)

  const storesQuery = useQuery({
    queryKey: ['stores'],
    queryFn: fetchStores,
    staleTime: 1000 * 60 * 60,
  })

  const dealsQuery = useQuery({
    queryKey: ['deals', filters],
    queryFn: () => fetchDeals(filters),
    placeholderData: keepPreviousData,
  })

  const storesById = useMemo(
    () =>
      new Map((storesQuery.data ?? []).map((store) => [store.storeID, store.storeName])),
    [storesQuery.data],
  )

  const hasActiveFilters = Boolean(filters.search || filters.storeId || filters.maxPrice)

  // Espera a digitação do preço parar: cada filtro novo é uma chamada à API.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((current) =>
        current.maxPrice === draftMaxPrice
          ? current
          : { ...current, maxPrice: draftMaxPrice, page: 0 },
      )
    }, 400)

    return () => clearTimeout(timer)
  }, [draftMaxPrice])

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFilters((current) => ({
      ...current,
      search: draftSearch.trim(),
      maxPrice: draftMaxPrice,
      page: 0,
    }))
  }

  function handleReset() {
    setDraftSearch('')
    setDraftMaxPrice('')
    setFilters({
      search: '',
      storeId: '',
      maxPrice: '',
      page: 0,
    })
  }

  function goToPage(page: number) {
    // Até a página pedida chegar, a lista e o total na tela ainda são os anteriores.
    if (dealsQuery.isPlaceholderData) return

    setFilters((current) => ({ ...current, page }))
    resultsRef.current?.scrollIntoView({ block: 'nearest' })
  }

  const deals = dealsQuery.data?.deals ?? []
  const totalPages = dealsQuery.data?.totalPages ?? 1
  const pageLabel = filters.page + 1
  // Lista vazia que ainda é do filtro anterior não responde ao filtro novo.
  const isLoading = dealsQuery.isPending || (dealsQuery.isPlaceholderData && deals.length === 0)
  const isEmpty = !isLoading && !dealsQuery.isError && deals.length === 0

  return (
    <div className="stack">
      <h1 className="sr-only">PC game deals</h1>

      <form className="filters-bar" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="search">Search</label>
          <input
            id="search"
            value={draftSearch}
            onChange={(event) => setDraftSearch(event.target.value)}
            placeholder="Elden Ring, Hades, Hollow Knight…"
          />
        </div>

        <div className="field">
          <label htmlFor="store">Store</label>
          <select
            id="store"
            value={filters.storeId}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                storeId: event.target.value,
                page: 0,
              }))
            }
            disabled={storesQuery.isLoading}
          >
            <option value="">All stores</option>
            {(storesQuery.data ?? []).map((store) => (
              <option key={store.storeID} value={store.storeID}>
                {store.storeName}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="maxprice">Max price (USD)</label>
          <input
            id="maxprice"
            type="number"
            min="0"
            step="any"
            value={draftMaxPrice}
            onChange={(event) => setDraftMaxPrice(event.target.value)}
            placeholder="e.g. 20"
          />
        </div>

        <div className="filter-actions">
          <button type="submit" className="btn-primary">
            Search
          </button>
          <button type="button" className="btn-ghost" onClick={handleReset}>
            Clear
          </button>
        </div>
      </form>

      {storesQuery.isLoadingError ? (
        <StatusPanel
          title="Could not load stores"
          body={describeError(storesQuery.error)}
          tone="error"
          onRetry={() => storesQuery.refetch()}
        />
      ) : null}

      {dealsQuery.isError ? (
        <StatusPanel
          title={deals.length > 0 ? 'Could not refresh deals' : 'Could not load deals'}
          body={describeError(dealsQuery.error)}
          tone="error"
          onRetry={() => dealsQuery.refetch()}
        />
      ) : null}

      {isLoading ? (
        <StatusPanel
          title="Loading…"
          body="Fetching deals from the API."
          tone="loading"
        />
      ) : null}

      {isEmpty ? (
        <StatusPanel
          title="No deals found"
          body={
            filters.page > 0
              ? 'The list ended on the previous page.'
              : hasActiveFilters
                ? 'No results for these filters. Try broadening your search.'
                : 'The API returned no deals for this page.'
          }
          tone="empty"
        />
      ) : null}

      {deals.length > 0 || (isEmpty && filters.page > 0) ? (
        <>
          <div className="results-meta" ref={resultsRef} aria-live="polite">
            <h2>
              Page {pageLabel} of {totalPages}
              {dealsQuery.isFetching ? ' · Updating…' : ''}
            </h2>
          </div>

          <section className={dealsQuery.isFetching ? 'deal-grid is-updating' : 'deal-grid'}>
            {deals.map((deal) => (
              <article className="deal-card" key={deal.dealID}>
                <div className="deal-media">
                  <img
                    className="deal-thumb"
                    src={deal.thumb}
                    alt={deal.title}
                    loading="lazy"
                  />
                </div>
                <div className="deal-body">
                  <div className="deal-top-row">
                    <span className="deal-store">
                      {storesById.get(deal.storeID) ?? '—'}
                    </span>
                    {hasDiscount(deal) ? (
                      <span className="deal-badge">{formatSavings(deal.savings)}</span>
                    ) : null}
                  </div>
                  <p className="deal-title">{deal.title}</p>
                  {deal.steamRatingText ? (
                    <p className="deal-rating">
                      {deal.steamRatingText} · {deal.steamRatingPercent}%
                    </p>
                  ) : null}
                  <div className="deal-prices">
                    <span className="deal-price-sale">{formatCurrency(deal.salePrice)}</span>
                    {hasDiscount(deal) ? (
                      <span className="deal-price-original">{formatCurrency(deal.normalPrice)}</span>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </section>

          <div className="pagination">
            <span className="pagination-info">
              Showing page {pageLabel} of {totalPages}
            </span>
            <div className="pagination-controls">
              <button
                type="button"
                className={
                  filters.page > 0 && filters.page >= totalPages - 1 ? 'btn-primary' : 'btn-ghost'
                }
                onClick={() => goToPage(filters.page - 1)}
                disabled={filters.page === 0}
              >
                ← Previous
              </button>
              <span className="page-indicator">{pageLabel} / {totalPages}</span>
              <button
                type="button"
                className="btn-primary"
                onClick={() => goToPage(filters.page + 1)}
                disabled={filters.page >= totalPages - 1}
              >
                Next →
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}

function AboutPage() {
  return (
    <div className="about-wrapper">
      <div className="about-header">
        <h1>About this project</h1>
        <p>
          GameDeals is a frontend portfolio project that consumes the CheapShark
          public API to list PC game deals. Built to demonstrate practical
          product concerns, not just "a working page".
        </p>
      </div>

      <div className="about-grid">
        <FeatureCard
          title="TanStack Router"
          body="Client-side routing with typed routes, preloading on hover and a clean separation between the catalog and about screens."
        />
        <FeatureCard
          title="TanStack Query + Axios"
          body="Server state management with request deduplication, stale-while-revalidate caching and previous-data preservation during pagination."
        />
        <FeatureCard
          title="Explicit async states"
          body="Loading, error and empty states are all handled in the UI instead of hiding behind a single spinner. Each has its own message and visual treatment."
        />
        <FeatureCard
          title="Responsive layout"
          body="Four columns on wide screens, three on medium, two on mobile, one on small phones — driven by CSS Grid without JavaScript."
        />
      </div>
    </div>
  )
}

function FeatureCard({ title, body }: { title: string; body: string }) {
  return (
    <article className="feature-card">
      <h2>{title}</h2>
      <p>{body}</p>
    </article>
  )
}

function StatusPanel({
  title,
  body,
  tone,
  onRetry,
}: {
  title: string
  body: string
  tone: 'loading' | 'error' | 'empty'
  onRetry?: () => void
}) {
  return (
    <section className={`status-panel ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <h2>{title}</h2>
      <p>{body}</p>
      {onRetry ? (
        <button type="button" className="btn-ghost" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </section>
  )
}

const rootRoute = createRootRoute({
  component: RootLayout,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: CatalogPage,
})

const aboutRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/about',
  component: AboutPage,
})

const routeTree = rootRoute.addChildren([indexRoute, aboutRoute])

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  defaultPendingMs: 200,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
