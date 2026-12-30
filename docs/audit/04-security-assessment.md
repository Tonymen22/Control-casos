# Confidencialidad, identidad y seguridad

## Matriz de permisos observados

Lectura de configuración y código, no una prueba activa de denegación en producción. A = administrador, R = riesgos, I = investigación. La cuenta de plataforma y el propietario de base de datos quedan fuera de estos roles.

| Recurso | Anónimo | Autenticado sin membresía | R | I | A |
|---|---|---|---|---|---|
| Alta, recuperación y sesión | Solicita verificación | Gestiona su identidad | Propia | Propia | Propia |
| Membresía directa | Sin lectura | Sin fila propia | Lee propia | Lee propia | Lee propia |
| Espacio y plan | Ninguno | Ninguno | Sin acceso directo | Sin acceso directo | Lee, crea y actualiza su agregado |
| Casos e historial | Ninguno | Sin datos de equipo | Asignación por persona | Asignación por investigador | Todos los del espacio |
| Edición por RPC de analista | Ninguna | Denegada por membresía | Campos acotados y solicitud | Campos acotados y solicitud | Usa escritura administrativa |
| Indicadores globales | Ninguno | Sin datos institucionales previstos | Agregados del equipo | Agregados del equipo | Vista de equipo |
| Minutas | Ninguna | Sin membresía válida | Vista mensual del equipo, alta propia y edición/baja de propias abiertas | Igual según grupo | Gestión, importación, vinculación y cierre |
| Revisión y descarga | Ninguna | Sin lote autorizado | Caso abierto asignado | Caso abierto asignado | Casos del equipo, devolución, cancelación y cierre |
| Storage | Sin política permisiva de equipo | Sin caso autorizado | Carga preparada propia y lectura autorizada | Igual | Carga, lectura y limpieza de retirados |
| Catálogos y altas | Ninguno | Ninguno | Referencias permitidas | Referencias permitidas | Catálogos del espacio. Alta por RPC pendiente de reconciliación |
| Backups y DDL | Ninguno | Ninguno | Ninguno | Ninguno | Ninguno por el rol de aplicación |

**Decisión pendiente.** Aprobar por escrito si las minutas de equipo y los desgloses agregados por persona o departamento son necesarios para ambos grupos. Una restricción de edición no equivale a confidencialidad de lectura. Suprimir grupos pequeños o proyectar solo campos necesarios si la institución no autoriza ese alcance.

### Identidad

acceso.js 15–35 y 151–260, app.js 240–266, 2113–2118 y 2313–2338. Alta y reenvío mediante Auth, confirmación por correo y recuperación con actualización de contraseña. No se acepta un rol del formulario. El control efectivo reside en la membresía. Sin ella la interfaz se detiene y las consultas revisadas no conceden un espacio. Comprobar en staging cada función aun sin la interfaz. La calidad de contraseña de la UI no demuestra la política del proveedor. Revisar dominios exactos de redirección, entrega SMTP, caducidad y uso único, respuestas de error uniformes, límites de frecuencia, protección automatizada y detección de contraseñas expuestas. Los mensajes diferencian correo sin confirmar y fallos generales. No se probó enumeración.

Exigir MFA con nivel de garantía verificado en servidor para administración y exportaciones sensibles, recuperación de factores bajo doble control y dos custodios distintos. Definir inactividad, duración absoluta, revocación, baja y tratamiento de tokens ya emitidos. El cierre usa alcance local. No equivale a revocar todos los dispositivos. La bandera activa del catálogo no sustituye la baja de la membresía. No usar metadatos editables de identidad como permiso.

### Datos, API y funciones

- [Inventario de ACL y funciones](11-database-schema-drift.md). Las funciones elevadas necesitan comprobar identidad, espacio, acción y objeto en cada llamada, incluso para agregados, historial y datos vinculados. Las consultas de usuario usan parámetros. Sin dictamen general sobre inyección ni sobre funciones fuera de los esquemas revisados. Retirar contratos duplicados tras analizar consumidores. Verificar restricciones de plataforma y roles por defecto.
- Limitar paginación, bytes, filas, adjuntos acumulados, CPU y tiempo de consulta por actor y espacio. Acotar reintentos y devolver errores estables con ID de soporte. Registrar rechazos sin guardar cargas. El control de interfaz y los límites por archivo no acotan por sí mismos todas las llamadas.
- Separar lectura, modificación y administración de usuarios. Revalidar membresía activa bajo bloqueo durante cambios sensibles. Toda excepción de soporte debe caducar y ser revisada.

### Navegador, PWA y privacidad

El render combina plantillas HTML con funciones de escape y textContent. app.js 148–151, 1560–1569, plan.js 180–233, acceso.js 40–115 y revisiones.js 300–390 requieren pruebas de texto, atributo y URL. La existencia de sumideros HTML no acredita XSS. Sustituir interpolaciones de datos por nodos de texto y atributos validados. No se constató una CSP declarada en index.html. El diagnóstico local sí declara CSP limitada y usa código inline. Ensayar una política restrictiva en staging y eliminar dependencias inline. Para cabeceras completas evaluar origen dedicado con control de respuestas, frame-ancestors y política de referencia. Restringir scripts y conexiones a orígenes indispensables.

sw.js 1–19 precarga shell versionado, evita peticiones externas y configuración, navega primero por red y reutiliza shell sin red. No se observó cola offline de escrituras. Un shell visible no implica acceso offline. Pestañas antiguas pueden seguir activas. El SDK se crea sin adaptador explícito de almacenamiento. Considerar persistencia local de sesión y origen compartido en Pages. El diagnóstico recuperacion-local.html 4–12 inspecciona localStorage, sessionStorage, IndexedDB y Cache Storage bajo demanda. Separar origen por aplicación, limitar diagnóstico a soporte autorizado y retirar datos heredados solo tras copia validada. Comprobar cierre en otras pestañas, navegación atrás, impresión, descargas y formularios residuales en equipos compartidos.

### Documentos

revisiones.js 1–53, 143–192, 473 y 514–586. Hasta cinco DOCX de 25 MiB, nombres hasta 255 caracteres. Comprobación cliente de ZIP, manifiesto y presencia de documento, rechazo de referencia VBA conocida. Fragmentos de 6 MiB para TUS, sin garantía de reanudación tras cerrar pestaña. Descarga autenticada, no se encontró generación propia de enlaces firmados. Si se introducen, exigir TTL corto, alcance a un objeto y evitar registro de la URL.

Postgres contrasta nombres, tamaño y MIME de metadatos del objeto. No demuestra inspección de contenido ni seguridad del paquete. Incorporar cuarentena privada sin descarga hasta dictamen independiente, detección antimalware y validación OOXML con topes de entradas, expansión, profundidad, tiempo y memoria. Rechazar relaciones externas o incrustaciones no autorizadas. Vincular dictamen con versión y huella del contenido. No enviar material institucional a analizadores públicos. Verificar el máximo global y la cuota separadamente.

### Historial y suministro

Barrido local por patrones de claves privadas, formatos de tokens comunes, JWT y conexiones con credenciales en blobs de texto alcanzables. No hubo coincidencias privilegiadas confirmadas en el pase. No cubre entropía arbitraria, binarios, OCR, ramas no disponibles, logs, artefactos ni copias. La clave publicable del cliente no es credencial administrativa. Hay nombres en datos de ejemplo y utilitarios que requieren clasificación. Sustituirlos por ejemplos sintéticos y revisar manualmente capturas y metadatos antes de publicar. Si aparece un secreto, revocar primero y coordinar saneamiento del historial sin reproducirlo. Véanse inventario en 02 y controles de publicación en 09.
