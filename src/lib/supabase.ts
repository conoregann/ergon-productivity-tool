import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { readPublicConfig } from './env'

const config = readPublicConfig(import.meta.env)
const params = new URLSearchParams(window.location.search)
export const shareToken =
  params.get('share') ??
  (params.has('code') ? sessionStorage.getItem('ergon-share-return') : null)
if (params.has('code')) sessionStorage.removeItem('ergon-share-return')
/** The demo never uses the real project: its requests stay in this tab. */
export const isDemo =
  params.has('demo') && !params.has('share') && !params.has('code')
const demoClient = () =>
  createClient<Database>('https://demo.invalid', 'demo', {
    global: {
      fetch: async (input, init) =>
        (await import('./demo/database')).demoFetch(input, init),
    },
    // Never read, refresh or replace a real session saved in this browser.
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
const liveClient = () =>
  config &&
  createClient<Database>(config.url, config.publishableKey, {
    global: { headers: shareToken ? { 'x-board-share': shareToken } : {} },
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })
export const supabase = isDemo ? demoClient() : liveClient()
