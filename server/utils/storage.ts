import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

/** Único acceso a archivos de la app (ADR 0003). Para usar S3 u otro servicio, basta otra implementación. */
export interface FileStorage {
  read(key: string): Promise<Buffer | null>
  write(key: string, data: Buffer): Promise<void>
}

const KEY = /^((captures|frames)\/[a-z0-9-]+\.png|secrets\/[a-z]+)$/

export class DiskStorage implements FileStorage {
  constructor(private root: string) {}

  private path(key: string) {
    if (!KEY.test(key)) throw new Error(`Clave no válida: ${key}`)
    return resolve(this.root, key)
  }

  async read(key: string) {
    try { return await readFile(this.path(key)) }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  async write(key: string, data: Buffer) {
    const path = this.path(key)
    await mkdir(dirname(path), { recursive: true })
    // Escribir y renombrar: nunca queda un archivo a medias
    await writeFile(`${path}.tmp`, data, { mode: 0o600 })
    await rename(`${path}.tmp`, path)
  }
}

let storage: FileStorage | undefined
export const useFiles = () => storage ??= new DiskStorage(useRuntimeConfig().dataDir)
