import { mkdir, readdir, readFile, rename, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

/** Único acceso a archivos de la app (ADR 0003). Para usar S3 u otro servicio, basta otra implementación. */
export interface FileStorage {
  read(key: string): Promise<Buffer | null>
  write(key: string, data: Buffer): Promise<void>
  /** Archivos de una carpeta, con la fecha (en ms) en que se escribieron o se marcaron por última vez */
  list(folder: 'captures'): Promise<{ key: string, date: number }[]>
  /** Cambia la fecha de un archivo */
  mark(key: string, date: number): Promise<void>
  remove(key: string): Promise<void>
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

  async list(folder: 'captures') {
    const names = await readdir(resolve(this.root, folder)).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return []
      throw error
    })
    const keys = names.map(name => `${folder}/${name}`).filter(key => KEY.test(key))
    return Promise.all(keys.map(async key => ({ key, date: (await stat(this.path(key))).mtimeMs })))
  }

  async mark(key: string, date: number) {
    await utimes(this.path(key), new Date(date), new Date(date))
  }

  async remove(key: string) {
    await rm(this.path(key), { force: true })
  }
}

let storage: FileStorage | undefined
export const useFiles = () => storage ??= new DiskStorage(useRuntimeConfig().dataDir)
