# Gestión de Riesgos · Control de casos

Aplicación web para gestionar casos de riesgos. Permite asignar matrices, planificar seguimientos por cuatrimestre, revisar documentos DOCX, controlar plazos, registrar minutas y generar informes en PDF y Excel.

**[Abrir la aplicación](https://tonymen22.github.io/Control-casos/)** · [Revisión documental](REVISIONES.md) · [Plan de trabajo](PLAN.md) · [Minutas](MINUTAS.md) · [Guía técnica](docs/configuracion.md)

El acceso requiere una cuenta vinculada al equipo. Las capturas muestran datos ficticios.

![Dashboard con la carga por analista, los casos abiertos y los plazos del equipo](docs/capturas/dashboard.png)

## Registro y acceso al equipo

1. En **Crear cuenta**, escribe tu correo y confirma la contraseña. La pantalla comprueba la longitud, el uso de letras y números y que ambas entradas coincidan.
2. Abre el enlace que recibirás por correo. Si el mensaje no llega, puedes pedir otro enlace en **Crear cuenta**.
3. Comunica el correo verificado al administrador. En **Catálogos → Vincular cuenta** podrá elegir un perfil de Riesgos o Investigación. Pulsa **Comprobar acceso** al terminar.

Si ya tienes cuenta, usa **Iniciar sesión** o **¿Olvidaste tu contraseña?**. Si ya tienes una sesión abierta, pulsa la llave junto a tu correo para definir la contraseña. Al guardarla podrás iniciar sesión con la nueva clave. La vinculación al equipo se conserva al recuperar el acceso. Quien se registra por su cuenta necesita autorización del administrador para consultar información.

<details>
<summary><strong>Ver la pantalla de acceso</strong></summary>

![Acceso al sistema con registro y recuperación por correo](docs/capturas/acceso.png)

</details>

## Del registro al cierre

| Etapa | Analista | Administrador |
| --- | --- | --- |
| Asignación | Consulta sus casos y vencimientos en **Agenda**. | Registra el caso, asigna responsables y fija el plazo. |
| Envío | En **Por preparar**, adjunta los DOCX y pulsa **Enviar a revisión**. | Abre **Por revisar** y descarga los documentos. |
| Correcciones | En **Por corregir**, lee las observaciones y envía el conjunto completo de archivos corregidos. | Usa **Devolver con ajustes** para indicar cambios y adjuntar versiones comentadas. |
| Cierre | Consulta el resultado en **Finalizados**. | Verifica la fecha y el oficio de respuesta antes de confirmar **Finalizar caso**. |

**Casos** agrupa la matriz y su seguimiento en una línea de tiempo. **Bandeja** muestra cada etapa por separado y permite buscar por caso o por nombre de archivo. En las bandejas de más de 50 casos, la búsqueda abarca todas las páginas.

> [!IMPORTANT]
> Los documentos son temporales. Descarga las copias que deban conservarse antes de cerrar o cancelar la revisión. Cada envío admite hasta **5 archivos DOCX de 25 MiB cada uno**, con nombres de hasta **255 caracteres** incluida la extensión. Consulta [cómo funciona la limpieza](REVISIONES.md#espacio-y-eliminación).

<details>
<summary><strong>Ver la revisión en escritorio y las correcciones en móvil</strong></summary>

![Vista del administrador con los documentos recibidos y las opciones de devolución y cierre](docs/capturas/revision.png)

<img src="docs/capturas/movil.png" width="320" alt="Vista móvil del analista con comentarios y documentos para corregir">

</details>

## Plan de trabajo

El administrador puede importar planes de seguimiento desde Excel, vincular cada título con un caso y medir el cumplimiento anual y por cuatrimestre. **Por vincular** reúne las coincidencias que debes revisar. **Sin iniciar** identifica matrices vinculadas sin seguimiento. En **Matrices fuera del plan** puedes elegir nuevos casos y programarlos en bloque.

[Consultar la guía de importación y los criterios de cumplimiento](PLAN.md)

<details>
<summary><strong>Ver el panel del plan anual</strong></summary>

![Cumplimiento, avance por cuatrimestre y estados de las matrices de ejemplo](docs/capturas/plan.png)

</details>

## Cómo leer el informe mensual

En **Reportes → Mensual → Detalle de casos** elige el grupo que quieres consultar. Activa **Incluir detalle de casos en PDF** para imprimir la misma selección. El resumen conserva los totales del período.

| Filtro | Qué incluye |
| --- | --- |
| Asignados | Casos asignados durante el mes, incluidos los que ya se cerraron. |
| Solo asignados | Casos asignados durante el mes que seguían abiertos al corte. |
| Finalizados | Casos cerrados durante el mes, aunque se hayan asignado antes. |
| Pendientes | Todos los casos abiertos al corte, sin importar el mes de asignación. |
| Vencidos | Casos abiertos cuyo plazo ya había pasado al corte. |

Un caso asignado el 3 de mayo y cerrado el 18 de mayo cuenta en **Asignados** y **Finalizados** de mayo. En **Todos** aparece una sola vez.

<details>
<summary><strong>Ver el informe mensual y sus filtros</strong></summary>

![Informe mensual con indicadores del equipo, filtros de detalle y estado de cada caso al corte](docs/capturas/reportes.png)

</details>

## Otras tareas del equipo

- **Agenda** permite consultar las tareas por atender y los eventos del calendario mensual.
- **Minutas** ordena las reuniones por fecha, asigna correlativos y permite descargar el Excel del mes cerrado.
- **Reportes** también ofrece el histórico, los casos abiertos y las entregas por rango de fechas con opción de exportar a Excel.
- **Catálogos** permite al administrador mantener los responsables, las dependencias y los tipos de caso.

En móvil, el administrador accede a **Minutas**, **Plan de trabajo**, **Reportes** y **Catálogos** desde **Más**.

## Desarrollo y configuración

La aplicación usa HTML, CSS y JavaScript sin compilación. GitHub Pages publica el sitio y Supabase gestiona las cuentas, los datos y el almacenamiento privado de documentos.

Para trabajar en una copia, consulta la [guía técnica](docs/configuracion.md). Incluye los requisitos de Supabase, las funciones que faltan para reproducir la instalación completa y los pasos para ejecutar las pruebas locales.
