import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Writes /asset-manifest.json listing every file in /assets. The service
 * worker precaches all of them, so lazy-loaded screens work offline even if
 * they were never opened while online.
 */
function assetManifest(): Plugin {
  return {
    name: 'asset-manifest',
    apply: 'build',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle)
        .filter((f) => f.startsWith('assets/'))
        .map((f) => `/${f}`)
        .sort()
      this.emitFile({ type: 'asset', fileName: 'asset-manifest.json', source: JSON.stringify({ assets }) })
    },
  }
}

export default defineConfig({
  plugins: [react(), assetManifest()],
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    // Vite normally injects a small inline bootstrap script to handle
    // module preloading, which trips the strict Content-Security-Policy
    // set in firebase.json (script-src 'self', no inline scripts).
    // Disabling it avoids the CSP violation without loosening the policy.
    modulePreload: false,
  },
})
