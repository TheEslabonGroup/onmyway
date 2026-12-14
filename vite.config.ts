import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Amplify sets these two for every build of an app with a backend. Both are safe in the
// browser: the publishable key only ever acts as `anon` or the signed in user, under RLS.
export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
  },
})
