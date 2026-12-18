import { createContext, useContext } from 'react'

export const ToastCtx = createContext<(kind: 'ok' | 'err', text: string) => void>(() => {})

/** Show a short success ('ok') or error ('err') message. */
export function useToast() {
  return useContext(ToastCtx)
}
