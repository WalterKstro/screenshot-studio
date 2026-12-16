import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { H3Event, SessionConfig } from 'h3'

export const MIN_PASSWORD = 12
const COOKIE = 'studio'

let key: Promise<string> | undefined

/**
 * Clave con la que se cifran las sesiones: un secreto al azar guardado en disco, combinado con la contraseña.
 * El secreto impide adivinar la contraseña a partir de una cookie; la contraseña hace que cambiarla cierre las sesiones.
 */
async function createKey() {
  const files = useFiles()
  let secret = await files.read('secrets/session')
  if (!secret) {
    secret = randomBytes(32)
    await files.write('secrets/session', secret)
  }
  return createHmac('sha256', secret).update(useRuntimeConfig().appPassword).digest('hex')
}

async function sessionConfig(event: H3Event): Promise<SessionConfig> {
  key ??= createKey().catch((error) => { key = undefined; throw error })
  return {
    name: COOKIE,
    password: await key,
    maxAge: 60 * 60 * 24 * 30,
    cookie: { httpOnly: true, sameSite: 'lax', path: '/', secure: getRequestProtocol(event, { xForwardedProto: true }) === 'https' },
  }
}

/** Solo lee la cookie: quien no ha entrado nunca recibe una. */
export async function isLoggedIn(event: H3Event) {
  const sealed = getCookie(event, COOKIE)
  if (!sealed) return false
  const session = await unsealSession(event, await sessionConfig(event), sealed).catch(() => null)
  return session?.data?.ok === true
}

export async function logIn(event: H3Event) {
  await updateSession(event, await sessionConfig(event), { ok: true })
}

const digest = (text: string) => createHash('sha256').update(text).digest()
export const passwordMatches = (given: string) => timingSafeEqual(digest(given), digest(useRuntimeConfig().appPassword))
