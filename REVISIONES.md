[← Volver al proyecto](README.md)

# Revisión documental de casos

## Activar en Gestión de Riesgos

1. Entra al [SQL Editor de Gestión de Riesgos](https://supabase.com/dashboard/project/zcxbsquwihbgobvybhow/sql/new). Verifica el identificador `zcxbsquwihbgobvybhow`. Debe ser el proyecto que ya usa la aplicación, con `risk_access`, `risk_workspace` y las cuentas vinculadas.
2. Copia el contenido completo de [revisiones.sql](./revisiones.sql) desde la raíz del repositorio. Pégalo en una consulta nueva y pulsa **Run** una vez. No ejecutes los archivos de la carpeta `tests`. La migración es transaccional y se puede repetir. Si aparece un aviso por reemplazar políticas o un disparador, comprueba que correspondan a los nombres `risk_doc_*` de esta migración.
3. En **Storage → Buckets**, comprueba que `risk-reviews` sea **privado**. La migración crea el bucket, los permisos y las funciones. No agregues políticas de acceso público ni claves administrativas al sitio.
4. Cierra y vuelve a abrir la aplicación en línea para recibir la versión 31. En **Bandeja**, pulsa **Actualizar**. Si sigue el aviso de instalación, comprueba que ejecutaste el archivo en el proyecto correcto y que la consulta terminó sin errores.

La instalación conserva los casos, los reportes y las solicitudes de cierre anteriores. Mientras falte el script, el editor mantiene disponible el flujo anterior. El bucket `risk-reviews` queda reservado para este módulo. Si ya tienes otro bucket con ese nombre, revisa su contenido antes de ejecutar el script, ya que cambiará sus límites y permisos.

## Actualizar a la versión 31

1. Ejecuta de nuevo [revisiones.sql](./revisiones.sql) completo en el SQL Editor. El script conserva los casos y los adjuntos existentes. Actualiza tanto el bucket privado como la validación de la base de datos. Cambiar solo el bucket deja activo el límite anterior.
2. Verifica en **Storage** que el límite global del proyecto admita al menos 25 MiB y que el bucket privado `risk-reviews` permita 26 214 400 bytes por archivo. El [máximo global del plan gratuito](https://supabase.com/docs/guides/storage/uploads/file-limits) es de 50 MB por archivo. El espacio total de la organización se consulta en **Usage** y se comparte entre proyectos.
3. Vuelve a abrir la aplicación en línea y pulsa **Actualizar**. Comprueba que la bandeja indique **25 MB por archivo**. Usa un DOCX de prueba de entre 7 y 10 MB para comprobar la carga por partes, la descarga y la eliminación al cancelar la revisión de prueba.

El límite de nombres sigue siendo de 255 caracteres con la extensión. El sistema operativo puede acortar el nombre al guardar la descarga. La aplicación usa MB para mostrar unidades de 1 048 576 bytes (MiB).

Los documentos de más de 6 MiB se envían en [bloques mediante TUS](https://supabase.com/docs/guides/storage/uploads/resumable-uploads). Si hay un fallo transitorio, el envío puede reintentarse desde el último bloque confirmado mientras la ventana sigue abierta. Si cierras la aplicación, comprueba la bandeja y vuelve a seleccionar los archivos si el envío quedó incompleto.

Al volver a la bandeja en los 10 segundos siguientes a una consulta correcta, la aplicación reutiliza los datos de la sesión. **Actualizar** fuerza una nueva consulta. Los filtros y contadores se calculan sobre todos los casos aunque la lista muestre 50 por página.

## Comprobar el flujo

Usa un caso de prueba y documentos sin información sensible. La prueba de cierre modifica ese caso.

1. **Analista**. Abre **Bandeja → Por preparar → Preparar envío**. Adjunta uno o más DOCX y pulsa **Enviar a revisión**. Puedes proponer la fecha y el oficio si ya los tienes. El caso sigue abierto.
2. **Administrador**. Abre **Bandeja → Por revisar**. Descarga los archivos por nombre. En **Devolver con ajustes**, escribe las correcciones y, si hace falta, adjunta versiones comentadas. Pulsa **Devolver al analista**. Si devuelves solo comentarios, se mantienen los archivos actuales.
3. **Analista**. En **Por corregir**, consulta el comentario, descarga los documentos y envía la nueva versión completa. Cada nuevo lote sustituye al anterior una vez confirmados todos los archivos. Repite las rondas que necesites.
4. **Administrador**. Descarga cualquier copia que deba conservarse en el archivo institucional. Selecciona **Finalizar caso**, comprueba la fecha y el oficio y confirma. El cierre se registra con la fecha elegida. La acción **Cancelar revisión** también retira los documentos, pero deja el caso abierto para comenzar de nuevo.
5. Verifica que el caso figure en **Finalizados** y que los archivos de la prueba desaparezcan de Storage. Una cuenta ajena al caso no debe poder consultarlos. Si otra persona actuó antes, actualiza la bandeja para ver la versión vigente.

La bandeja cuenta cada matriz, investigación y seguimiento por separado. **Casos** conserva la línea de tiempo agrupada. Los indicadores de vencimiento se calculan con las fechas originales. Los permisos siguen la asignación actual de riesgos o investigación y el administrador del espacio.

## Espacio y eliminación

- Cada envío permite de 1 a 5 documentos de hasta 25 MiB cada uno, con nombres de hasta 255 caracteres, incluida la extensión .docx. Los archivos están en Storage. La base de datos guarda las referencias y el mensaje de la ronda vigente, que se retiran al completar el flujo. La revisión no es un archivo histórico.
- El navegador revisa la estructura básica del DOCX al subirlo y al descargarlo. Supabase limita el tamaño y el tipo MIME. No se incluye análisis antivirus. Abre únicamente archivos de confianza y conserva la vista protegida de Word.
- El pie de la bandeja del administrador suma los documentos de revisiones activas. No incluye cargas parciales, archivos en espera de limpieza, otros proyectos ni el tráfico de las descargas. Consulta **Usage** en Supabase para ver el consumo total de la organización.
- Al finalizar, cancelar o retirar un lote, la base de datos impide que los analistas sigan leyendo esa versión. La sesión del administrador borra los archivos retirados mediante la API de Storage al actualizar los datos, también justo después de confirmar un cierre. Si el navegador se cierra o falla la red, vuelve a entrar como administrador y pulsa **Actualizar**. No hay un proceso programado que borre archivos con todas las sesiones cerradas.
- Las cargas incompletas caducan tras una hora y se limpian en la siguiente actualización del administrador. Los casos que siguen en revisión conservan sus documentos, sin vencimiento automático. Las copias ya descargadas en equipos locales quedan fuera de este mecanismo.
- Un envío de cinco documentos al límite ocupa 125 MiB. Al reemplazarlo, la versión anterior y la nueva pueden sumar 250 MiB, además de los demás casos y cargas en espera de limpieza. Si falta espacio, actualiza la bandeja del administrador y revisa las revisiones que se puedan terminar o cancelar. Evita borrar filas de `storage.objects` manualmente.

## Pruebas locales

La [guía de pruebas locales](docs/configuracion.md#pruebas-locales) explica cómo comprobar el flujo con cuentas ficticias, PostgreSQL en memoria y almacenamiento simulado.
