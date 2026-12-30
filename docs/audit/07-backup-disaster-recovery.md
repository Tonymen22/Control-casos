# Continuidad y recuperación

## Objetivos propuestos para aprobación

| Alcance | Pérdida máxima RPO | Restablecimiento RTO | Mecanismo y prueba |
|---|---|---|---|
| Casos, minutas, planes, membresías y auditoría | 15 min | 4 h | PITR y diario de cambios independiente. Probar una hora de corte elegida al azar. |
| DOCX activos | 1 h | 8 h | Copia incremental cifrada de objetos vigentes, manifiesto por versión y verificación de descarga. |
| Cliente y configuración | Última versión aprobada | 1 h | Release reproducible, configuración segregada e instalación en origen alterno. |
| Recuperación individual | Según entidad | 2 h | Restauración lateral y reintegración por comando revisado. |

No se verificaron plan, PITR habilitado, retención, alcance del respaldo de Auth, custodia de claves, regiones, exclusiones o copia externa actuales. El antecedente de restauración no demuestra los objetivos. Una copia diaria sola implica hasta un día de pérdida. Si el proveedor no ofrece la ventana necesaria, aprobar replicación o diario independiente y documentar el riesgo hasta probarlo.

## Política propuesta

- Operaciones verifica diariamente estado de backups y continuidad de registros. Solicitar PITR de al menos siete días, exportación lógica nocturna consistente de esquemas y datos autorizados, 30 diarias y 12 mensuales sujetas a normativa. Probar portabilidad de roles, extensiones, secuencias, políticas, funciones y triggers. Versionar configuración de Auth, correo, dominios, bucket y secretos por referencia en bóveda.
- Mantener tres copias en dos sistemas de almacenamiento, una externa inmutable con credenciales independientes, cifrado en tránsito y reposo y recuperación de clave bajo doble custodia. Separar operador, aprobador y verificador. Revisar restaurabilidad de identidades por mecanismos soportados por el proveedor. No exportar contraseñas ni sesiones a repositorios.
- [Los backups de base de Supabase](https://supabase.com/docs/guides/platform/backups) no incluyen los bytes de Storage. Inventariar por lote, versión, tamaño, huella, instante y destino cifrado. Metadatos existentes no prueban lectura física. Usar API de objetos y verificar una descarga real en simulacro. Nunca reconstruir archivos escribiendo directamente en tablas de Storage.
- Mantener la limpieza operativa al cierre. Copiar solo adjuntos autorizados durante su vigencia. Aprobar por separado plazo de purga de réplicas y excepciones legales. Mientras no exista autorización, no añadir conservación indefinida de DOCX. Un registro de bajas validado debe impedir que una restauración resucite archivos ya retirados.
- Alertar por copia fallida, antigüedad mayor al RPO, manifiesto incompleto, objeto ilegible o variaciones anómalas. Verificación automática diaria, recuperación individual mensual, ensayo integral trimestral y antes de cambios de propiedad. Medir desde detección hasta aceptación y registrar tiempo efectivo, último cambio recuperado, delta perdido, responsables y evidencia firmada.

## Procedimiento de incidente

1. Coordinación declara incidente, congela escrituras, migraciones y limpieza. No abrir una sesión administrativa de prueba que pueda iniciar limpieza. Preservar estado actual, registros, exportaciones, objetos y versiones bajo custodia. No refrescar dispositivos que conserven cambios sin exportar.
2. Determinar primera operación incorrecta y último instante consistente en UTC y America/Guatemala. Obtener autorización de responsable de datos y seguridad. Registrar ventana de pérdida potencial y plan de reversión.
3. Restaurar en destino aislado, sin correo saliente, programadores, conexiones de usuarios ni trabajos de purga. Si el plan solo admite recuperación en sitio, solicitar clon al soporte o usar copia externa. No sobrescribir el único origen.
4. Comparar por clave y versión con manifiesto y estado preservado. Validar membresías y administradores, políticas, vínculos, correlativos, cierres, conteos por período, fechas, historial, huellas y bytes de documentos. Reaplicar solo operaciones posteriores legítimas y ordenadas mediante recibos. Escalar conflictos al responsable. Nunca fijar como constantes los totales de una recuperación pasada.
5. Aceptación funcional con cuentas sintéticas representativas. Reabrir primero lectura, después escrituras y por último limpieza tras reconciliar objetos. Si una comprobación falla mantener destino aislado y volver al último punto verificado. Documentar el incidente y cerrar brechas.

## Recuperación selectiva y módulo

| Unidad | Extraer del destino lateral y comprobar antes de aplicar |
|---|---|
| Caso | Etapa, dependencias, referencias de plan e historial a la hora elegida. Comparar versión actual, conservar ID y correlativo, aplicar diferencia autorizada y evento compensatorio. No sustituir todo el JSON restaurado. |
| Minuta | Mes, autor histórico, ID y número. Si está cerrado, emitir corrección trazable y comprobar unicidad anual. No reabrir ni renumerar meses posteriores sin aprobación. |
| Plan | Metas y vínculos del año. Comparar por ID, revisar casos ausentes y preservar cierres reales y cambios posteriores. |
| Documento | Verificar vigencia y autorización, recuperar bytes a cuarentena, comprobar huella y dictamen, registrar nueva versión y enlazar sin sustituir objetos en uso. Sin copia física no hay garantía de recuperación. |

Recomendar módulo de **solicitudes** con estado y simulación de diferencias. Ejecutar en servicio separado, identidad de duración limitada, MFA, expediente de autorización, separación solicitante/aprobador, descarga restringida, vencimiento y bitácora externa. La administración ordinaria no necesita una función de volcado global.
