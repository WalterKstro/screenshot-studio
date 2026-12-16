# App web con captura en el servidor

Una página web no puede capturar otro sitio a partir de su URL, así que la Captura la hace un Chromium que corre en el servidor. Elegimos una app web desplegada en la nube en lugar de una app de escritorio, porque el uso es personal, no hace falta capturar páginas con login y así no hay instaladores ni actualizaciones por sistema operativo.

## Considered Options

- **Escritorio (Electron)**: trae Chromium y accede a `localhost` y a sesiones iniciadas. Se descartó porque esas ventajas no pesan lo suficiente para este uso.
- **Móvil**: se descartó porque la pantalla es pequeña para componer y también necesitaría un servidor.

## Consequences

- El servidor desplegado no puede ver el `localhost` del usuario.
- El servidor abre URLs arbitrarias, así que debe rechazar direcciones internas y no puede quedar abierto a cualquiera.
