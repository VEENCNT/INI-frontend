import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'

// Для GitHub Pages базовый путь задаётся переменной окружения VITE_BASE_PATH
// (например, /INI-frontend/); локально используется корень сайта.
const rawBase = process.env.VITE_BASE_PATH ?? '/'
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`

// HTTPS для dev- и preview-сервера.
// Сертификаты создаёт `npm run certs`: они выписаны на localhost, 127.0.0.1 и
// локальные IPv4-адреса, поэтому сайт открывается по https и с других устройств
// в той же сети (Service Worker требует защищённый контекст).
const certDir = import.meta.dirname
const keyPath = path.resolve(certDir, 'cert.key')
const certPath = path.resolve(certDir, 'cert.crt')
const hasCertificates = fs.existsSync(keyPath) && fs.existsSync(certPath)

const https = hasCertificates
  ? {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath),
    }
  : undefined

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  if (!hasCertificates && command === 'serve') {
    console.warn(
      '[vite] Сертификаты не найдены — сервер запустится по http. ' +
        'Создайте их командой: npm run certs',
    )
  }

  return {
    base,
    plugins: [react()],
    server: {
      // Слушаем все интерфейсы, чтобы сайт был доступен по локальному IP.
      host: true,
      https,
      proxy: {
        // Маршрут к веб-сервису (обход CORS без настройки бэкенда)
        '/api': {
          target: 'http://localhost:4000',
          changeOrigin: true,
        },
        // Второй маршрут — к silo (MinIO) для изображений/видео
        '/s3': {
          target: 'http://localhost:9000',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/s3/, ''),
        },
      },
    },
    // preview нужен для проверки production-сборки и PWA по HTTPS.
    preview: {
      host: true,
      https,
    },
  }
})
