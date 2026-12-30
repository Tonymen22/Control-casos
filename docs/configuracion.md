[← Volver al proyecto](../README.md)

# Configuración y pruebas

## Sitio web

GitHub Pages publica la raíz de la rama `main`. La aplicación se carga desde [index.html](../index.html) y usa módulos de JavaScript. No requiere un paso de compilación.

Para probar una copia, revisa primero [supabase-config.js](../supabase-config.js). Una copia local con la configuración original sigue conectada al proyecto original. Para desarrollo usa un proyecto de pruebas y ajusta `projectUrl` y `publishableKey`. Nunca guardes una clave secreta ni una clave `service_role` en el sitio.

Desde la raíz del repositorio, inicia un servidor local y abre <http://127.0.0.1:8080/>.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Si cambias recursos de la aplicación, revisa las versiones de las importaciones, las referencias de [index.html](../index.html) y la caché de [sw.js](../sw.js). Para recibir una actualización, cierra todas las ventanas de la aplicación y vuelve a abrirla con conexión.

## Registro y recuperación

- En **Authentication → Providers → Email** activa el registro por correo y la confirmación de dirección. Comprueba en Supabase las reglas de contraseña. La interfaz exige al menos diez caracteres, una letra y un número para registros y cambios de contraseña. Las cuentas anteriores pueden iniciar sesión con su contraseña actual.
- En **Authentication → URL Configuration**, configura la dirección completa del sitio, incluida la barra final, en **Site URL** y **Redirect URLs**. Para la publicación de este proyecto es `https://tonymen22.github.io/Control-casos/`. Para otras instalaciones usa su dominio y ruta. El enlace debe abrir la aplicación.
- Para incorporar usuarios externos al equipo de Supabase, configura [un servicio SMTP propio](https://supabase.com/docs/guides/auth/auth-smtp). El remitente predeterminado limita los destinatarios y la cantidad de envíos. Verifica también los límites de Auth y la carpeta de correo no deseado.
- Tras instalar el esquema base, ejecuta [accesos.sql](../accesos.sql) en SQL Editor para habilitar **Catálogos → Vincular cuenta**. El administrador confirma la identidad del analista y escribe su correo verificado. Solo se admiten perfiles activos sin asignar y cuentas sin vínculo previo. El registro y esta función no otorgan administración.
- Para la primera cuenta administradora usa el procedimiento de instalación del espacio. Cambiar la propiedad de un espacio existente requiere una transferencia que abarque también el historial, las minutas, los documentos y los permisos. Evita ejecutar el script de instalación para reasignar el administrador.
- En un entorno de pruebas, registra un correo, verifica el enlace, comprueba que no accede a casos antes de vincularse y que solo ve sus asignaciones después. Prueba la recuperación en una ventana privada. Nunca pegues enlaces de recuperación en mensajes o registros.

## Qué incluye el repositorio para Supabase

En una instalación existente, identifica primero el módulo que quieres actualizar. Para habilitar los DOCX de hasta 25 MiB y los nombres de hasta 255 caracteres, sigue [la actualización a la versión 31](../REVISIONES.md#actualizar-a-la-versión-31).

| Archivo | Función |
| --- | --- |
| [supabase.sql](../supabase.sql) | Crea las tablas de acceso y espacio de trabajo, las políticas de seguridad por fila y la consulta de casos asignados. |
| [vincular-usuarios.sql](../vincular-usuarios.sql) | Vincula usuarios de Supabase Auth con el administrador y los catálogos. Adapta los correos e identificadores en el editor SQL antes de ejecutarlo. Mantén los datos reales fuera del repositorio. |
| [permisos-analistas.sql](../permisos-analistas.sql) | Define el resumen global y la función anterior de edición de casos asignados. |
| [revisiones.sql](../revisiones.sql) | Configura la revisión documental, el bucket privado, las políticas y las funciones de envío, devolución, cierre y limpieza. |

### Requisitos para una instalación nueva

Los scripts incluidos cubren parte de la base de datos. Antes de poner en servicio una instalación independiente, recupera del proyecto de origen las migraciones que definen las siguientes funciones y sus permisos.

- **Edición e historial de casos** requieren `risk_update_assigned_case` y `risk_read_case_history`. La función `risk_edit_assigned_case` incluida tiene una firma distinta.
- **Minutas y entregas** usan `risk_minutas_snapshot`, `risk_minutas_write` y `risk_minutas_import`. Para vincular analistas se necesitan `risk_minutas_unlinked` y `risk_minutas_link_analysts`. Consulta la [guía de Minutas](../MINUTAS.md).

Esta lista describe los archivos del repositorio. El proyecto de Supabase en uso puede tener instaladas esas funciones.

## Pruebas locales

Las pruebas de [reportes](../tests/reportes.test.cjs), [plan de trabajo](../tests/plan.test.cjs) y [revisión documental](../tests/revisiones.test.cjs) usan datos ficticios. La última ejecuta PostgreSQL en memoria con PGlite y simula la API de Storage. No requieren acceso al proyecto de producción.

Con Node.js 24, ejecuta desde la raíz del repositorio los siguientes comandos.

```sh
npm install --no-save --no-package-lock playwright @electric-sql/pglite@0.6.4
npx playwright install chromium
node --test tests/*.test.cjs
```

Si ya tienes Chromium, puedes omitir su instalación y definir `CHROMIUM_PATH` con la ruta al ejecutable. El archivo `tests/revisiones.sql` es exclusivo de las pruebas locales. Nunca lo ejecutes en el proyecto real.

## Recursos incluidos

- [Inter](../fonts/Inter-LICENSE.txt) aporta la tipografía de la interfaz.
- [fflate](../LICENCIA-FFLATE.txt) permite procesar archivos comprimidos de Word y Excel.
- [tus-js-client](../vendor/tus-LICENSE.txt) gestiona los envíos de más de 6 MiB. La aplicación carga el módulo [vendor/tus.js](../vendor/tus.js) al iniciar una transferencia grande.

Para regenerar el módulo en un directorio temporal con Node.js, usa los siguientes comandos. Al cambiar de versión, revisa también las licencias incluidas.

```sh
npm install --no-save --ignore-scripts esbuild@0.25.12 tus-js-client@4.3.1
echo "export {Upload} from 'tus-js-client';" > entry.js
npx esbuild entry.js --target=es2020 --bundle --platform=browser --format=esm --minify --outfile=tus.js
```
