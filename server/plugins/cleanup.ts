// Al arrancar y cada hora, borra las imágenes que ya no usa ninguna Composición ni Plantilla
export default defineNitroPlugin((nitro) => {
  if (import.meta.prerender) return
  const run = async () => {
    try {
      const removed = await cleanUp(useFiles(), useStore())
      if (removed) console.info(`Imágenes sin uso borradas: ${removed}`)
    }
    catch (error) { console.error('No se pudieron revisar las imágenes sin uso', error) }
  }
  run()
  const timer = setInterval(run, 3_600_000)
  nitro.hooks.hook('close', () => clearInterval(timer))
})
