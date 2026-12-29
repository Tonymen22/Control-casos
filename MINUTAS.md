[← Volver al proyecto](README.md)

# Minutas de Gestión de Riesgos

## Antes de empezar

Entra en **Minutas**. Si eres administrador y usas el móvil, abre **Más → Minutas**. Para ver los registros de otras sesiones pulsa **Actualizar vista**.

La aplicación necesita las funciones de Minutas en Supabase. Los scripts `minutas.sql` y `minutas-vincular-analistas.sql` mencionados en la interfaz no se incluyen en este repositorio. Si estás preparando otra instalación o ves un aviso de configuración, consulta los [requisitos de la base de datos](docs/configuracion.md#requisitos-para-una-instalación-nueva).

## Registrar y revisar

- **Minutas** abre en diciembre de 2026. Pulsa **Nueva minuta**, selecciona la fecha de la reunión y escribe el tema.
- La cuenta de analista toma la persona de su vinculación actual al catálogo de Riesgos o Investigación. El administrador puede elegir un analista activo de ambos catálogos.
- La vista previa del equipo asigna correlativos en orden ascendente por fecha de reunión. Si hay varias el mismo día, conserva el orden de registro. El código se forma como `DRIGCT-RT-178-2026`. Una inserción o corrección de fecha puede cambiar los números provisionales.
- El analista puede editar sus propios registros mientras el mes esté abierto. El administrador puede editar cualquier minuta del mes. **Actualizar vista** trae registros ingresados desde otras sesiones.
- Antes de cerrar diciembre de 2026, comprueba que el primer correlativo continúe la numeración de noviembre. El administrador puede corregirlo con **Ajustar correlativo inicial**.

## Cerrar y exportar

- Solo el administrador ve **Cerrar mes y generar Excel**. Al confirmar, se guardan los correlativos definitivos y se bloquean el ingreso y la edición de ese mes.
- Si la vista previa cambió desde la última consulta, la app actualiza la vista para que el administrador revise el nuevo orden y confirme de nuevo.
- El archivo `Minutas_DRIGCT_2026-12.xlsx` incluye **CORRELATIVO, Fecha, MINUTA, TEMA y PERSONA**. **Descargar Excel final** permite obtenerlo otra vez.
- El administrador puede abrir el mes siguiente desde el selector después de cerrar el anterior. La numeración continúa dentro del mismo año y empieza en 1 al cambiar de año.

## Importar el historial y eliminar minutas

Mientras diciembre de 2026 esté abierto, el administrador puede usar **Importar Excel de minutas** con un .xlsx que tenga CORRELATIVO, Fecha, MINUTA, TEMA y PERSONA (o ANALISTA).

La importación guarda las filas históricas hasta noviembre de 2026 y conserva su correlativo y el nombre de la persona tal como aparecen en el Excel. Consulta las minutas con el selector de mes. Las filas idénticas se omiten y un correlativo con datos distintos cancela la importación. Si hay historial de 2026, el mayor número histórico más uno fija el inicio de diciembre.

Mientras el mes esté abierto, **Editar → Eliminar minuta** permite al administrador eliminar cualquier minuta y a cada analista eliminar sus propios registros. La vista previa se renumera después de eliminar. El historial importado y los meses cerrados conservan sus números definitivos.

## Vincular las minutas importadas

1. Como administrador, abre **Vincular analistas** y elige **Mes seleccionado** o **Todo el historial**.
2. Para cada nombre importado, elige la persona correspondiente del catálogo. Si falta, agrégala en **Catálogos**.
3. Abre **Revisar minutas** para excluir las reuniones que correspondan a otra persona con el mismo nombre.
4. Verifica la cantidad y pulsa **Vincular seleccionadas**.

Para consultar las entregas, usa **Reporte de minutas** y selecciona el rango de fechas.
