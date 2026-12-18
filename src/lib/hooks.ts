import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { api } from './api'
import type { Catalog, StoreInfo } from './types'
import { useToast } from '../components/toast'

/** GET with caching; the path is also the cache key. */
export function useGet<T>(path: string | null, opts?: { refetchInterval?: number }) {
  return useQuery<T>({
    queryKey: [path],
    queryFn: () => api.get<T>(path as string),
    enabled: path !== null,
    refetchInterval: opts?.refetchInterval,
  })
}

export function useCatalog() {
  return useQuery<Catalog>({ queryKey: ['/api/catalog'], queryFn: () => api.get<Catalog>('/api/catalog'), staleTime: 5 * 60_000 })
}

export function useStore() {
  return useQuery<StoreInfo>({ queryKey: ['/api/store'], queryFn: () => api.get<StoreInfo>('/api/store'), staleTime: 10 * 60_000 })
}

/**
 * A write that toasts its result and refreshes every cached query (postings touch stock,
 * ledger and dashboards at once, so a targeted invalidation would miss something).
 */
export function useAction<TBody, TResult = unknown>(fn: (body: TBody) => Promise<TResult>, okText?: string | ((r: TResult) => string)) {
  const qc = useQueryClient()
  const toast = useToast()
  return useMutation<TResult, Error, TBody>({
    mutationFn: fn,
    onSuccess: (r) => {
      if (okText) toast('ok', typeof okText === 'function' ? okText(r) : okText)
      void qc.invalidateQueries()
    },
    onError: (e) => toast('err', e.message),
  })
}

export function useInvalidate() {
  const qc = useQueryClient()
  return (key?: QueryKey) => qc.invalidateQueries(key ? { queryKey: key } : undefined)
}
