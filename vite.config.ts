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
export default defineConfig({
  base: './',
  resolve: {
    alias: {
      '@': sourceDirectory,
      ...electronAliases,
    },
  },
  plugins: [
    vue(),
    Components({ dts: false, resolvers: [AntdvNextResolver()] }),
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
