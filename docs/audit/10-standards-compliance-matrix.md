# Matriz de referencia y cobertura

Evaluación de diseño y evidencia puntual. No implica conformidad, auditoría de certificación ni cobertura completa de requisitos. Verificar edición contractual y enmiendas vigentes con la biblioteca institucional antes de evaluación formal. No se dispuso de evidencia de todo el sistema de gestión.

| Referencia aplicable | Verificado en este corte | Pendiente y evidencia de aceptación |
|---|---|---|
| [PostgreSQL 17, aislamiento](https://www.postgresql.org/docs/17/transaction-iso.html) y ACID | PK, FK, restricciones, revisión y bloqueos parciales en 03 y 11 | R04, R08. Pruebas 6–10 y recuperación de commits |
| [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) y Storage | Catálogo de RLS y permisos, separación parcial por rol | R05, R07. Denegaciones y restauración de binarios |
| [OWASP Top 10 2025](https://owasp.org/Top10/) A01–A10 | Autorización, configuración, suministro, diseño, sesión, integridad, errores y registro revisados por diseño | R03–12. Validar codificación contextual, criptografía administrada, respuestas y errores en staging |
| [ASVS 5.0](https://owasp.org/www-project-application-security-verification-standard/) V1–V8, V13–V16 | Entradas, frontend, API, archivos, autenticación, sesión, autorización y configuración | Proponer nivel 2 y verificación reforzada administrativa. Inventario requisito a requisito pendiente |
| [OWASP API Security 2023](https://owasp.org/API-Security/) API1–6, 8–10 | Proyecciones de objeto, rol, función y contratos RPC | R03, R07–10, R13. Límites, autorización negativa y consumo de servicios. API7 sujeto a futura integración de URL externas |
| [OWASP SCVS 1.0](https://owasp.org/www-project-software-component-verification-standard/) | Componentes, comparación puntual de proveedor y licencias | R11–12, R16. SBOM firmado, dependencias transitivas y procedencia |
| ISO/IEC 25010:2023 | Adecuación funcional parcial por pruebas, fiabilidad por análisis ACID, seguridad por ACL, mantenibilidad por acoplamiento | Eficiencia y flexibilidad a escala, compatibilidad PWA, interacción accesible, recuperación, seguridad operacional ante errores humanos. Pruebas y métricas en 02 y 08 |
| ISO/IEC 27001:2022 y 27002:2022, 5.15–18, 5.30, 8.2, 8.13, 8.15, 8.25–32 | Identidades, segregación, respaldo y ciclo de cambios examinados | Inventario de activos, declaración de aplicabilidad, separación de funciones, aprobación y actas de simulacro |
| ISO/IEC 27034, partes 1 y 2 | Fronteras y riesgos de aplicación identificados | Establecer marco organizativo, responsables y catálogo de controles por release |
| ISO 22301:2019, 8.2–8.6 | Antecedente y propuesta de continuidad | Análisis de impacto, objetivos aprobados, simulacro y seguimiento. Considerar enmiendas 2024 de normas de gestión |
| [NIST CSF 2.0](https://www.nist.gov/cyberframework) GV, ID, PR, DE, RS, RC | Inventario, decisiones y plan de recuperación | R01–16. Perfil objetivo, alertas con propietario, ejercicios y lecciones |
| [SSDF SP 800-218 v1.1](https://csrc.nist.gov/pubs/sp/800/218/final) PO, PS, PW, RV | Revisión del código, pruebas y riesgos de distribución | Canal trazable, integridad de release, respuesta y criterios de parcheo |
| [SP 800-53 Rev. 5](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final) AC-2/3/5/6, IA-2, AU-2/9, CP-9/10, CM-3, SI-7 | Diseño de permisos y límites de auditoría contrastados | Evidencia de separación administrativa, pruebas de restauración y registros independientes |
| [CIS Controls v8.1](https://www.cisecurity.org/controls/v8-1) 2, 3, 5, 6, 8, 10, 11, 16, 17 | Inventario, datos, acceso, componentes, seguimiento del incidente | Políticas de cuentas, protección documental, recuperación y ejercicios periódicos |
| Zero Trust y Secure by Design / Default | Membresía y aislamiento parcial de recursos | Revalidar cada comando, denegar por defecto, aislar origen y denegar privilegios implícitos. Ninguna confianza derivada de la interfaz |
