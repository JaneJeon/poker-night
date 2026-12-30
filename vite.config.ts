import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react(),
    {
      // Nothing is shown before the script has drawn the table, so nobody sees an empty page first. Vite writes the script's tag
      // anew and leaves this word out. The other one asks Cloudflare not to load the script in its own, later way.
      name: 'wait-for-the-table',
      transformIndexHtml: {
        order: 'post',
        handler: html =>
          html.replace(
            '<script type="module"',
            '<script type="module" data-cfasync="false" blocking="render"'
          )
      }
    }
  ],
  build: {
    // Single player is a page of its own, without the old client's code and styles.
    rolldownOptions: {
      input: { index: resolve('index.html'), solo: resolve('solo.html') }
    },
    // Every font, picture and sound is a file of its own, with a name that changes when it does. Only the cloth goes into the
    // styles, as text: as files it would come a moment after everything that lies on it.
    assetsInlineLimit: file => /\/art\/(weave|folds)/.test(file),
    // The drag library and the font ask for their licences to go wherever they go.
    license: { fileName: 'assets/licences.md' }
  },
  // `npm run dev`: the page comes from here, the table itself from the server beside it (src/server.ts), at PORT if you set one.
  server: {
    proxy: {
      '/ws': { target: `ws://localhost:${process.env.PORT ?? 3000}`, ws: true },
      '/socket.io': { target: `http://localhost:${process.env.PORT ?? 3000}` }
    }
  }
})
