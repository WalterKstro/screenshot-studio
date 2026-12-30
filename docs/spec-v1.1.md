# Screenshot Studio: especificación v1.1

Amplía `docs/spec.md`, que sigue vigente en todo lo que aquí no cambia. Términos en `GLOSSARY.md`. Motivos de las decisiones en `docs/adr/`.

## Objetivo
Que la Captura salga bien a la primera, que editar no dé miedo y que preparar varios proyectos del portafolio sea rápido. Sigue siendo una app personal, de un solo usuario y sin fines comerciales. El portafolio va primero, sin cerrar la puerta a redes sociales y vistas previas de enlaces.

## Orden
0. Base: prueba del flujo completo.
1. Captura y edición.
2. Respaldo.
3. Salida rápida.
4. Varias URLs.
5. Cloudflare, opcional.

Los bloques 0 a 4 están hechos, funcionan en Docker local y no cuestan nada. El 5 empieza solo cuando se decida pagar.

## 0. Base
- Una prueba recorre el flujo real: entrar, capturar, elegir Plantilla, editar y descargar. Comprueba que la imagen tenga el Tamaño pedido y contenga la Captura.
- Usa un sitio de ejemplo local, no uno de internet.
- Corre en GitHub en cada cambio, junto con las demás pruebas y la revisión de tipos.
- La app rechaza direcciones internas, así que la prueba necesita un permiso especial. Ese permiso solo existe en el código de pruebas: nunca como variable de entorno ni opción de la app.

## 1. Captura y edición

### Avisos de cookies
- Se ocultan. La app nunca acepta ni rechaza nada en nombre del usuario.
- Se amplía la lista de avisos conocidos y se detectan otros por cómo se ven: algo fijo sobre la página, con texto de cookies o consentimiento.
- También se quita el velo que oscurece la página detrás del aviso.
- Caso de prueba: theguardian.com, donde hoy el aviso tapa media Captura.

### Contenido tardío
- Si quedan imágenes visibles por cargar, la Captura espera hasta 8 s más. Un sitio que ya cargó no tarda más que hoy.
- Si al terminar sigue faltando algo, la Captura se usa igual y la app lo avisa.
- No resuelve airbnb.com: aun esperando 12 s, el sitio no entrega los alojamientos a este navegador ni deja nada pendiente que se pueda detectar. Para casos así está la Imagen propia.

### Ocultar con un clic
- El usuario hace clic sobre lo que estorba en la Captura; la app lo oculta y vuelve a capturar.
- Los Elementos ocultos se guardan en cada Escena, porque la versión móvil y la de escritorio suelen ser distintas. Se pueden volver a mostrar.
- Si un Elemento oculto ya no existe en el sitio, se ignora.

### Historial
- Un solo Historial para todos los cambios de la Composición: sitio, Escenas, Marcos, ángulos, Fondo, Tamaño y Plantilla. Sustituye a «Deshacer cambio de plantilla».
- Botones, Cmd+Z y Cmd+Mayús+Z; con Ctrl fuera de Mac. Al escribir en un campo, el atajo deshace el texto.
- Un arrastre, un movimiento de deslizador o una tecla mantenida cuentan como un paso.
- Dura mientras el editor siga abierto. Hacer un cambio después de deshacer descarta lo que se podía rehacer.
- Deshacer recupera la Captura anterior sin volver a capturar, salvo que ya se haya borrado.
- Elegir otra Escena, el formato o la resolución de descarga no son pasos.

## 2. Respaldo
- «Descargar respaldo» entrega un ZIP, por ejemplo `screenshot-studio-2026-12-28.zip`:
  - `respaldo.json`: versión del formato, fecha, Composiciones y Plantillas.
  - `imagenes/`: Capturas e Imágenes propias en uso, en PNG.
- No incluye la contraseña, el secreto de las sesiones ni los Marcos realistas.
- «Restaurar respaldo» reemplaza todo lo guardado y pide confirmación antes.
- Primero se revisa el archivo entero: versión, documentos e imágenes. Si algo falta o no es válido, no se cambia nada.
- El mismo archivo sirve para pasar los datos de la Mac a Cloudflare.

## 3. Salida rápida
- «Copiar» pone la Exportación en el portapapeles, a la resolución elegida y siempre en PNG, que es lo que admiten los navegadores.
- Tamaños nuevos: 9:16 (1080 × 1920), 4:5 (1200 × 1500) y Enlace (1200 × 630).
- Una Exportación no espera a las Capturas en curso. Como mucho hay un Chromium capturando y otro exportando, para limitar memoria.

## 4. Varias URLs
- En el inicio se pueden pegar hasta 10 direcciones, una por línea. Las repetidas se ignoran y las que no son válidas se señalan antes de empezar.
- Se elige una sola Plantilla, que se muestra con el primer sitio.
- Cada sitio da lugar a su propia Composición, independiente de las demás: cambiar una no cambia otra.
- Cada Composición aparece en recientes cuando tiene todas sus Capturas, así que se puede abrir y editar mientras siguen las demás.
- Un grupo nuevo espera su turno detrás del que esté en marcha.
- Si un sitio falla, no se crea su Composición: se muestra el error con «Reintentar» y se sigue con los demás.

## 5. Cloudflare, opcional
> Descartado: el destino es un VPS propio con Dokploy (ADR 0006).

Motivos en el ADR 0005.

1. **Prueba previa.** En un contenedor real: Chromium abre con su sandbox activo, la Exportación es tan nítida como en local y los tiempos son aceptables. Si el sandbox no funciona, se detiene aquí y se vuelve a decidir.
2. **Guardado.** Datos en D1 y archivos en R2, detrás de las dos interfaces del ADR 0003. SQLite y la carpeta en disco se conservan para desarrollo.
   - El acceso a datos pasa a ser asíncrono.
   - R2 no permite cambiar la fecha de un archivo: hay que registrar de otra forma desde cuándo no se usa una imagen.
   - El secreto de las sesiones y los Marcos realistas también van a R2, porque el disco del contenedor se borra al dormirse.
3. **Acceso.** Límite de intentos de contraseña.
4. **Costo.** El contenedor se duerme al no usarse y hay una alerta de presupuesto.

## Supuestos
No se hablaron de forma explícita; se pueden cambiar sin rehacer nada:
- Medidas exactas de 9:16 y 4:5.
- El formato y la resolución de descarga quedan fuera del Historial.
- Las varias URLs se procesan con la pestaña abierta; si se cierra, las que falten no se capturan.

## Para después
Escalar desde el lienzo, enviar atrás, duplicar Escena, más atajos, zoom, modo oscuro del sitio, elegir visualmente cuánto bajar, nombrar y buscar Composiciones, volver a capturar las antiguas, pegar o arrastrar imágenes, Fondo sugerido, nombres de archivo distintos, capturar dos pantallas a la vez y reutilizar miniaturas.

## Fuera de v1.1
Exportar varios Tamaños a la vez, series enlazadas y todo lo que ya excluía la v1: texto, modelos 3D, página completa, sitios con login, cuentas y otros idiomas.
