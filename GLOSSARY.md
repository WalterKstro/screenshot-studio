# Screenshot Studio

Herramienta web personal que captura sitios a partir de su URL y los convierte en imágenes presentables. Entre paréntesis, el nombre de cada término en el código.

## Language

**Composición** (`Composition`):
El arte final: un Fondo con una a tres Escenas encima, en un Tamaño determinado. Es lo que se guarda, se reabre y se exporta.
_Avoid_: Proyecto, diseño, mockup, imagen final

**Captura** (`Capture`):
La imagen de una sola pantalla visible de un sitio, tomada al ancho real del tipo de pantalla elegido. Nunca es la página completa.
_Avoid_: Screenshot, pantallazo, foto

**Imagen propia** (`Upload`):
Una imagen que aporta el usuario y que ocupa el lugar de una Captura. Es la vía secundaria; la principal es la URL.
_Avoid_: Archivo, importación

**Elemento oculto** (`HiddenElement`):
Una parte del sitio que el usuario decide no mostrar en la Captura de una Escena, como un aviso o un chat.
_Avoid_: Bloqueo, filtro

**Escena** (`Layer`):
Una Captura o Imagen propia junto con su único Marco, su posición, su escala y su ángulo dentro de la Composición.
_Avoid_: Capa, elemento, objeto

**Escala** (`scale`):
Cuánto mide una Escena respecto a la medida con la que su Marco cabe cómodo en la Composición, que es el 100 %.
_Avoid_: Tamaño, zoom

**Conjunto** (`Group`):
Todas las Escenas de una Composición tomadas como un solo bloque. Al moverlo no cambia la distancia entre ellas; al cambiar el Tamaño, escalan juntas y conservan su proporción.
_Avoid_: Grupo, selección

**Centro visible** (`VisibleCenter`):
El punto medio de lo que se ve de una Escena o del Conjunto, ya con su ángulo y sin contar la sombra. Es el que decide si algo está centrado; en una Escena inclinada no coincide con su eje de giro.
_Avoid_: Centro, posición

**Guía** (`Guide`):
Línea que aparece en el editor mientras se mueve una Escena, o el Conjunto, y su Centro visible coincide con el de la Composición o el de otra Escena. No es parte de la Composición.
_Avoid_: Regla, línea de ayuda, cuadrícula

**Marco** (`Frame`):
Lo que rodea a una Captura. Es exactamente uno de tres: ninguno, navegador o Dispositivo.
_Avoid_: Mockup, borde, contenedor

**Dispositivo** (`Device`):
Un tipo de Marco que representa un monitor, una laptop, una tablet o un teléfono. Se ofrece en estilo realista, que imita un modelo concreto, o genérico.
_Avoid_: Mockup, equipo, pantalla

**Fondo** (`Background`):
Lo que se ve detrás de las Escenas: sólido, degradado, textura, imagen del usuario o transparente.
_Avoid_: Canvas, lienzo

**Degradado** (`Gradient`):
Un Fondo que pasa de un color a otro. Es lineal, si avanza en una dirección, o radial, si se abre en círculos desde su Foco.
_Avoid_: Gradiente, difuminado

**Foco** (`focus`):
El punto de la Composición desde el que se abre un Degradado radial.
_Avoid_: Centro, origen

**Alcance** (`reach`):
Hasta dónde se abre un Degradado radial desde su Foco. Completo, llega a la esquina más lejana.
_Avoid_: Radio, tamaño

**Plantilla** (`Template`):
Un arreglo ya resuelto que define Marcos, posiciones, ángulos, sombras, Fondo y Tamaño, sin Capturas. Se elige al empezar una Composición y se puede cambiar después por otra. Puede ser incluida o creada por el usuario a partir de una Composición, y ambas se pueden editar.
_Avoid_: Preset, tema, layout

**Historial** (`History`):
Los cambios hechos a una Composición desde que se abrió en el editor, en orden, para deshacerlos o rehacerlos. Cambiar de Plantilla es uno más. No se guarda con la Composición.
_Avoid_: Versiones, registro

**Tamaño** (`Size`):
Las dimensiones finales de la Composición: 16:9, 4:3, 1:1, 4:5, 9:16, Enlace (la vista previa al compartir una dirección) o personalizado.
_Avoid_: Resolución, formato, escala

**Exportación** (`Export`):
El archivo PNG, JPG o WebP que se genera a partir de una Composición, en 1x o 2x.
_Avoid_: Descarga, render

**Respaldo** (`Backup`):
Un archivo con todas las Composiciones, las Plantillas y sus imágenes, para guardarlo aparte y restaurarlo aquí o en otra instalación.
_Avoid_: Copia, exportación
