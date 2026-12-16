const PUBLIC = ['/login', '/api/login', '/api/health', '/favicon.svg']

export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname
  if (PUBLIC.includes(path) || path.startsWith('/_nuxt/')) return

  const composition = pendingRender(getRequestHeader(event, RENDER_HEADER))
  if (composition) {
    event.context.composition = composition
    const allowed = event.method === 'GET' && (path === '/render' || /^\/api\/(captures|frames)\//.test(path))
    if (allowed) return
  }

  const session = await useAuth(event)
  if (session.data.ok) return
  if (path.startsWith('/api/')) throw createError({ statusCode: 401, message: 'Tu sesión terminó. Vuelve a entrar.' })
  return sendRedirect(event, '/login')
})
