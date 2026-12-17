import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  css: ['~/assets/main.css'],
  vite: { plugins: [tailwindcss()] },
  nitro: { preset: 'bun' },
  devServer: { host: '127.0.0.1' },
  app: {
    head: {
      htmlAttrs: { lang: 'es' },
      title: 'Screenshot Studio',
      meta: [
        { name: 'robots', content: 'noindex' },
        { name: 'color-scheme', content: 'dark' },
        { name: 'theme-color', content: '#161616' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },
  // Cada valor se sustituye con una variable de entorno NUXT_*. Ver .env.example
  runtimeConfig: {
    appPassword: '',
    dataDir: './data',
    chromiumSandbox: true,
    internalOrigin: '',
    public: { realisticFrames: true },
  },
  routeRules: {
    // La página que fotografía Chromium es estática: no necesita JavaScript
    '/render': { noScripts: true },
    // Viven en el navegador: su estado no se prepara en el servidor
    '/editor/**': { ssr: false },
    '/templates': { ssr: false },
  },
})
