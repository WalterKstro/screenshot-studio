# Screenshot Studio: especificación v1

Términos en `GLOSSARY.md`. Motivos de las decisiones en `docs/adr/`. Lo que sigue está en `docs/spec-v1.1.md`.

## Objetivo
App web personal. Convierte una URL en una imagen nítida y presentable para portafolio. Interfaz en español, en navegador de escritorio.

## Flujo
1. **Inicio**: campo de URL; debajo, Composiciones recientes. Subir imagen propia es una opción secundaria.
2. **Plantillas**: se muestran con el sitio ya puesto. Se hace una Captura por cada tipo de pantalla que usan, de una en una, y se puede elegir sin esperar a todas. Una Imagen propia también pasa por aquí.
3. **Editor**: Composición al centro; paneles con Marco, Ángulo, Plantilla, Fondo y Tamaño.
4. **Exportar**: botón siempre visible.

## Captura
- Una pantalla visible; inicio de la página por defecto, u otra posición indicada.
- Se toma al ancho y densidad del Dispositivo.
- Espera a que cargue, oculta avisos de cookies comunes. Espera configurable y botón "volver a capturar".
- Solo sitios accesibles desde internet. Rechaza direcciones internas, también tras redirecciones.
- Pocas capturas a la vez, para limitar memoria.
- El sitio capturado no es de confianza: nada de lo que devuelva se inserta como HTML o CSS. El color de la franja superior se toma de los píxeles de la Captura, no de la página.
- Chromium corre con su sandbox activo y con un usuario sin privilegios. La Composición se dibuja en un contexto aparte del que abre sitios.

## Composición
- 1 a 3 Escenas. Misma URL por defecto, editable en cada una.
- Marco: ninguno, navegador (claro u oscuro, URL opcional) o Dispositivo.
- Mover, escalar, girar e inclinar en 3D. Sombra y esquinas redondeadas.
- Centrado es lo que se ve centrado: cuenta el Centro visible, no el eje de giro. Cambiar ángulo, tamaño o Marco no vuelve a centrar.
- Al arrastrar, la Escena se pega al centro de la Composición o al de otra Escena a 8 px de pantalla, y una Guía lo señala. Con Cmd o Ctrl no se pega. Con Mayús se mueve el Conjunto.
- Las flechas se detienen en los centros que cruzan; los deslizadores solo muestran la Guía.
- Botones para centrar la Escena en cada eje, o el Conjunto en ambos; indican si ya está centrado.
- Notch y Dynamic Island: franja superior del color del sitio y Captura debajo; en iPhone, con hora y batería.

## Dispositivos
Estilos realista y genérico. Medidas tomadas de los archivos realistas.

| Dispositivo | Pantalla (px) | Ancho CSS | Densidad |
|---|---|---|---|
| MacBook Pro 14" | 3024 x 1964 | 1512 | 2 |
| iMac 24" | 4480 x 2520 (aprox.) | 2240 | 2 |
| iPad Pro 11" horizontal | 2420 x 1668 | 1210 | 2 |
| iPhone 18 Pro | 1206 x 2622 | 402 | 3 |

## Fondos
Sólido, degradado, textura, imagen del usuario, transparente. Colores sugeridos desde la Captura.

- Degradado: dos colores, lineal o radial, con botón para invertirlos. El lineal tiene dirección; el radial es siempre un círculo, con Foco y Alcance.
- El Foco se guarda en proporción al Tamaño. Con Alcance de 100 %, el segundo color llega justo a la esquina más lejana.
- Cambiar de forma conserva los colores. Mientras el editor siga abierto, también se recuerda el último ajuste de cada forma; solo se guarda la que está en uso.

## Exportación
PNG, JPG, WebP. 16:9, 4:3, 1:1 o personalizado. 1x o 2x. JPG no admite fondo transparente.

## Plantillas
Seis incluidas, editables y restaurables. Se pueden crear a partir de una Composición. Editar una Plantilla no cambia Composiciones existentes.

- Incluidas: Laptop, Laptop y teléfono, Todas las pantallas, Laptop en ángulo, Teléfono en ángulo y Navegador.
- Se crean y se editan desde el editor, con «Guardar como plantilla»: una nueva con nombre, o reemplazar una existente.
- Guardan Marcos, posiciones, ángulos, sombras, Fondo y Tamaño. Nunca el sitio ni las imágenes de las Escenas.
- Las del usuario se borran; las incluidas se restauran.
- Se puede cambiar de Plantilla desde el editor, en una ventana que las muestra con las imágenes ya puestas. La ventana solo sirve para elegir y no marca cuál es la actual.
- Cambiarla conserva la Composición, su sitio, sus imágenes y el formato de descarga. Las imágenes van primero a la Escena de su mismo tipo de pantalla y las demás en orden; las Escenas de más muestran el sitio principal, o la Imagen propia si no hay sitio.
- «Deshacer» retrocede un cambio de Plantilla cada vez, junto con lo que se haya retocado después. Mientras el editor siga abierto, también se recuerdan las imágenes que se quedaron sin Escena.

## Guardado
Automático. Composiciones y Plantillas tras una interfaz; archivos tras otra (ADR 0003).

- Una Composición se crea al tener su primera imagen, se guarda 1 s después de cada cambio y al salir, y tiene su propia dirección (`/editor/<id>`).
- Capturar desde el inicio siempre crea una nueva. En recientes se identifican por sitio y fecha, y se pueden abrir, duplicar y borrar.
- En dos pestañas gana el último cambio. Guardar una Composición borrada no la revive.
- Una Composición se conserva hasta que el usuario la borra. Una imagen se borra cuando lleva 24 h sin que nada guardado la use.

## Acceso
Una contraseña, por variable de entorno. Sin cuentas.

## Stack
Nuxt 4, TypeScript, Tailwind, Bun, Playwright, SQLite, Docker. Destino del despliegue en el ADR 0006. Sin API exclusivas de Bun, para poder volver a Node.

## Orden
1. Prototipo: nitidez con inclinación 3D y Bun + Playwright en Docker (hecho: ambos funcionan, ver ADR 0002).
2. Flujo mínimo desplegado: contraseña, URL, Captura, un Marco, un Fondo, exportar (construido y probado en Docker local; falta desplegar).
3. Editor completo (construido y probado en Docker local).
4. Guardado y recientes (construido y probado en Docker local).
5. Plantillas (construido y probado en Docker local).

## Fuera de v1
Texto, modelos 3D, página completa, sitios con login, cuentas, otros idiomas.
