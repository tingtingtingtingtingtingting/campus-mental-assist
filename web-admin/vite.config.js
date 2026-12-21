import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import { emotionAnalysisPlugin } from './server/emotionAnalysisPlugin.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), vueDevTools(), emotionAnalysisPlugin()],
  server: {
    fs: {
      allow: [
        fileURLToPath(new URL('.', import.meta.url)),
        fileURLToPath(new URL('../mini-program/miniprogram/utils/articleCatalog.js', import.meta.url)),
      ],
    },
    proxy: {
      '/api/v1': { target: 'http://127.0.0.1:8080', changeOrigin: true },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
