import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // 监听 0.0.0.0，允许远程/端口转发访问（否则只绑 127.0.0.1，外部打不开）
    port: 6101,
    // 开发期把 /api 代理到后端 FastAPI（:6102），前端同源访问、无 CORS 烦恼
    proxy: {
      '/api': {
        target: 'http://localhost:6102',
        changeOrigin: true,
      },
    },
  },
})
