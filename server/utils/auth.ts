import { createHash, scryptSync, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'

export const MIN_PASSWORD = 12

let key: string | undefined
/** La clave de las sesiones sale de la contraseña: cambiarla cierra todas las sesiones. */
const sessionKey = () => key ??= scryptSync(useRuntimeConfig().appPassword, 'screenshot-studio/session', 32).toString('hex')

export const useAuth = (event: H3Event) => useSession<{ ok?: boolean }>(event, {
  name: 'studio',
  password: sessionKey(),
  maxAge: 60 * 60 * 24 * 30,
  cookie: { httpOnly: true, sameSite: 'lax', path: '/', secure: getRequestProtocol(event, { xForwardedProto: true }) === 'https' },
})

const digest = (text: string) => createHash('sha256').update(text).digest()
export const passwordMatches = (given: string) => timingSafeEqual(digest(given), digest(useRuntimeConfig().appPassword))
