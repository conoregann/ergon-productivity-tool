import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import vercel from './vercel.json' with { type: 'json' }

// Preview with the live security headers, so the browser tests cover them.
const headers = Object.fromEntries(
  vercel.headers[0]!.headers.map(({ key, value }) => [
    key,
    value.replace(
      'https://*.supabase.co',
      `$& ${process.env.VITE_SUPABASE_URL ?? ''}`.trim(),
    ),
  ]),
)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // PGlite finds its WebAssembly files relative to its own module.
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  preview: { headers },
})
