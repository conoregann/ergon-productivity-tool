import type { ReactNode } from 'react'

/** Top bar parts that every view places around its own title and tools. */
export type Shell = {
  home: ReactNode
  switcher?: ReactNode
  nav?: ReactNode
  account?: ReactNode
}
