# El destino es un VPS propio con Dokploy

La app se despliega en un VPS que ya se paga para otros proyectos (6 vCPU, 12 GB de RAM, Ubuntu 24), administrado con Dokploy. Sustituye a Cloudflare Containers (ADR 0005): tener que mantener un servidor era el motivo para descartar una máquina propia, y ese servidor ya existe.

Se usa el mismo `docker-compose.yml` que en local, con un disco persistente. No hacen falta D1, R2 ni la segunda implementación del guardado que pedía el ADR 0005.

Que el sandbox de Chromium funcione ahí está **sin comprobar**: Ubuntu 24.04 restringe con AppArmor los permisos que usa. Es lo primero que se prueba al desplegar.

## Consequences

- El servicio debe ser de tipo Compose (`docker-compose`): es el que aplica `docker-seccomp.json`.
- Se pierde la microVM de Cloudflare: el contenedor comparte kernel con Dokploy y los demás proyectos del servidor. Por eso el sandbox de Chromium no se desactiva para salir del paso.
- Las actualizaciones del servidor y las copias del volumen corren por cuenta propia.
- Exportar puede ocupar unos 2,3 GB de memoria en el peor caso (2400×2400 a 2x con 3 Escenas, medido en local en diciembre de 2026); en reposo, unos 230 MB.
