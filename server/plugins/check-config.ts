// Sin contraseña la app quedaría abierta a cualquiera: mejor que no arranque
export default defineNitroPlugin(() => {
  if (import.meta.prerender) return
  if (String(useRuntimeConfig().appPassword).length < MIN_PASSWORD) {
    console.error(`Falta NUXT_APP_PASSWORD o tiene menos de ${MIN_PASSWORD} caracteres. Ver .env.example`)
    process.exit(1)
  }
})
