# Gestión de Riesgos · Informe de decisión

**Corte del 30 de diciembre de 2026 · base `120677d` · primera fase de solo lectura.** El sistema tiene una barrera efectiva contra la repetición inmediata del incidente en el esquema observado. La cuenta del propietario continúa siendo una dependencia de la operación. Se recomienda conservar las restricciones y separar la identidad del espacio antes de cualquier rotación administrativa.

## Decisiones solicitadas

1. **Hoy.** Suspender las bajas físicas de propietarios y las reasignaciones manuales. Identificar un custodio alterno y aprobar un ensayo de recuperación independiente. El bloqueo referencial protege registros pero no mantiene operativa una cuenta inaccesible.
2. **Antes del próximo despliegue.** Capturar un esquema privado, reconciliar los contratos de alta y bandeja y probar el arranque desde cero. No ejecutar en bloque los SQL de la raíz. El instalador actual puede recrear una dependencia personal y no reproduce todo el servicio.
3. **Próximo ciclo.** Autorizar staging, la migración por fases a membresías y una única vía de escritura versionada. Aprobar objetivos de recuperación, presupuesto, clasificación de adjuntos y plazo legal de conservación.

El incidente y el punto restaurado son antecedentes aportados por el responsable. Una restauración recupera un estado anterior y puede descartar cambios ya confirmados posteriores a ese punto. Las cifras históricas no son invariantes. No se certificó la recuperación física ni se reconstruyeron operaciones perdidas.

## Alcance y garantías

Inventario del árbol completo, inspección estática de fuentes propias, contratos SQL, PWA, licencias, configuración, pruebas, cambios recientes e historial local alcanzable. Catálogos, funciones, privilegios y verificaciones agregadas por lectura en el proyecto conectado. Sin exportar expedientes, datos de usuarios, rutas internas ni definiciones privadas. Siete pruebas locales pasaron, incluidas dos de modelo. No se ejecutaron cambios de producción, restauraciones, pruebas destructivas, pruebas de intrusión ni validaciones de carga. Las capturas y binarios no tienen revisión forense. La inspección estática no garantiza la ausencia de defectos.

## Índice

- [Arquitectura y dependencias](02-current-architecture.md) · [ACID y operaciones críticas](03-database-integrity.md) · [Permisos y seguridad](04-security-assessment.md)
- [Registro de riesgos y criterios de cierre](05-risk-register.md) · [Arquitectura objetivo](06-target-architecture.md) · [Recuperación](07-backup-disaster-recovery.md)
- [Pruebas](08-test-strategy.md) · [Plan de trabajo](09-remediation-roadmap.md) · [Controles](10-standards-compliance-matrix.md) · [Diferencias del esquema](11-database-schema-drift.md)

La publicación incluye evidencia estructural sanitizada. Las pruebas con identificadores, configuraciones internas, capturas de producción o registros se deben custodiar en el canal restringido de la institución.
