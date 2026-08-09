import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import electron from 'vite-plugin-electron/simple'
import { AntdvNextResolver } from '@antdv-next/auto-import-resolver'
import Components from 'unplugin-vue-components/vite'

const sourceDirectory = fileURLToPath(new URL('./src', import.meta.url))
const sharedDirectory = fileURLToPath(new URL('./shared', import.meta.url))
const electronAliases = {
  '@shared': sharedDirectory,
}
const rendererEntries = {
  main: fileURLToPath(new URL('./index.html', import.meta.url)),
  screenshot: fileURLToPath(new URL('./screenshot.html', import.meta.url)),
}

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: rendererEntries,
    },
  },
  resolve: {
    alias: {
      '@': sourceDirectory,
      ...electronAliases,
    },
  },
  plugins: [
    vue(),
    Components({ resolvers: [AntdvNextResolver()] }),
    electron({
      main: {
        entry: 'electron/main.ts',
        vite: {
          resolve: {
            alias: electronAliases,
          },
          build: {
            rollupOptions: {
              // 原生 SQLite 模块必须在 Electron 运行时加载，不能被 Vite 内联。
              external: ['better-sqlite3'],
            },
          },
        },
      },
      preload: {
        input: 'electron/preload.ts',
        vite: {
          resolve: {
            alias: electronAliases,
          },
          build: {
            rollupOptions: {
              output: { format: 'cjs', entryFileNames: '[name].cjs' },
            },
          },
        },
      },
    }),
  ],
})
