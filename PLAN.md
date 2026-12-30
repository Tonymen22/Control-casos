# Plan de trabajo

Entra como administrador en **Plan de trabajo**. En el teléfono, abre **Más**. Elige el año y pulsa un cuatrimestre para ver sus metas. Para empezar desde cero, elige **Otro año…** y añade la primera matriz.

## Cargar un plan existente

1. Pulsa **Importar** y selecciona los libros originales por cuatrimestre o el paquete inicial JSON. Puedes seleccionar varios años juntos.
2. En **Revisar importación**, comprueba los títulos, los avisos y las coincidencias propuestas. Desmarca las filas que quieras excluir. Puedes desactivar la vinculación automática de los títulos exactos.
3. Pulsa **Confirmar importación**. Los títulos ya presentes en ese año se omiten para conservar tus cambios. Si quieres corregir una fila importada, abre **Revisar**.
4. Selecciona **Por vincular** y pulsa **Vincular**. Busca por título, caso, correlativo u oficio y comprueba la referencia y la etapa. Si tienes dudas, deja la fila sin vínculo. El filtro se mantiene al guardar para continuar con la siguiente.
5. Abre **Revisar datos** en el selector de estado. Compara los datos previstos con **Excel original**, ajusta las fechas y marca las diferencias revisadas. Los filtros **Excel** permiten localizar registros por su estado original.

El sistema compara los títulos de las matrices y sus seguimientos sin distinguir mayúsculas, acentos ni puntuación. Solo propone vincular automáticamente coincidencias exactas únicas y disponibles. Las palabras en común y los posibles números de caso orientan la búsqueda manual. Un caso solo cuenta una vez por año. Si cambia la relación entre una matriz y su seguimiento, revisa los vínculos duplicados.

## Interpretar el avance

El cumplimiento se calcula dividiendo los seguimientos finalizados en el año del plan hasta la fecha de corte entre todas las matrices previstas en el período seleccionado. Incluye en el denominador las que faltan por vincular. Por ejemplo, si dos de ocho tienen cierre confirmado y tres siguen por vincular, el avance confirmado es del 25 %. Puede aumentar al completar los vínculos.

- **Sin iniciar** identifica una matriz vinculada sin seguimiento. Cuando esté cerrada puedes iniciar el seguimiento desde la fila.
- **En curso** indica un seguimiento abierto.
- **Finalizado** requiere el cierre del seguimiento con fecha válida del año. El cierre de la matriz y el estado del Excel por sí solos son insuficientes. Si hay varios cierres válidos, se toma el primero. El cuatrimestre corresponde a la programación y la fecha meta determina la puntualidad.
- **Plazo vencido** incluye toda fecha meta pasada sin cierre confirmado, incluso cuando falta vincular el caso. Puede coincidir con otros estados.
- **Revisar datos** incluye fechas meta faltantes, avisos sin revisar, vínculos duplicados y cierres sin fecha válida, futuros o de otros años.

La búsqueda y el filtro de responsable afectan al detalle. Los indicadores corresponden al año o cuatrimestre elegido. **Excel** descarga el año completo con un resumen por cuatrimestre y una hoja de detalle para análisis.

## Actualizar y generar

- **Añadir al plan** permite registrar una meta por título o buscar un caso. Ajusta cuatrimestre, fechas, responsable previsto, dependencia, riesgos y observaciones. El enlace al correlativo abre la línea de tiempo.
- **Matrices fuera del plan** ofrece matrices cerradas sin vínculo en el año que aún no tienen seguimiento o tienen uno abierto o cerrado en ese año. Revisa primero las filas por vincular. Selecciona una o varias matrices y elige el cuatrimestre. La propuesta inicial utiliza el mes siguiente al cierre, o el primer cuatrimestre si la fecha queda fuera del año.
- **Retirar del plan** conserva el caso y sus documentos. **Quitar vínculo** mantiene la meta en el plan. El avance se recalcula con los casos del espacio al guardar o actualizar.

## Formato y almacenamiento

Se admiten hasta diez archivos por carga y 10 MB por archivo. El libro de origen tiene el título y el año en B, encabezados de cuatrimestre en H y seis filas por matriz. Se leen número en B, título en C, riesgos en D, responsable en E, actividad en F, dependencia en G y fechas en H e I. Se conserva el estado calculado disponible en J de la segunda fila. Si aparece un número de once dígitos en J de la primera fila, se usa como pista. La exportación de análisis tiene otro formato y no sirve para reimportar.

Se propone el año del encabezado para las fechas de inicio y meta que corresponden a otro año. Las fechas inválidas quedan en blanco. Se conserva el contenido original de los hitos para comprobarlo.

Los archivos se leen en el navegador. Al confirmar se guardan los datos seleccionados en `risk_workspace.payload.workPlan`, con el control de revisiones del espacio. La función utiliza el esquema existente de Supabase. Los libros, las rutas de red y los documentos de revisión quedan fuera del plan. Trata los paquetes de carga y las exportaciones como información interna.
