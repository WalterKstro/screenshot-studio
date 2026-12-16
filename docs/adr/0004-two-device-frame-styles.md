# Dos estilos de Dispositivo: realista y genérico

El estilo realista usa los archivos de [mockup-device-frames](https://github.com/jamesjingyi/mockup-device-frames); el genérico son dibujos vectoriales propios. El repositorio de los realistas no tiene licencia y atribuye parte de sus marcos a Apple, cuyas reglas de uso no permiten inclinarlos ni agregarles sombra. Se aceptó ese riesgo por ser un proyecto personal, y el estilo genérico existe para no depender de ellos.

## Consequences

- Los archivos realistas no se incluyen en el repositorio de código ni en la imagen de Docker: viven en el almacenamiento de archivos.
- El estilo realista se puede desactivar por configuración, y debe desactivarse si la app se abre al público.
- Ambos estilos comparten la misma ficha: posición de la pantalla, esquinas, ancho y densidad de captura.
