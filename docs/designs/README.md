# Diseños de las pantallas

Pantallas en alta fidelidad de la fase 1 (F1-06, [#23](https://github.com/jesustorres38/ivan/issues/23)), exportadas de Stitch. Cada carpeta tiene:

- **`screen.png`:** captura para verla en GitHub sin abrir nada (móvil a 412 px de ancho; escritorio a 1280 px).
- **`code.html`:** la exportación de Stitch. Ábrela en el navegador para ver la pantalla interactiva. Es una **referencia visual**, no código para copiar: carga Tailwind y Lucide desde CDN y usa nombres de clase como `bg-light-primary`. En la app, los mismos tokens están en `src/app/globals.css` sin el prefijo `light-` (por ejemplo, `bg-primary`, `bg-surface-container-low` o `text-on-surface-variant`).

Los tokens (colores, tipografía, espaciado y radios) están en [`../design-system.md`](../design-system.md) y [`../design-tokens.json`](../design-tokens.json).

| Pantalla | Rol | Issue que la construye |
| --- | --- | --- |
| [01 · Inicio de sesión](01-inicio-de-sesion/screen.png) | Todos | [#35](https://github.com/jesustorres38/ivan/issues/35) (el selector ES/EN, con [#67](https://github.com/jesustorres38/ivan/issues/67)) |
| [02 · Restablecer contraseña](02-restablecer-contrasena/screen.png) | Todos | [#40](https://github.com/jesustorres38/ivan/issues/40) |
| [03 · Aceptar invitación](03-aceptar-invitacion/screen.png) | Cliente | [#40](https://github.com/jesustorres38/ivan/issues/40), [#60](https://github.com/jesustorres38/ivan/issues/60) |
| [04 · Lista de clientes](04-lista-de-clientes/screen.png) · [escritorio](04-lista-de-clientes-escritorio/screen.png) | Entrenador | [#44](https://github.com/jesustorres38/ivan/issues/44) |
| [05 · Detalle del cliente](05-detalle-del-cliente/screen.png) · [escritorio](05-detalle-del-cliente-escritorio/screen.png) | Entrenador | [#47](https://github.com/jesustorres38/ivan/issues/47) |
| [06 · Nueva / editar sesión](06-nueva-editar-sesion/screen.png) | Entrenador | [#49](https://github.com/jesustorres38/ivan/issues/49), [#52](https://github.com/jesustorres38/ivan/issues/52) |
| [07 · Detalle de sesión](07-detalle-de-sesion/screen.png) | Entrenador y cliente | [#52](https://github.com/jesustorres38/ivan/issues/52), [#64](https://github.com/jesustorres38/ivan/issues/64) |
| [08 · Nueva / editar nota general](08-nueva-editar-nota-general/screen.png) | Entrenador | [#55](https://github.com/jesustorres38/ivan/issues/55) |
| [09 · Crear / editar cliente](09-crear-editar-cliente/screen.png) | Entrenador | [#45](https://github.com/jesustorres38/ivan/issues/45) |
| [10 · Acceso del cliente](10-acceso-del-cliente/screen.png) | Entrenador | [#58](https://github.com/jesustorres38/ivan/issues/58), [#59](https://github.com/jesustorres38/ivan/issues/59), [#61](https://github.com/jesustorres38/ivan/issues/61) |
| [11 · Inicio del cliente](11-inicio-del-cliente/screen.png) | Cliente | [#63](https://github.com/jesustorres38/ivan/issues/63) |
| [12 · Ajustes](12-ajustes/screen.png) | Todos | [#71](https://github.com/jesustorres38/ivan/issues/71) |
| [13 · Administración](13-administracion/screen.png) | Admin | [#41](https://github.com/jesustorres38/ivan/issues/41) |

## Cambios respecto al diseño

Se aplican al construir cada pantalla:

- **Contraste:** el color `outline` pasa de `#747686` a `#707282`, para que los placeholders lleguen a 4,5:1. Los bordes de los campos usan `outline` en vez de `outline-variant`, para llegar a 3:1 (WCAG 1.4.11).
- **06 · Nueva sesión** ([#49](https://github.com/jesustorres38/ivan/issues/49)):
  - La barra fija de "Guardar sesión" tapa el último campo: hay espacio debajo del formulario.
  - La **fecha** es un campo propio (hoy por defecto, sin fechas futuras), para poder registrar una sesión de días anteriores. En el diseño solo aparece en la cabecera.
  - **"Otra"** duración despliega un campo de minutos (de 1 a 600). Si la última duración no tiene botón, se abre ya con "Otra" y esos minutos.
  - La **intensidad** se quita tocando otra vez la marcada. El tipo de sesión no viene marcado: hay que elegirlo.
  - Los tres textos llevan la marca "Opcional".
  - Al guardar se vuelve a donde se abrió: a la lista, con el aviso "Sesión de {nombre} guardada", o al detalle del cliente, con la sesión arriba del historial.
  - La etiqueta "Rápida" no se usa.
  - **"Añadir nota"** ([#54](https://github.com/jesustorres38/ivan/issues/54)): el interruptor despliega el campo "Nota para {nombre}" y lo enfoca. El campo se muestra con CSS, así que también funciona sin JavaScript. Una nota vacía no se guarda. La nota entra en el borrador y se guarda con la sesión: si no se puede guardar, tampoco se guarda la sesión. Aparece en el detalle de la sesión y en la pestaña Notas del cliente, con "Sesión del {fecha}".
  - **Borrador** ([#50](https://github.com/jesustorres38/ivan/issues/50)): lo escrito se guarda en el dispositivo y bajo el nombre aparece "Borrador guardado" (sin la fecha, que ya es un campo). Al volver al formulario sin haber guardado, un aviso que no está en el diseño ("Hemos recuperado lo que no llegaste a guardar", con "Descartar") explica por qué ya hay cosas escritas. "Cerrar sin guardar" borra el borrador; al guardar se descarta la próxima vez que se abre el formulario de ese cliente.
- **06 · Editar sesión** ([#52](https://github.com/jesustorres38/ivan/issues/52)): el mismo formulario, con los datos de la sesión, "Guardar cambios" y sin borrador local ni "Última: … min". Cerrar y guardar vuelven al detalle de la sesión. Si la sesión tiene nota, el interruptor abre encendido y con su texto ([#54](https://github.com/jesustorres38/ivan/issues/54)); apagarlo, o vaciar el texto, y guardar borra la nota.
- **07 · Detalle de sesión** ([#52](https://github.com/jesustorres38/ivan/issues/52)):
  - Se abre tocando cualquier tarjeta del historial del cliente.
  - Solo aparecen los textos rellenados; si no hay ninguno, un aviso lo dice. Sin intensidad, la tarjeta dice "Sin indicar".
  - La papelera pide confirmación en un diálogo que avisa de que la nota de la sesión se borra con ella. Al borrar se vuelve al detalle del cliente con el aviso "Sesión borrada".
- **03 · Aceptar invitación:** el saludo es "Hola, {nombre}" en vez de "Bienvenido, {nombre}", porque no sabemos el género de cada persona. El texto de debajo cambia según la cuenta: el alta de un entrenador ([#40](https://github.com/jesustorres38/ivan/issues/40)) no menciona a ningún entrenador; el de un cliente llega con [#60](https://github.com/jesustorres38/ivan/issues/60).
- **02 · Restablecer contraseña:** el texto avisa de que se cerrará la sesión en los demás dispositivos, que es lo que ocurre al guardar.
- **13 · Administración** ([#41](https://github.com/jesustorres38/ivan/issues/41)):
  - "Copiar invitación" pasa a ser **"Nuevo enlace de alta"**: solo se guarda el hash del token, así que un enlace no se puede volver a ver. Al generar uno nuevo, el anterior deja de valer.
  - El enlace generado aparece debajo, con los botones **Copiar** y **Compartir por WhatsApp**, y el mensaje va en el idioma del entrenador.
  - Hay un tercer estado, **"Invitación caducada"**, para quien no usó su enlace a tiempo.
  - En el móvil, la tabla pasa a una lista: nombre y estado arriba, el correo debajo y el botón a todo el ancho.
- **04 · Lista de clientes** ([#44](https://github.com/jesustorres38/ivan/issues/44)):
  - Los contadores de **Activos** y **Archivados** siguen la búsqueda: si alguien está archivado, se ve al buscarlo aunque el filtro esté en Activos.
  - Una persona sin sesiones muestra **"Sin sesiones"** en vez de la fecha. Si la última sesión es de otro año, la fecha lleva el año.
  - Hay estados vacíos que el diseño no tiene: sin clientes (con el botón "Nuevo cliente"), sin activos, sin archivados y sin resultados al buscar.
  - El engranaje lleva a **Ajustes** ([#71](https://github.com/jesustorres38/ivan/issues/71)).
- **09 · Crear / editar cliente** ([#45](https://github.com/jesustorres38/ivan/issues/45)):
  - El bloque **"Archivar cliente"** solo tiene sentido al editar y llega con [#46](https://github.com/jesustorres38/ivan/issues/46).
  - El **objetivo general** también lleva la marca "Opcional", igual que el correo.
  - Al guardar, tanto al crear como al editar, se va al detalle del cliente ([#47](https://github.com/jesustorres38/ivan/issues/47)). La X de cerrar sin guardar vuelve a la lista al crear y al detalle al editar.
- **05 · Detalle del cliente** ([#47](https://github.com/jesustorres38/ivan/issues/47)):
  - El estado del acceso va al pie de la tarjeta del perfil también en el móvil, como en escritorio. Tiene cuatro estados: **Con acceso**, **Invitación pendiente**, **Invitación caducada** y **Sin acceso**. A su lado, **"Gestionar acceso"** abre "Acceso a la app" ([#58](https://github.com/jesustorres38/ivan/issues/58)).
  - Un cliente archivado lleva la etiqueta **Archivado** y no tiene el botón "+ Sesión".
  - Las tarjetas del historial muestran el objetivo de la sesión (o, si no tiene, lo que salió bien o lo que mejorar). Se ven las 20 más recientes y "Ver 20 más" trae las siguientes ([#51](https://github.com/jesustorres38/ivan/issues/51)): es un enlace (`?sessions=40`), así que funciona sin JavaScript y "atrás" vuelve a la página anterior; el foco pasa a la primera sesión nueva.
  - En **Notas**, las notas de una sesión llevan "Sesión del {fecha}"; las generales, solo su fecha.
  - Hay estados vacíos que el diseño no tiene: sin sesiones y sin notas.
  - La pestaña elegida queda en la URL (`?tab=notes`), para volver a ella al ir atrás.
  - **Notas** ([#55](https://github.com/jesustorres38/ivan/issues/55)): las tarjetas se abren tocándolas, como las del historial. Una nota general abre "Editar nota"; la de una sesión abre el detalle de su sesión, porque se edita con ella. Un cliente archivado no tiene el botón "Nueva nota".
- **10 · Acceso del cliente** ([#58](https://github.com/jesustorres38/ivan/issues/58)):
  - Solo se guarda el hash del token, así que un enlace no se puede volver a ver: la tarjeta del estado no lo muestra, solo el estado y cuándo caduca. El enlace aparece con **Copiar** y **WhatsApp** justo después de generarlo; "Generar otro enlace" lo sustituye y el anterior deja de valer.
  - El mensaje de WhatsApp de la invitación va **en español y en inglés** (ver "Mensajes para compartir enlaces" en `docs/plan.md`).
  - Para invitar hace falta el **correo** del cliente: si no lo tiene, la pantalla lo explica y lleva a editarlo. Un cliente archivado no se invita.
  - **Estado de la invitación** ([#59](https://github.com/jesustorres38/ivan/issues/59)): bajo la etiqueta, qué pasó con la última: cuándo caduca, cuándo caducó sin usarse, cuándo la aceptó o que se anuló.
  - **"Revocar acceso"** pasa a ser **"Anular invitación"** ([#59](https://github.com/jesustorres38/ivan/issues/59)): anula el enlace pendiente, después de confirmar en un diálogo, y el cliente vuelve a "Sin acceso". Solo aparece mientras hay una invitación que vale. Quitar el acceso a alguien que ya tiene cuenta no está en el MVP.
  - "Generar recuperación" llega con [#61](https://github.com/jesustorres38/ivan/issues/61).
- **08 · Nueva / editar nota general** ([#55](https://github.com/jesustorres38/ivan/issues/55)):
  - "Editar nota" es la misma pantalla, con su texto, "Guardar cambios" y una papelera en la cabecera. Antes de borrar, un diálogo pide confirmación. Al guardar, borrar o cerrar se vuelve a la pestaña Notas; al borrar, con el aviso "Nota borrada".
  - Al crear, el campo se enfoca nada más abrir, para dictar o escribir directamente. Una nota vacía no se guarda.
- **12 · Ajustes** ([#71](https://github.com/jesustorres38/ivan/issues/71)):
  - La sección **Seguridad** tiene también "Cerrar sesión" en este dispositivo, además de "Cerrar sesión en todos los dispositivos".
  - **Instalar app en el móvil** ([#75](https://github.com/jesustorres38/ivan/issues/75)): como en el diseño, con los pasos para iPhone y Android. El texto del menú de Android dice «Instalar app», que es lo que muestra Chrome hoy.
  - Además, el inicio del entrenador y del cliente muestra un aviso «Instala ivanbcn en tu móvil» (no está en Figma; lo pide el brief): solo en el móvil, con los pasos de ese móvil, hasta que se cierra o se instala.
  - **Cambiar contraseña** ([#72](https://github.com/jesustorres38/ivan/issues/72)) no tiene diseño propio: es una pantalla con cabecera como la de Ajustes y el formulario de 02, con la contraseña actual delante. Al guardar vuelve a Ajustes con el aviso "Contraseña cambiada" y cierra la sesión en los demás dispositivos.
  - Los botones ES y EN anuncian el nombre del idioma en ese idioma y su código ("Español, ES", "English, EN"): el nombre accesible incluye el texto visible, para el control por voz.
