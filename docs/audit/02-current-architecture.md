# Arquitectura y fronteras de confianza

```text
Git → Pages (HTML, CSS, JS) → navegador / caché del service worker
CDN → SDK en el mismo contexto de ejecución de la interfaz
Navegador → Auth → sesión → Data API → RLS → tablas
                                   ↳ RPC → funciones y triggers → PostgreSQL
Navegador → Storage API / TUS → políticas de objetos → binarios privados
                                     ↳ metadatos y lotes en PostgreSQL
```

Pages entrega código público. No aporta autorización de negocio. La identidad llega por Auth y la pertenencia se resuelve en Postgres. El navegador, los archivos importados y las versiones previas de la interfaz son entradas no confiables. Hay fronteras adicionales entre Storage y base, Git y despliegue, y operaciones de soporte y usuarios de aplicación.

## Mapa de revisión

| Componente | Responsabilidad y acoplamiento |
|---|---|
| index.html, manifest.webmanifest, iconos, expediente.svg, fuentes y hojas CSS | Entrada, instalación, identidad, diseño adaptable e impresión. Revisar foco, teclado, salida impresa y visibilidad al cambiar de sesión. Ocultar controles no confiere permisos. |
| acceso.js, supabase-config.js, app.js 229–400 y 2313–2340 | Formularios y callback, configuración pública, sesión, carga por rol, revisión de escritura y acceso a SDK externo. |
| app.js 401–935, 936–1516, 1517–2312 | Agrupación, agenda y vínculos, reportes, editores e historial, importación CSV, catálogos y eventos. El mismo módulo de 2.340 líneas mezcla DOM, persistencia, fechas y autorización visual. |
| minutas.js y minutas-excel.js | Snapshot y comandos por mes. Procesamiento local XML/ZIP y exportación compartida con planes y reportes. El archivo descargado sale del control del servicio. |
| plan-data.js y plan.js | Validación, propuestas, asociación y medición en memoria. Las metas viajan con el documento de casos en cada escritura administrativa. |
| revisiones.js y revisiones.sql | Lotes inmutables, carga, aprobación, devolución, cancelación y retirada asíncrona. El estado de revisión vive fuera del JSON. |
| supabase.sql, permisos-analistas.sql, accesos.sql, vincular-usuarios.sql | Esquema parcial, agregados, RPC, alta y utilitario privilegiado. Comparar con [producción](11-database-schema-drift.md). |
| sw.js, recuperacion-local.html | Shell local y diagnóstico manual de almacenamiento del origen. El diagnóstico muestra recuentos por coincidencia y no constituye una copia recuperable. |
| tests/, documentación y capturas | Pruebas con dobles de servicios o Postgres embebido. Los ejemplos no acreditan configuración real. |

## Componentes externos

| Pieza | Evidencia y decisión |
|---|---|
| Supabase JS 2.89.0, MIT | app.js 2318, módulo ESM en jsDelivr. Registro npm consultado con versión posterior. Inventariar Auth, PostgREST, Realtime, Functions y Storage resueltos por el empaquetador. Probar actualización aislada. |
| fflate 0.8.3, MIT | fflate.js idéntico byte por byte a esm/browser.js del paquete npm. LICENCIA-FFLATE.txt. Existe 0.8.4. Verificar regresiones ZIP y memoria. |
| tus-js-client 4.3.1, MIT | vendor/tus.js y licencia. Versión declarada en docs/configuracion.md 66–74. esbuild 0.25.12 para regeneración. Bundle minificado sin prueba de reproducibilidad transitiva. |
| Inter y recursos propios | OFL según fonts/Inter-LICENSE.txt. Versión binaria sin manifiesto de procedencia completo. |
| Herramientas | Node 24, node:test, Playwright, Chromium y PGlite en pruebas. Registrar versiones y licencias exactas en un lockfile y SBOM de desarrollo separado. |
| Plataformas | Pages, Supabase gestionado, PostgreSQL 17, Auth, Storage y correo. No se verificó el contrato de soporte, residencia, SMTP ni aislamiento operativo. |

Se resolvió un árbol npm temporal con las tres versiones de runtime, sin ejecutar scripts. npm audit comunicó cero avisos en ese árbol. Su resolución actual no reconstruye los transitivos entregados por el CDN o el bundle publicado. No equivale a análisis de la plataforma. Incorporar SBOM CycloneDX por release, hashes de bundles, procedencia y revisión de licencias antes de añadir o retirar componentes. No se identificó una dependencia directa prescindible sin reemplazar funcionalidad.

## Calidad y escala

El JSON permite una lectura y publicación coherentes del agregado. Las tareas independientes compiten por una fila, se serializa el plan entero y se recorren arreglos para permisos y métricas. Medir bytes por guardado, p95 de carga, memoria al importar, espera de bloqueo, conflictos por usuario y coste de búsquedas con datos sintéticos a 1×, 5× y 10×. La paginación visual no reduce por sí misma la transferencia. Definir presupuesto tras la línea base. Extraer primero persistencia y gestión de conflictos, luego validadores de fechas y correlativos, presentación y coordinación de vistas. Mantener pruebas de resultados de informes y navegación accesible en cada extracción.
