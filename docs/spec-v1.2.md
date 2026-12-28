# Screenshot Studio: especificación v1.2

Amplía `docs/spec.md` y `docs/spec-v1.1.md`, que siguen vigentes en todo lo que aquí no cambia. Términos en `GLOSSARY.md`. Sale de la auditoría de interfaz y flujo del 2026-12-28.

Estado: aprobada el 2026-12-28. Los cinco bloques están hechos y funcionan en local.

## Objetivo
Que ningún paso rompa lo que ya se veía bien ni deje sin salida. Mismo estilo visual. Solo escritorio, desde 1024 px de ancho.

## Orden
1. Cambio de Tamaño y lienzo.
2. Captura y errores.
3. Volver a las Plantillas.
4. Panel izquierdo y Ocultar.
5. Inicio, descarga y textos.

Cada bloque se entrega con sus pruebas y pasa las tres revisiones de GitHub.

## 1. Cambio de Tamaño y lienzo

### Tamaño
- El Conjunto escala como un bloque: las Escenas conservan su proporción y su arreglo.
- Sigue ocupando la misma parte de la imagen, medida en el lado que queda más justo, y su Centro visible conserva su lugar relativo. Si algo salía a propósito por un borde, sigue saliendo.
- Ir a otro Tamaño y volver deja todo como estaba, con 1 px de margen. Comprobado con las seis Plantillas y los seis Tamaños.
- Consecuencia aceptada: en 9:16, un Conjunto horizontal deja espacio libre arriba y abajo.
- La Escala se mantiene entre 10 y 300 %. Aplica igual al Tamaño personalizado.

### Escalar desde las esquinas
- La Escena seleccionada tiene cuatro tiradores. Su centro queda fijo, también si está inclinada. Un arrastre es un paso del Historial.
- El contorno y los tiradores solo se ven con el puntero sobre el lienzo o con el foco del teclado en él, haya una Escena o varias.
- El deslizador «Escala» sigue siendo la vía con teclado.

### Quitar
- Supr o Retroceso quitan la Escena seleccionada, con el foco en el lienzo. Con una sola Escena no hacen nada. Se puede deshacer.

### Nada se pierde
- Al mover una Escena, siempre queda dentro de la imagen una parte que se pueda agarrar.

### Teclado
- Enlace «Ir a la composición» al principio de la página. Hoy hacen falta 42 tabulaciones.

## 2. Captura y errores
- Mientras se recaptura, la imagen anterior se queda atenuada, con «Capturando…» encima. No se guarda ni se exporta.
- Si la recaptura falla y el sitio y la pantalla son los mismos, vuelve la imagen anterior y se muestra el error.
- «Copiar» y «Descargar» dicen qué esperan cuando están desactivados.
- Si el sitio falla en la página de Plantillas, la dirección se corrige ahí mismo, sin volver al inicio.

## 3. Volver a las Plantillas
- Volver del editor y elegir otra Plantilla cambia la misma Composición, con las reglas de «Cambiar plantilla». No crea otra.
- El Historial continúa: se puede deshacer.
- Capturar desde el inicio sigue creando una nueva. Si se recarga la página de Plantillas, también.

## 4. Panel izquierdo y Ocultar

### Panel
- Orden: Escenas, Sitio o imagen, Marco, Ángulo, Escala y posición, Ajuste fino.
- «Ajuste fino» contiene girar, las dos inclinaciones y la posición exacta. Empieza cerrado y el navegador recuerda cómo se dejó.
- Con dos Escenas, el panel baja de 1540 px a 1310. Se sigue desplazando a 1440 × 900, pero lo que se usa primero queda a la vista.

### Ocultar
- La ventana lista los Elementos ocultos de la Escena, cada uno con «Mostrar».
- Cada uno aparece con el principio de su texto, o como «Imagen» o «Elemento 2» si no tiene. El texto viene del sitio: se muestra solo como texto. Los guardados antes de esta versión no tienen nombre y aparecen numerados.
- «Deshacer», también con Cmd+Z o Ctrl+Z, recupera el último sin salir de la ventana.
- Lo guardado antes de esta versión se sigue abriendo, igual que los Respaldos.

## 5. Inicio, descarga y textos
- Inicio: formulario y Recientes en la misma columna. Con Composiciones guardadas se omite la explicación. Respaldo pasa a una línea discreta al final.
- Descarga: el nombre incluye las medidas, por ejemplo `nuxt.com-3200x1800.png`. Mientras se genera en 2x, avisa que tarda unos segundos (medido: 7 a 8 s, frente a 3 s en 1x).
- Cabecera en una sola fila desde 1024 px.
- «Agregar dispositivo» pasa a «Agregar escena». El control «Tamaño» de una Escena pasa a «Escala».

## Para después
Resaltar lo que se va a ocultar antes del clic, duplicar Escena, enviar atrás, zoom, y lo que sigue pendiente en la v1.1.

## Fuera de v1.2
Rediseño visual, móvil y tablet, y Plantillas distintas para cada Tamaño.
