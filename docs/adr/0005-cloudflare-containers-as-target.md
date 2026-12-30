# Si se despliega, será en Cloudflare Containers

> El destino pasó a ser un VPS propio con Dokploy: ver ADR 0006.

La app corre en Docker local, que es gratis y basta para un solo usuario. Cuando haga falta usarla sin la Mac, el destino será Cloudflare Containers, con D1 para los datos y R2 para los archivos. Sustituye la decisión de empezar por Railway (ADR 0003); el resto de aquella sigue en pie.

Se decidió por el sandbox de Chromium, que abre sitios no confiables: en Cloudflare cada contenedor corre en una microVM con su propio kernel, mientras que en Railway hay reportes de que ese sandbox falla. Que funcione en Cloudflare está **sin comprobar**, y es lo primero que se prueba antes de adaptar nada.

## Considered Options

- **Railway**: casi no requiere cambios, porque tiene disco persistente. Se descartó porque quizá obligaría a desactivar el sandbox.
- **Cloudflare gratis (Workers y Browser Run)**: no incluye contenedores. Habría que rehacer la Captura, la Exportación y el procesado de imágenes, mantener dos versiones de cada una y volver a comprobar la nitidez.
- **Máquina gratuita de Oracle**: admite la imagen tal cual. Se descartó por tener que mantener un servidor, que además Oracle puede retirar por inactividad.

## Consequences

- Cuesta 5 USD al mes por cuenta, más lo que exceda el uso incluido. Hasta decidir pagarlo no se despliega.
- El disco del contenedor se borra al dormirse, así que hay que escribir la segunda implementación de las dos interfaces del ADR 0003.
- La imagen de Docker sigue siendo la misma en local y en la nube.
- Precios y límites consultados en diciembre de 2026; hay que revisarlos antes de desplegar.
