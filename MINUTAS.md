# Minutas de Control de Riesgos

## Instalar en el proyecto existente

1. Abre el **SQL Editor del proyecto de Control de Riesgos** y ejecuta completo `minutas.sql`. La migración usa las cuentas y los catálogos existentes de Riesgos.
2. Publica en la carpeta de GitHub Pages `index.html`, `style.css`, `app.js`, `sw.js`, `minutas.js`, `minutas-excel.js` y `fflate.js`. Incluye `LICENCIA-FFLATE.txt` junto a la biblioteca.
3. Conserva `supabase-config.js`, los iconos y el manifiesto que ya estaban en tu sitio. Si la PWA instalada sigue mostrando la versión anterior, cierra sus ventanas y vuelve a abrirla en línea.

## Registrar y revisar

- **Minutas** abre en diciembre de 2026. Pulsa **Nueva minuta**, selecciona la fecha de la reunión y escribe el tema.
- La cuenta de analista toma la persona de su vinculación actual al catálogo de Riesgos o Investigación. El administrador puede elegir un analista activo de ambos catálogos.
- La vista previa del equipo asigna correlativos en orden ascendente por fecha de reunión. Si hay varias el mismo día, conserva el orden de registro. El código se forma como `DRIGCT-RT-178-2026`. Una inserción o corrección de fecha puede cambiar los números provisionales.
- El analista puede editar sus propios registros mientras el mes esté abierto. El administrador puede editar cualquier minuta del mes. **Actualizar vista** trae registros ingresados desde otras sesiones.
- Se usó **178** como primer correlativo provisional de diciembre porque la captura muestra hasta 177. Antes de cerrar, el administrador puede corregirlo con **Ajustar correlativo inicial** si noviembre terminó con otro número.

## Cerrar y exportar

- Solo el administrador ve **Cerrar mes y generar Excel**. Al confirmar, se guardan los correlativos definitivos y se bloquean el ingreso y la edición de ese mes.
- Si la vista previa cambió desde la última consulta, la app actualiza la vista para que el administrador revise el nuevo orden y confirme de nuevo.
- El archivo `Minutas_DRIGCT_2026-12.xlsx` incluye **CORRELATIVO, Fecha, MINUTA, TEMA y PERSONA**. **Descargar Excel final** permite obtenerlo otra vez.
- El administrador puede abrir el mes siguiente desde el selector después de cerrar el anterior. La numeración continúa dentro del mismo año y empieza en 1 al cambiar de año.

## Importar el historial y eliminar minutas

Ejecuta la versión actualizada de `minutas.sql` incluso si ya instalaste la anterior. Desde diciembre abierto, el administrador puede usar **Importar Excel de minutas** con un .xlsx que tenga CORRELATIVO, Fecha, MINUTA, TEMA y PERSONA (o ANALISTA).

La importación guarda las filas históricas hasta noviembre de 2026 y conserva su correlativo y el nombre de la persona tal como aparecen en el Excel. Consulta las minutas con el selector de mes. Las filas idénticas se omiten y un correlativo con datos distintos cancela la importación. Si hay historial de 2026, el mayor número histórico más uno fija el inicio de diciembre.

Mientras el mes esté abierto, **Editar → Eliminar minuta** permite al administrador eliminar cualquier minuta y a cada analista eliminar sus propios registros. La vista previa se renumera después de eliminar. El historial importado y los meses cerrados conservan sus números definitivos.
