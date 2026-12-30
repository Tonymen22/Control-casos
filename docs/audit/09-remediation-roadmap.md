# Plan de remediación por puertas de aprobación

No se propone un despliegue único. La capacidad mínima de recuperación precede a cualquier migración aunque el programa de continuidad completo se consolide en fase 4.

| Fase | Responsable y secuencia | Evidencia necesaria para avanzar |
|---|---|---|
| 1. Contención · R01–03, R15 | Dirección de TI y DBA. Congelar bajas de propietarios, rotaciones e instaladores. Inventariar dependencias, responsables alternos, copias y adjuntos. Revisar exposición de ejemplos y diferencias de contratos. | Respaldo independiente verificado, plan de emergencia, línea base privada y aprobación de staging. |
| 2. Integridad · R01, R04–06 | DBA y desarrollo. [Expandir y compatibilizar](06-target-architecture.md), introducir comandos con versiones y recibos, custodios múltiples, FK por espacio y protección de último administrador. | Pruebas 1–11 y 23 superadas en staging, diferencias cero no explicadas y retorno ensayado. |
| 3. Seguridad · R05, R07, R09–11 | Seguridad y dueño de datos. Revisar visibilidad de minutas, revocación y MFA, privilegios de funciones, CSP, cuarentena, cuotas y compatibilidad. | Matriz aprobada y pruebas 12–17 por rol y recurso, sin atribuciones implícitas. |
| 4. Continuidad · R02, R06, R08 | Operaciones y auditoría. Implementar recibos externos, papelera, copias, conciliación y simulacro con delta. | Pruebas 18–20 y 24–25, tiempos y acta firmada. |
| 5. Calidad · R13–14 | Desarrollo y usuarios. Extraer persistencia, reglas y presentación, acotar importaciones y medir p95, accesibilidad y consumo. | Paridad funcional de informes, agenda, bandejas y plan, sin regresión respecto a presupuesto acordado. |
| 6. Automatización · R03, R11–12, R16 | Plataforma. Endurecer canal de publicación, pruebas 21–22 y controles de dependencias. Usar revisión manual obligatoria desde fase 1. | Reconstrucción reproducible y evidencia de rechazo de cambios incompatibles. |
| 7. Validación | Auditor independiente y dirección. Reevaluar todos los riesgos con resultados y repetir las 25 pruebas. | Acta de aceptación o excepción con propietario, vencimiento y fecha de nueva revisión. |

## Canal de entrega

Separar proyectos y credenciales de desarrollo, staging y producción. Usar fixtures inventados. No publicar datos restaurados en entornos de prueba. Respaldos y pruebas reales en red controlada. Proteger main con PR, revisión CODEOWNERS, checks requeridos, veto a force push y segunda aprobación para identidad, políticas y DDL. Permisos mínimos de Actions, acciones fijadas por SHA, sin secretos de producción en PR, entornos con aprobación y artefacto inmutable.

En cada PR ejecutar análisis sintáctico, SAST de flujos DOM, escaneo de secretos e historial, SCA, licencias, SBOM, pruebas SQL y navegador sin conexiones reales, comparación de contrato y política de versiones de PWA. Baseline de BD privada con migraciones ordenadas, checksum y aprobación. Simular base vacía y actualización desde versión previa. Revisar plan de bloqueo, límites de tiempo, tamaño, respaldo y rollback por paso. Registrar excepciones urgentes de consola en ticket y reconciliar antes de la siguiente entrega.

Promover primero compatibilidad backend, después cliente con versión mínima exigible en servidor. Verificar archivos del shell, caché, contratos, tasa de conflictos, errores y latencia. Si falla la interfaz, volver al artefacto anterior compatible con nueva versión de caché. Si falla el esquema, detener mutaciones, preservar delta y aplicar el procedimiento de 06–07. Revertir Git no revierte PostgreSQL.

**Autorizaciones pendientes.** No fusionar este PR ni cambiar protección de ramas, plan de servicio, permisos, datos, correo, infraestructura o servicios de análisis sin aprobación. El material de auditoría dentro de una raíz publicada por Pages también quedaría accesible por web. Revisar clasificación antes de fusionar.
