# Screenshot Studio

App web personal que convierte la URL de un sitio en una imagen nítida dentro de un dispositivo. Términos en `GLOSSARY.md`, alcance en `docs/spec.md`, `docs/spec-v1.1.md` y `docs/spec-v1.2.md`, decisiones en `docs/adr/`.

## Usarla con Docker

```sh
cp .env.example .env        # y escribe una contraseña de 12 caracteres o más
docker compose build        # con Kiri, si falla por buildx: DOCKER_BUILDKIT=0 docker build -t screenshot-studio .
docker compose up -d        # http://localhost:3000
```

Al arrancar por primera vez descarga los marcos realistas a la carpeta de datos. Con `NUXT_PUBLIC_REALISTIC_FRAMES=false` no se descargan y solo queda el estilo genérico; hazlo si abres la app al público (ADR 0004).

## Desarrollo

Requiere Bun 1.4.2.

```sh
bun install
bunx playwright install --only-shell chromium
bun scripts/fetch-frames.ts
bun run dev
```

`bun run test` ejecuta las pruebas, `bun run typecheck` revisa los tipos y `bun run test:flow` construye la app y la recorre de la dirección a la imagen descargada, con un sitio de ejemplo local. GitHub ejecuta las tres en cada cambio.

## Desplegar

Sirve cualquier proveedor con Docker y disco persistente: monta el disco en `/data` y define `NUXT_APP_PASSWORD`. Esa carpeta contiene todo lo guardado (`studio.db` y las imágenes): para mudar la app entera, cópiala con la app detenida. Para lo demás basta «Descargar respaldo», en el inicio: un ZIP con las composiciones, plantillas e imágenes que se restaura en cualquier otra instalación. El puerto se toma de `PORT` (3000 por defecto).

Chromium se aísla con su propio sandbox, y Docker lo bloquea por defecto. `docker-compose.yml` lo permite con `docker-seccomp.json`, que es el perfil estándar de Docker más `clone`, `setns` y `unshare`. Si el proveedor no deja cambiar ese perfil, las capturas fallarán con "No usable sandbox"; `NUXT_CHROMIUM_SANDBOX=false` las habilita a cambio de perder esa capa de protección.
