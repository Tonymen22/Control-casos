# Diseño objetivo · transición híbrida

**Decisión propuesta.** Conservar el UUID institucional ya creado. Aunque su valor coincida históricamente con una cuenta, su ciclo de vida y generación futuros deben ser independientes. No copiar casos entre usuarios ni generar un espacio por cada administrador. Mantener JSON para atributos variables y snapshots de informes, normalizar primero identidad, autorización y relaciones con alta contención.

| Entidad | Invariante en servidor |
|---|---|
| Espacio | UUID estable, estado y fechas. Sin FK de propiedad a Auth. Baja institucional excepcional con retención y doble aprobación. |
| Principal y membresía | Principal histórico interno con referencia opcional a Auth. Clave espacio + principal. Rol, vigencia, estado, perfil y versión. Identidad externa única activa. Una asignación por perfil activo si negocio lo confirma. |
| Personas y tipos | Claves por espacio, estado histórico y alias para importaciones. Una baja no elimina referencias. |
| Caso, etapa y relación | Preservar IDs originales como texto cuando corresponda. PK por espacio e ID, FK compuesta al origen, prohibir ciclos, verificar tipo, fecha y transición. Versión por entidad. |
| Series | Clave espacio + tipo + año, contador protegido y número único. Reserva y creación atómicas sin reutilizar anulados. |
| Plan y metas | Año, período, versión, meta estable y referencia opcional compuesta. Sin vínculo es un estado explícito. Guardar lote de origen y motivo de reprogramación. |
| Minutas | Conservar períodos, claves y correlativos. Proteger período cerrado, registrar correcciones posteriores. No usar el UID del operador como espacio. |
| Lotes y documentos | FK al espacio y caso, autor histórico, estado, manifiesto, huella, versión, vencimiento y dictamen. Referencia protegida durante investigación o retención. |
| Operaciones, auditoría y salida | Recibo único por espacio + comando + ID, historial independiente y cola transaccional para efectos externos. |

## Invariantes de administración

1. Resolver espacio mediante membresías activas bajo RLS. Validar siempre el espacio solicitado, nunca inferirlo de la cuenta o del primer resultado. Proyectar una vista compatible mientras se retira la API antigua.
2. Centralizar altas, bajas, cambio de rol y permisos en un servicio restringido. Bloquear primero la fila del espacio. Revalidar privilegios y contar administradores realmente habilitados tras el cambio. Rechazar si queda menos de uno. Mantener al menos dos en operación normal. Serializar dos bajas simultáneas. Revocar DML directo y probar mantenimiento privilegiado.
3. Conservar una referencia restrictiva de identidad **solo para membresías activas protegidas** hasta desactivar de forma controlada. La cuenta de Auth no debe poder desaparecer dejando al equipo sin administración. Separar el procedimiento de desvinculación del borrado del principal histórico. Cubrir también suspensión del proveedor y baja por consola con controles organizativos, alarma de pérdida de cuórum y acceso de emergencia custodiado.
4. El historial debe conservar un identificador opaco histórico y rol al momento del hecho. No sustituir autores al cambiar al responsable. El perfil global de soporte no debe ser una puerta permanente a los contenidos.

## Secuencia de expansión y retirada

- **Preparar.** Congelar cambios de esquema informales, tomar respaldo verificable y reproducir la situación real en entorno aislado. Inventariar dependencias, índices, triggers, vistas, RPC, ACL y tareas. Acordar mapa de identidades y excepciones.
- **Expandir.** Crear estructuras paralelas y claves opcionales. Rellenar de forma repetible por lotes. Reconciliar cada ID, relación, fechas y recuentos por entidad, incluidos planes, casos históricos, meses cerrados, autores y lotes. Detener ante cualquier huérfano o ambigüedad.
- **Compatibilizar.** Comandos transaccionales que mantienen las dos representaciones desde un único escritor. Comparar lecturas sombra por rol y contrato. Probar dos administradores y una PWA anterior. No usar escrituras independientes desde dos clientes.
- **Cortar.** Ventana controlada, drenar escrituras y trabajos, verificar último delta. Cambiar políticas, funciones y cliente coordinadamente. Validar claves institucionales antes de retirar dependencias personales. Bloquear clientes incompatibles también en el servidor. Nunca abrir tablas sin RLS durante el cambio.
- **Estabilizar.** Retener proyección anterior de solo lectura durante el plazo aprobado. Si falla la aceptación, parar escrituras y volver al contrato anterior solo si conserva todo el delta. De lo contrario aplicar corrección hacia delante desde registro reproducible. Retirar columnas y privilegios antiguos en otra entrega autorizada.

## Auditoría

Capturar por trigger y por comando el actor, espacio, instante UTC de servidor, origen, operación, entidad, versión, campos cambiados, resultado y correlación. Guardar antes y después solo de campos permitidos, cifrar diferencias imprescindibles y excluir contraseñas, JWT, documentos, URLs y texto libre innecesario. Eventos de éxito en la misma transacción. Los fallos revertidos necesitan registro independiente en el servicio. Registrar cambios de permisos, exportaciones, restauraciones y acceso excepcional. Permitir anexar sin modificar a la aplicación, exportar a custodia separada inmutable y verificar secuencia, integridad y alertas. Separar lector auditor de operador de restauración.
