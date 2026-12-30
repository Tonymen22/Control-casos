# Diferencias entre producción y Git

**Método.** Inspección de solo lectura del catálogo de PostgreSQL, restricciones, índices únicos, triggers, permisos efectivos por tabla y columna, políticas y procedimientos de public y esquemas de aplicación. Comparación del cuerpo de rutinas con los instaladores de la base Git, normalizando saltos de línea y extremos. Coincidencia de cuerpo no demuestra equivalencia de propietario, firma, privilegios o configuración. Se comprobaron indicadores agregados de integridad sin extraer contenido de expedientes. Consultas separadas, no una instantánea transaccional única.

## F1 · Propiedad e integridad referencial

| Recurso observado | Diferencia y consecuencia |
|---|---|
| risk_workspaces | Registro institucional con id, name y created_at. No hay instalador equivalente en el árbol base. No es todavía una abstracción de membresías. |
| risk_workspace y risk_access | owner_id y workspace_owner apuntan simultáneamente al registro institucional y a Auth con RESTRICT. supabase.sql 3–31 declara la parte de Auth en instalaciones nuevas. CREATE TABLE IF NOT EXISTS no altera tablas previas. |
| risk_case_history y risk_minuta_months | Misma asociación doble en su columna de propiedad, ausente de los instaladores de raíz. |
| risk_access.user_id | CASCADE al borrar una identidad conserva sentido para una asociación prescindible. No debe ser custodio de información ni la única protección del administrador final. PK por usuario, CHECK de administración ligada al UID, sin unicidad de perfil por equipo en el inventario. |
| risk_minutas | FK compuesta con CASCADE desde período. Conservar solo si el ciclo de vida es compartido y se protege la eliminación del padre. UNIQUE parcial para números anuales definitivos, CHECK de fechas y asunto. |
| risk_docs.batches y reviews | Relación de revisión a lote. Sin FK institucional directa observada ni FK al caso embebido. Preservar ID y reconciliar referencias antes de imponerlas. |

Los identificadores institucionales siguen sujetos a la existencia de la cuenta. No ejecutar la transferencia histórica basada en mover propietarios. El nuevo registro debe convertirse en la única raíz de propiedad mediante la secuencia de 06.

## F2 · Contratos versionados

- Coincidencia de cuerpo para risk_my_cases, risk_global_dashboard, risk_edit_assigned_case, risk_doc_action, risk_doc_cleanup y los auxiliares documentales allowed, can_read_case y workspace_changed. El cliente de edición usa una RPC distinta de la heredada.
- risk_doc_inbox difiere. Producción mantiene respuesta v1 sin la señal de trabajo de limpieza que incorpora revisiones.sql 85–109. revisiones.js 125–135 conserva compatibilidad iniciando comprobaciones adicionales en sesiones de administración. No se demostró pérdida de limpieza por esta diferencia.
- accesos.sql 1–44 define el auxiliar privado y risk_link_analyst. No se encontraron el esquema auxiliar ni la firma pública esperada en el corte. El flujo de Catálogos de app.js 2041–2078 requiere reconciliación. No reproducir la instalación sin revisar su dependencia del UID y los roles restaurados.

## F3 · Dependencias de producción sin definición equivalente en Git

| Funciones | Control observado y prueba requerida |
|---|---|
| risk_update_assigned_case, risk_read_case_history | Pertenencia y asignación por catálogo. Edición con bloqueo y comparación de valores previos. Historial limitado por espacio y caso. Probar reasignación y pérdida de acceso. |
| risk_log_case_changes | Trigger tras inserción o cambio de payload. No cubre por sí solo minutas, permisos, planes, descargas o fallos. Verificar límites, campos y retención. |
| risk_minutas_snapshot, risk_minutas_write | Pertenencia, período y autoría para edición, acciones administrativas y revisión salvo alta. La consulta mensual abarca el equipo. Probar proyecciones y carrera de cierre. |
| risk_minutas_import, risk_minutas_unlinked, risk_minutas_link_analysts | Requieren administración. Algunas rutas usan el UID como propietario y reglas de corte histórico. Probar autorización por membresía, duplicados, reenvío y transición de ejercicio. |

## F4 · Permisos observados

RLS activa en las ocho tablas de aplicación inventariadas en public y risk_docs. Sin vistas de aplicación detectadas en esos esquemas. No se constató acceso de tabla de anon para las operaciones comprobadas. authenticated tiene lectura de membresía propia, selección e inserción del agregado y UPDATE por columnas de documento y revisión, condicionados por políticas administrativas. Sin DML directo equivalente observado en las demás tablas de negocio. Sin segunda política de seguridad por versión de cliente. Verificar además privilegios heredados, configuración de esquemas expuestos y cuentas de soporte al crear la línea base privada.

Las 17 funciones de aplicación inventariadas son SECURITY DEFINER con search_path vacío. Trece RPC públicas ejecutables por authenticated y ninguna de ellas por anon. La función de trigger de historial no se expone a esos roles. Los auxiliares de lectura interna y trigger de documentos tienen ejecución restringida. El predicado allowed tiene EXECUTE para ambos roles por las políticas de objetos, sujeto al acceso al esquema. No equivale a permiso de lectura de bytes. Revisar cada elevación, mover lógica privilegiada a esquema privado y conservar envoltorios invoker con grants explícitos donde proceda. No convertir funciones en bloque sin pruebas de permisos.

## F5 · Storage y coherencia

Bucket de revisión privado, tipo de Word y 26.214.400 bytes. Función y cliente coinciden en el límite por archivo. RLS de objetos activa, tres políticas permisivas de operación y cuatro barreras restrictivas de lectura, inserción, eliminación y actualización. El máximo global y los controles de servicio externos no se acreditan por el valor del bucket.

En el corte no aparecieron IDs de caso ausentes o duplicados por espacio, referencias no vacías sin destino para etapa o meta, revisiones sin caso, perfiles de analista repetidos, lotes vivos sin metadatos de objeto ni objetos del bucket sin ruta declarada. Se observó administración activa. Son indicadores de estructura, no prueba de identidad semántica, legibilidad, ausencia de corrupción ni cobertura completa de correlativos y fechas. No se compararon conteos con constantes históricas.

## F6 · Publicación y reconciliación

Pages observado en modalidad de rama principal con HTTPS. La API de rama indicó que no estaba protegida en el corte. No se obtuvo la configuración completa de permisos de Actions. Sin workflows propios versionados en la base revisada. No inferir de esto los controles globales de organización.

**Procedimiento privado por release.** Extraer inventario ordenado por esquema, objeto y firma de función, con propietario, search_path, ACL de tabla y columna, políticas con USING y WITH CHECK, índices, FK con acciones, triggers y configuración de bucket. Capturar hashes de definiciones normalizadas y guardar el detalle cifrado fuera de Pages. Comparar contra base limpia y base actualizada en staging. Etiquetar cada diferencia como esperada por versión, incorporada desde consola o pendiente de aprobación. Registrar ticket, autor, decisión, revisor y rollback. Bloquear publicación si queda una diferencia no autorizada. Verificar también contratos de respuesta del cliente, límites globales y parámetros de Auth fuera del catálogo. Repetir tras cualquier restauración.

No se incluyen migraciones ni credenciales. Los nombres de módulos corresponden a contratos de la propia aplicación. El expediente completo debe permanecer bajo control institucional.
