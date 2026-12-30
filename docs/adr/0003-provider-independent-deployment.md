# Despliegue independiente del proveedor

> El destino pasó a ser Cloudflare Containers (ADR 0005) y después un VPS propio con Dokploy: ver ADR 0006.

La app se despliega primero en Railway, pero debe poder moverse a otra nube con poco esfuerzo. Por eso se empaqueta en una imagen de Docker, se configura solo con variables de entorno y no usa servicios exclusivos de un proveedor.

El guardado queda detrás de dos interfaces propias: una para los datos (Composiciones y Plantillas) y otra para los archivos (Capturas, Imágenes propias y Marcos). El resto del código no sabe qué hay detrás. La primera versión usa SQLite y una carpeta en disco; cada Composición se guarda como un documento completo, para que cambiar de base de datos no implique rediseñar tablas.

## Consequences

- Mudarse a un proveedor con disco persistente es copiar una carpeta y arrancar la misma imagen.
- Mudarse a uno sin disco requiere escribir otra implementación de esas dos interfaces (por ejemplo, Postgres y S3) y migrar los datos. No se construye hasta que haga falta.
- Con SQLite solo puede correr una instancia a la vez, lo cual basta para un uso personal.
