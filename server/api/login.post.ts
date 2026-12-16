import * as z from 'zod'

const body = z.object({ password: z.string().max(500) })

export default defineEventHandler(async (event) => {
  const { data } = await readValidatedBody(event, body.safeParse)
  if (!data || !passwordMatches(data.password)) {
    await new Promise(resolve => setTimeout(resolve, 700))
    throw createError({ statusCode: 401, message: 'La contraseña no es correcta.' })
  }
  const session = await useAuth(event)
  await session.update({ ok: true })
  return { ok: true }
})
