# Pruebas de aceptación

**Ejecutado en aislamiento.** Node 24, Chromium sin interfaz y PGlite efímero, rutas de aplicación simuladas. Siete pruebas en cinco archivos, siete aprobadas. La prueba de perfiles usa los instaladores de Git, no la instancia restaurada. Las pruebas de interfaz emplean datos de ejemplo. No inferir que la comprobación del repositorio cubre producción.

```sh
node --test tests/audit-integrity.test.cjs tests/acceso.test.cjs tests/perfiles.test.cjs tests/plan.test.cjs tests/reportes.test.cjs
```

La preparación de dependencias y CHROMIUM_PATH se describe en docs/configuracion.md. Se excluyó la suite de revisión que modela cancelaciones y limpieza. No se ejecutaron bajas, borrados, restauraciones, ataques ni alteraciones de permisos contra el sistema. Los SQL de tests son exclusivamente locales.

**Diseño del banco futuro.** Dos instituciones sintéticas A/B, dos administradores A1/A2, analista R, investigador I, usuario U sin membresía y anónimo. PostgreSQL efímero con esquema reconciliado, Auth y Storage de prueba sin salida, tiempo controlado y dos conexiones sincronizadas por barrera. Generar manifiesto inicial de IDs, versiones, huellas de archivos y eventos. Comparar diferencias esperadas y ausencia de efectos laterales tras cada escenario. Retener resultados sin datos personales. P = parcial en suite indicada, D = diseñado sin ejecutar. Ningún D se considera superado.

| Nº | Escenario y acción automatizable | Oráculo | Estado |
|---|---|---|---|
| 1 | Baja de A1 con A2 activo, medir grafo antes y después | Datos idénticos y acceso de A2. Hoy se espera bloqueo del propietario | D |
| 2 | Desactivar R con sesión abierta y luego desvincular identidad | Sin acceso posterior, autores e historial intactos | D |
| 3 | Dar administración a A2, relevar a A1 | Ningún cambio de ID o desplazamiento de datos | D |
| 4 | Dos administradores actualizan casos distintos | Ambos autorizados, convergencia sin pérdida | D |
| 5 | Dos bajas concurrentes del último par | Al menos un rechazo y un administrador disponible | D |
| 6 | Inyectar fallo entre cambio de estado y evento | Ni cambio parcial ni recibo de éxito | P modelo |
| 7 | Dos cambios de una misma versión | Un commit, un conflicto y borrador recuperable | P modelo |
| 8 | Dos reservas de misma serie y cierre simultáneo | Sin número repetido, cierre único | P modelo |
| 9 | Suprimir respuesta de commit y reenviar misma solicitud | Mismo ID y efecto único | P modelo |
| 10 | Reimportar plan tras vinculación manual | Sin duplicados ni pérdida de ajustes. Extender a CSV y minutas | P plan |
| 11 | Importar fecha inválida y después estructura errónea | Aviso para dato corregible, rechazo íntegro para lote inválido | P plan |
| 12 | Evaluar permisos anónimos por recurso | Sin datos ni mutaciones. Se probó el permiso de alta | P perfiles |
| 13 | U confirma correo y consulta aplicación | Pantalla de espera sin acceso al espacio. Extender a cada RPC | P acceso/perfiles |
| 14 | Validar que rol no administrativo no puede asignar roles | Rechazo y ACL intacta en el esquema local | P perfiles |
| 15 | Comparar proyecciones para registros asignados y ajenos en A/B | Solo filas y objetos autorizados, incluido historial | P perfiles |
| 16 | Interrumpir TUS y detener cliente antes de publicar lote | Versión previa visible, expiración segura y reintento conciliado | D |
| 17 | Fixture sintético de 25 MiB y otro de un byte más | Frontera consistente en cliente, API, bucket y RPC | D |
| 18 | Retirar caso y recuperar desde papelera | Vínculos válidos, sin duplicar número, evidencia del cambio | D |
| 19 | Restaurar clon controlado en red aislada | Manifiesto, roles y contratos correctos dentro del tiempo | D |
| 20 | Recuperar objetos de copia externa | Bytes y huellas válidos, sin revivir retirados | D |
| 21 | Emparejar cliente anterior con contrato nuevo | Versión incompatible con escritura bloqueada antes del cambio | D |
| 22 | Dos pestañas, caché anterior y pérdida de red | Actualización controlada, sin envío tardío ni contenido de otra sesión | D |
| 23 | Fallo entre relleno y validación de FK | Aborto o reanudación idempotente del lote | D |
| 24 | Recuperar una meta, minuta o etapa con cambios contemporáneos | Solo diferencia solicitada y evento autorizado | D |
| 25 | Cambiar identidad de autor tras varios eventos | Eventos preservados, actor histórico atribuible | D |

El modelo de tests/audit-integrity.test.cjs comprueba rollback por una restricción en memoria y dos lecturas previas con escrituras intercaladas, repetición rechazada y recálculo tras recargar. No usa conexiones concurrentes reales ni reproduce las RPC instaladas. También se comprobó el detalle de reportes por corte y selección de impresión. Para CI, bloquear promoción ante cualquier fallo de aislamiento, rol, versión, recuperación o integridad. Las pruebas destructivas requieren autorización separada y destino de prueba demostrado por lista permitida. Si no puede demostrarse el destino, cancelar la ejecución.
