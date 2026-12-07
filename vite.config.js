import base44 from "@base44/vite-plugin"
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  logLevel: 'error', // Suppress warnings, only show errors
  // Le backend autonome tourne sur :8787 (npm run server:dev).
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
    watch: {
      // Le backend se reconstruit dans server-dist : sur Windows, ce watcher garde
      // un handle sur le dossier et fait échouer le build suivant (EPERM).
      ignored: ['**/server-dist/**', '**/.data/**'],
    },
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom'],
  },
  plugins: [
    base44({
      // Support for legacy code that imports the base44 SDK with @/integrations, @/entities, etc.
      // can be removed if the code has been updated to use the new SDK imports from @base44/sdk
      legacySDKImports: process.env.BASE44_LEGACY_SDK_IMPORTS === 'true',
      hmrNotifier: true,
      navigationNotifier: true,
      // Le traceur Base44 injecte un script inline qui ne sert plus à rien :
      // le backend autonome répond 204 à /api/app-logs. Le retirer permet une
      // CSP sans 'unsafe-inline' côté scripts.
      analyticsTracker: false,
      visualEditAgent: true
    }),
    react(),
  ]
});