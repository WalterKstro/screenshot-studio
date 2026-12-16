# La Exportación la genera el Chromium del servidor

La Composición se dibuja con HTML y CSS, y la Exportación es una fotografía en alta densidad de esa misma Composición tomada por el Chromium del servidor. Se descartó generarla en el navegador del usuario para que el resultado no dependa de su navegador, y porque Chromium ya es necesario para las Capturas.

## Consequences

- El editor y la Exportación deben usar el mismo componente para dibujar la Composición; si se separan, dejarán de coincidir.
- Chromium dibuja los elementos inclinados en 3D a baja resolución y luego los deforma, así que salen borrosos aunque se suba la densidad. Para evitarlo, cada Escena se compone 4 veces más grande y se reduce con `scale()` dentro de la misma transformación; además se fotografía al doble de densidad y se reduce al tamaño final. Comprobado en la rama `prototype/sharpness`.
- La Captura debe meterse unos píxeles bajo el Dispositivo; si encajan exactas, el Fondo asoma por la junta.
