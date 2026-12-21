# Operaciones La Campana

Registro digital de la Orden de Trabajo (FO-OPE-001), la Orden de Suministro (FO-OPE-002), el ATS (FR-SST-011) y el Permiso de Trabajo de Alto Riesgo (FR-SST-039), más el dashboard de Confiabilidad Operacional. HTML, CSS y JavaScript puro con Supabase. No necesita compilación.

## Puesta en marcha

1. **Supabase → SQL Editor:** ejecute en orden `sql/1_esquema.sql`, `sql/2_semillas.sql`, `sql/3_roles.sql`, `sql/4_lista_roles.sql`, `sql/5_bandeja.sql`, `sql/6_consecutivos.sql`, `sql/7_os_fotos.sql`, `sql/8_ot_requisitos.sql`, `sql/9_guia_octubre.sql`, `sql/10_permisos_funciones.sql`, `sql/11_os_costos.sql`, `sql/12_os_firmas_items.sql`, `sql/13_os_total_sin_fotos.sql`, `sql/14_os_correcciones.sql`, `sql/15_os_proveedor.sql`, `sql/16_usuarios_frentes.sql`, `sql/17_cierre_roles_maquinas.sql`, `sql/18_ats_estado.sql`, `sql/19_permiso_sst.sql`, `sql/20_sst_consulta.sql`, `sql/21_ats_vigencia.sql`, `sql/22_os_responsable.sql`, `sql/23_os_entrega_parcial.sql`, `sql/24_maquinas_galones.sql`, `sql/25_os_entregas_parciales.sql`, `sql/26_os_editar_entrega.sql`, `sql/27_os_en_proceso.sql`, `sql/28_os_maquina_lista.sql`, `sql/29_ats_vencimiento.sql`, `sql/30_formatos_extra.sql`, `sql/31_consulta_todos.sql`, `sql/32_os_libras_stock.sql`, `sql/33_os_listo_recoger.sql`, `sql/34_os_sin_descripcion.sql`, `sql/35_montacargas.sql`, `sql/36_ot_maquina_lista.sql`, `sql/37_restaurar_funciones_os.sql`, `sql/38_ot_maquina_otro.sql`, `sql/39_os_referencia_obligatoria.sql`, `sql/40_os_observaciones.sql`, `sql/41_quitar_montacargas.sql`, `sql/42_montacargas_lista.sql`, `sql/43_os_cierre_en_proceso.sql` , `sql/44_os_firma_abierta.sql` , `sql/45_os_corregir_cantidad.sql`, `sql/46_os_item_listo.sql`, `sql/47_ot_en_proceso.sql`, `sql/48_ats_permiso_dias.sql`, `sql/49_ats_sin_secciones.sql`, `sql/50_os_quitar_firma.sql`, `sql/51_os_maquina_sst.sql`, `sql/52_ats_dias_vigencia.sql`, `sql/53_ot_observaciones.sql`, `sql/54_ot_editar.sql`, `sql/55_os_maquina_mantenimiento.sql`, `sql/56_codigos_falla_nuevos.sql`, `sql/57_programa_mantenimiento.sql`, `sql/58_os_cierre_suministros.sql` y `sql/59_programa_ot.sql`. Si vuelve a ejecutar uno, ejecute también todos los que siguen, porque cada uno ajusta reglas del anterior. Si solo volvió a ejecutar uno viejo de la OS (por ejemplo el 15), basta con ejecutar después `sql/37_restaurar_funciones_os.sql` (deja `crear_os` y `corregir_item` en su versión actual) `sql/43_os_cierre_en_proceso.sql` (cierra las órdenes que tengan todo firmado), `sql/58_os_cierre_suministros.sql` (deja `cerrar_os` en su versión actual) y `sql/44_os_firma_abierta.sql` (deja `firmar_item` en su versión actual).
2. **Supabase → Authentication → Sign In / Providers:** desactive **"Allow new users to sign up"**. Si queda activo, cualquiera podría crearse una cuenta.
   Después de crear el primer admin (abajo), los demás usuarios se crean desde la app en **Usuarios** (ver "Crear usuarios desde la app").
   **Authentication → Users → Add user → Create new user:** se entra con **usuario y contraseña**, sin correo real. Para el usuario `juan.perez` escriba como Email `juan.perez@usuarios.lacampana.co` (el dominio de `DOMINIO_USUARIOS` en `config.js`), ponga la contraseña y marque **Auto Confirm User**. Ese correo no existe y nunca recibe mensajes.
   **Table Editor → usuarios:** al crear el usuario aparece su fila; escriba su nombre completo en `nombre` y elija su `rol` (ver tabla abajo). Un usuario nuevo queda en `sin_rol` y no puede hacer nada hasta que se le asigne uno.
3. **`config.js`:** ponga `SUPABASE_URL` y `SUPABASE_ANON_KEY` (Project Settings → API).
4. Publique la carpeta en cualquier hosting estático (GitHub Pages, Netlify…) y abra `registro.html`.

## Roles

| Rol | Formularios que llena | Dashboard |
|---|---|---|
| `admin` (Dirección de Operaciones) | Todos, crea códigos de falla nuevos y usa la Consulta | Sí |
| `produccion` | OT y OS | No |
| `mantenimiento` | OT, OS, ATS y Permiso | No |
| `abastecimiento` | OS | No |
| `sst` | Todos (OT, OS, ATS y Permiso). En **Consulta** ve todos los ATS y permisos de alto riesgo de la planta, para hacer seguimiento | No |
| `sin_rol` | Ninguno | No |

En **Table Editor → usuarios**, la columna `rol` es una lista desplegable con todos los roles. `admin` no aparece en `rol_formatos` porque no lo necesita: puede todo.

Qué formato llena cada rol está en la tabla `rol_formatos` (Table Editor) y se puede cambiar sin tocar el código. La base de datos aplica los roles, así que esconder un botón no es lo único que los protege: cada rol solo ve lo que necesita para llenar sus formatos, y solo `admin` ve los datos del dashboard.

## Crear usuarios desde la app

En **Usuarios** (solo admin) se crean las cuentas y se edita el nombre, el rol, el frente y de qué se encarga cada persona. Crear una cuenta exige la llave secreta de Supabase, que nunca puede ir en el navegador, así que la crea la Edge Function `crear-usuario`: revisa que quien la llama sea admin y crea el usuario ya confirmado. Se publica una sola vez:

1. **Supabase → Edge Functions → Deploy a new function → Via Editor.**
2. Nombre: `crear-usuario` (exactamente así).
3. Borre el código de ejemplo, pegue todo `supabase/functions/crear-usuario/index.ts` y dele **Deploy function**. Deje activo **Verify JWT**.

La llave secreta la pone Supabase sola dentro de la función; no hay que copiarla en ningún lado. Si cambia `DOMINIO_USUARIOS` en `config.js`, cámbielo también al inicio de esa función y vuelva a publicarla. Desde `sql/17` la función lee los roles de la base: si la publicó antes, vuelva a publicarla con el código nuevo.

## Seguridad: nada de contraseñas en el código

- **Nunca** ponga en el código ni suba a GitHub contraseñas, la llave secreta (`sb_secret_…` o `service_role`) ni la contraseña de la base de datos. Si alguna se sube, rótela de inmediato en Supabase: borrarla del repositorio no basta, porque queda en el historial.
- En `config.js` solo va la URL y la llave **publishable** (`sb_publishable_…` o `anon`). Esa llave está hecha para ir en el navegador; lo que protege los datos son las reglas RLS de `sql/1_esquema.sql`. Si alguien pega la llave secreta, la app se niega a arrancar.
- Las contraseñas de los usuarios las guarda Supabase Auth, cifradas. La app nunca las almacena.

## Archivos

| Archivo | Qué hace |
|---|---|
| `registro.html` / `registro.js` | Los cuatro formatos en pestañas |
| `usuarios.html` / `usuarios.js` | Crear usuarios y editar su rol, frente y de qué se encarga (solo admin). Usa la Edge Function `supabase/functions/crear-usuario` |
| `bandeja.html` / `bandeja.js` | Bandeja de entrada: las OT y OS en las que el usuario es responsable y las OS que pidió. En **Abrir** (ventana flotante con `consulta.html?bandeja`) se firma cada ítem de la OS y se cierra |
| `consulta.html` / `consulta.js` | Lista de formatos guardados y detalle completo de cada uno, con impresión (admin; SST la usa solo para ATS y permisos). **Descargar Excel** (solo admin) baja las OT y las OS de la consulta en dos hojas: una fila por OT y una fila por ítem de OS, con costos y firmas. Enlace directo (por id interno): `consulta.html#OT/5`, `#OS/3`, `#ATS/2`, `#PT/4` |
| `dashboard.html` / `dashboard.js` | Dashboard de Confiabilidad Operacional (solo admin): disponibilidad, fallas, plazos de la guía, qué atender hoy, carga por responsable e insumos. Se alimenta solo de las OT y OS de la app (las mismas columnas del Excel de Consulta). La plantilla va en `dashboard.html` y se pinta aislada, para que se vea igual al diseño original; en el celular se acomoda (tablas como tarjetas) |
| `comun.js` | Cliente Supabase, login y utilidades compartidas |
| `config.js` | Llaves y catálogos de la guía (frentes, líderes, EPP, medidas) |
| `styles.css` | Estilos según `DESIGN.md` |
| `sql/` | Esquema, reglas, seguridad (RLS) y códigos de falla |

## Reglas que aplica la base de datos

- La máquina es obligatoria en la OT y en cada ítem de la OS. La fecha y la hora las pone el servidor.
- La OT no lleva firmas: el solicitante es quien la registra y se escoge un **responsable**. La OT llega a la bandeja del responsable y solo él la pasa a **Cerrada**.
- El reporte de falla admite hasta 500 caracteres. Quien llena OT puede crear códigos de falla nuevos, que quedan en la lista para todos.
- Al revisar la OT, el responsable marca si requiere ATS y/o Permiso de trabajo de alto riesgo. Es su análisis: no impide cerrarla.
- La OS llega a la bandeja del responsable. Cada ítem lo firma el responsable al entregarlo y quien pidió la OS al recibirlo, cada uno con su usuario; con las dos firmas queda chuleado. La OS se cierra sola, con la hora, cuando quien la pidió firma el recibido del último ítem; el responsable ya no tiene que cerrarla. Ya no lleva fotos (las que se subieron antes quedan guardadas en el bucket `fotos-os`).
- El **responsable** de la OS llena **costo unitario** y **proveedor** directamente en la tabla de ítems (al escribir aparece **Guardar**) y puede **Editar** los demás datos de los ítems (costos, proveedor, cantidad, etc.); queda en el historial de correcciones como "Ajuste del responsable". (`sql/22_os_responsable.sql`).
- **Firmar entrega** entrega todo lo que falta del ítem. **Entrega parcial** pide cuánto se entrega (ej. 10 de 20 L); lo que falta se entrega después, en una o varias entregas, y cada una la recibe quien pidió. La OS se cierra sola cuando todo está entregado y recibido (`sql/25_os_entregas_parciales.sql`). Estados: Abierta (verde), En proceso (naranja), Cerrada (rojo). El responsable la pasa a En proceso con **Poner en proceso** (`sql/27_os_en_proceso.sql`); en cuanto alguien firma una entrega o un recibido vuelve a Abierta (`sql/44_os_firma_abierta.sql`). Si digitó mal una cantidad, el responsable la corrige con **Editar cantidad** mientras no la hayan recibido; queda la cantidad anterior (`sql/26_os_editar_entrega.sql`). En la OS la máquina de cada ítem se escoge de la lista; no se puede escribir otra (`sql/28_os_maquina_lista.sql`). Solo el administrador agrega o corrige máquinas, desde la OT. Si ya no se va a entregar más, quien pidió o el responsable corrige la cantidad del ítem a lo entregado; el ítem queda completo y, si era lo último, la orden se cierra (`sql/45_os_corregir_cantidad.sql`). En **Entregas por ítem**, el responsable marca la casilla **Listo para recoger** de cada ítem que ya está en almacén; quien pidió ve cuáles están listos y cuáles no, y en la Bandeja sale cuántos hay listos (`sql/46_os_item_listo.sql`).
- Si una entrega o un recibido de la OS se firmó por error, el **administrador** lo quita con **Quitar firma** en Entregas por ítem (en Consulta o en la Bandeja). Quitar la entrega quita también su recibido. El ítem se recalcula, la orden vuelve a Abierta si estaba cerrada y queda en Correcciones quién quitó qué firma (`sql/50_os_quitar_firma.sql`).
- En la OS, la lista de máquinas termina en **SST**, para lo que se pide para seguridad y salud en el trabajo, y **MANTENIMIENTO**, para lo que se pide para el área de mantenimiento; en la OT no salen (`sql/51_os_maquina_sst.sql` y `sql/55_os_maquina_mantenimiento.sql`).
- Los **códigos de falla** son la lista nueva del 1 al 28 (de "FALLA DE PUENTE GRÚA" a "MECANIZADO", todos en mayúscula). Los códigos de antes pasaron al número + 1000 con la marca "(CÓDIGO DE FALLA ANTERIOR)": las OT guardadas conservan su falla, pero ya no se pueden elegir: ni el registro ni la edición de la OT los muestran, y la base de datos los rechaza. Al editar una OT vieja hay que escoger un código de la lista nueva (`sql/56_codigos_falla_nuevos.sql`).
- **Programa** (`programa.html`): el programa de mantenimiento de cualquier año (empieza vacío; las tareas se crean desde la página y cada una puede quedar relacionada con una OT, `sql/59_programa_ot.sql`), con indicadores, filtros por año y mes, vista de lista, Gantt / calendario y por máquina, resumen por mes y descarga en CSV. Es solo para el admin y el frente de Mantenimiento: ellos lo ven en el menú y crean, editan, marcan el cumplimiento y borran tareas; a los demás no les aparece. Los cambios quedan guardados para todos (`sql/57_programa_mantenimiento.sql`).
- El ATS queda **Abierto** al guardarlo y se cierra solo, a la misma hora, cuando se cierra la OT a la que está enlazado (`sql/18_ats_estado.sql`). Si la OT ya estaba cerrada, el ATS se guarda cerrado. Las firmas del formato no cambian.
- **Vigencia del ATS: 24 horas, automática.** Nadie escribe horas: al guardar, la base pone la fecha y hora de apertura (hora de Colombia) y la vigencia (24 h después). Una tarea programada de Supabase (`pg_cron`, cada minuto) cierra el ATS cuando cumple las 24 horas, con la hora en que venció (`sql/29_ats_vencimiento.sql`). Si el script avisa que `pg_cron` no está disponible: **Database → Extensions → pg_cron → Enable** y vuelva a ejecutarlo. Dentro del ATS no se escribe "válido hasta" del permiso, y los días siguientes de las listas solo se agregan mientras el ATS está abierto (`sql/52_ats_dias_vigencia.sql`).
- El costo total de cada ítem es cantidad × costo unitario: lo calcula la base de datos al guardar. Cada ítem puede llevar su proveedor (opcional).
- Si un ítem quedó **mal diligenciado** o fue **mal entregado**, quien pidió la OS lo corrige desde el detalle (botón "Corregir"), aunque la OS esté cerrada: escribe qué estaba mal y cuál fue el cambio. El ítem queda con los datos nuevos y los anteriores en el historial "Correcciones", con quién y cuándo; no se edita ni se borra.
- Cada formato (OT, OS, ATS, Permiso) recibe al guardar un número consecutivo propio, sin saltos, con el formato de la guía: OT-0001, OS-0001, ATS-0001, PT-0001.
- La OT muestra solo los códigos de falla generales y los de la línea de la máquina elegida (CTL, Slitter, Cubiertas, Perlin en C, Entrepiso). La línea de cada máquina está en `LINEA_DE_MAQUINA` de `config.js`.
- En **Usuarios**, Rol, Frente y "Se encarga de" traen "+ Agregar…". Un rol nuevo se crea con los formatos que puede llenar (OT, OS, ATS, Permiso) y queda en `rol_formatos`.
- Las máquinas de la OT están en la tabla `maquinas`. El admin agrega una nueva con "+ Nueva máquina" (y su línea, para el filtro de códigos) y queda en la lista para todos. Al elegir una máquina de la lista, el admin ve **Editar máquina** para corregir su nombre o su línea (`sql/24_maquinas_galones.sql`); las órdenes ya guardadas conservan el nombre anterior.
- Los ítems de la OS se piden en und, kg, m, L o **gal** (galones).
- El Permiso de Trabajo sigue el FR-SST-039 completo (borrador de SST del 22/07/2024): datos básicos, descripción, EPP, generalidades, medidas preventivas específicas del tipo de tarea (alturas, caliente, eléctrico/energías, izaje), listas de verificación de trabajo en caliente por equipo (sierra sable, taladro, soldadura, pulidora, oxicorte), verificación diaria, anexos, firmas y cierre. Las preguntas están en `config.js` (`PERMISO_*`) y las respuestas se guardan en `detalle_extra`.
- El permiso tiene "válido hasta" (después de la fecha y hora de inicio), sin máximo; las 24 horas son solo del ATS. Las listas de verificación de trabajo en caliente se diligencian una vez, al emitir el permiso.
- En **Usuarios**, "Formularios adicionales" le da a una persona formatos de más (OT, OS, ATS, Permiso) sin cambiarle el rol; se suman a los de su rol en todas las reglas (`sql/30_formatos_extra.sql`). Los que ya tiene por su rol salen marcados y bloqueados.
- **Consulta** la tiene todo el que tenga rol. Cada persona ve las OT y OS en las que es solicitante o responsable, aunque su rol no las llene, y los ATS y permisos que registró (si los tiene por su rol o adicionales). El admin ve todo y descarga el Excel; SST ve además todos los ATS y permisos (`sql/31_consulta_todos.sql`).
- En la OS los ítems se piden también en **libras (lb)**, y cada ítem trae la casilla **"Es para stock"**, que marca o desmarca quien pide la OS al registrarla; se ve en el detalle y en el Excel (`sql/32_os_libras_stock.sql`).
- El responsable de la OS marca (o desmarca) **"Listo para recoger en almacén"** en el detalle; queda quién y cuándo, y en la Bandeja la orden muestra "Lista para recoger en almacén" (`sql/33_os_listo_recoger.sql`). Este chulo de toda la orden convive con el chulo por ítem de "Entregas por ítem" (`sql/46_os_item_listo.sql`): son independientes.
- Al pedir una OS ya no se escribe la descripción del ítem: basta la **Función** (obligatoria), que la base guarda también como descripción para que la bandeja, las firmas, la consulta y el Excel la sigan mostrando (`sql/34_os_sin_descripcion.sql`).
- Los montacargas se agregan uno por uno como cualquier máquina ("+ Nueva máquina", solo admin) y el admin les cambia el nombre con "Editar máquina"; `sql/41_quitar_montacargas.sql` quita los 13 numerados que había puesto `sql/35_montacargas.sql` y `sql/42_montacargas_lista.sql` agrega los 14 de la planta ("MONTACARGAS SNSC 20T #1" … "MONTACARGAS MITSUBISHI") sin duplicar los que ya estén.
- El responsable de la OS puede escribir observaciones en el detalle (por ejemplo, que el material está en almacén pero no han pasado por él); los demás las leen y salen en el Excel (`sql/40_os_observaciones.sql`).
- En la OS cada ítem nuevo debe tener máquina, referencia, cantidad, medida y función; sin ellos no deja guardar (`sql/39_os_referencia_obligatoria.sql`). Los ítems viejos sin referencia se siguen firmando y entregando, pero al corregir no se puede borrar la referencia ni la función.
- El responsable de la OT también la pone **En proceso** desde el detalle (abriéndola desde la Bandeja); en proceso puede seguir marcando si requiere ATS y permiso, y la cierra igual (`sql/47_ot_en_proceso.sql`).
- El **ATS** lleva también el permiso de alto riesgo completo (FR-SST-039: datos, EPP, generalidades, medidas específicas, listas de chequeo de cada herramienta, verificación diaria, anexos, firmas y cierre). Desde `sql/49_ats_sin_secciones.sql` el ATS es solo "1. Fechas y responsables" (con la OT) y el permiso en las secciones 2 a 11: ya no lleva información general, trabajadores, descripción de la labor ni paso a paso (los ATS de antes se siguen viendo con lo que tenían). Las **listas de chequeo y la verificación diaria** van por días, como en el Excel: el día 1 al registrar y los días 2 a 7 en Consulta, con "Agregar día" (uno por fecha; lo hace quien lo registró, SST o el admin). Vale para el ATS y para el Permiso (`sql/48_ats_permiso_dias.sql`).
- La OT tiene "OTRO" al final de la lista de máquinas, pero sin campo para escribir cuál (`sql/38_ot_maquina_otro.sql`): la máquina no se escribe a mano, se escoge de la lista, igual que en la OS, para que la misma máquina no salga repetida en el dashboard por mayúsculas o numerales distintos. Si falta una, la agrega el admin con "+ Nueva máquina" (`sql/36_ot_maquina_lista.sql`).
- El responsable de la OT puede escribir observaciones en el detalle (abriéndola desde la Bandeja) mientras no esté cerrada; los demás las leen y salen en el Excel (`sql/53_ot_observaciones.sql`).
- En la lista de máquinas (OT y OS), las que empiezan con la misma palabra (por ejemplo MONTACARGAS) salen juntas: al pasar el mouse por "MONTACARGAS (14)" se abre al lado un submenú con todas. En el celular se toca el grupo y la lista cambia a sus máquinas, con "‹ Volver". Con el teclado se usa la lista normal.
- El responsable de la OT la puede **Editar** desde el detalle (abriéndola desde la Bandeja) mientras no esté cerrada: máquina, prioridad y códigos y reportes de falla. Cada edición queda en "Cambios del responsable" con lo que había, lo nuevo, quién, cuándo y por qué (`sql/54_ot_editar.sql`).
- Cuando en una OS ya se entregó algo pero faltan ítems por entregar completos, junto al estado sale **Entrega parcial · faltan N ítems** en la Bandeja, la Consulta y el detalle. El estado de la orden no cambia.
- Nadie puede borrar órdenes.
- Sin sesión no se ve ni se registra nada.

## Prueba del esquema

`sql/prueba_esquema.mjs` corre las reglas contra un Postgres embebido, sin tocar Supabase:

```
npm i @electric-sql/pglite@0.2.17
node sql/prueba_esquema.mjs sql
```
