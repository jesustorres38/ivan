# Brief de diseño: ivanbcn

> Exportado del documento compartido con el diseñador el 2026-11-27. Los diseños se entregan en Figma.

## Contexto

Necesitamos el design system y 13 pantallas en Figma para ivanbcn, una app web instalable (PWA) en la que un entrenador de boxeo registra las sesiones de sus clientes y sus clientes consultan su historial.

Lo más importante del diseño: que el entrenador pueda **apuntar una sesión en menos de 30 segundos desde el móvil**, entre un cliente y el siguiente.

- **Plataforma:** web móvil instalable en la pantalla de inicio. No es una app nativa ni pasa por tiendas.
- **Idiomas:** español e inglés desde el inicio; se podrán añadir otros.
- **Primera versión (MVP):** sin fotos, sin notificaciones, sin chat ni gráficas.
- **Proyecto de portafolio:** el resultado se mostrará públicamente, así que el diseño también es una pieza de escaparate.

## Usuarios y cómo la usan

| Rol | Quién | Dónde y cómo | Qué necesita |
| --- | --- | --- | --- |
| Entrenador | Entrenador personal de boxeo con varios clientes al día | Móvil, en el gimnasio, con prisa, a menudo con una mano y entre clases seguidas | Elegir cliente, ver su historial y guardar una sesión con nota en segundos |
| Cliente | Alumnos del entrenador | Móvil, en casa o antes de entrenar, de vez en cuando | Ver su historial, las notas y recomendaciones del entrenador; no puede escribir nada |
| Administrador | El desarrollador | Escritorio, muy de vez en cuando | Dar de alta entrenadores; pantalla funcional, sin diseño elaborado |

Algunos clientes nunca usarán la app: el entrenador lleva su seguimiento igualmente.

## Principios de diseño

1. **Mobile-first:** diseño base a 390 px de ancho. Escritorio solo para la lista y el detalle del cliente.
2. **Pulgar primero:** la acción principal de cada pantalla, abajo y al alcance del pulgar; zonas táctiles de al menos 44 × 44 px.
3. **Tocar antes que escribir:** botones y chips grandes para opciones; el teclado solo para texto libre.
4. **Legible en el gimnasio:** buen contraste (mínimo WCAG AA), texto base de al menos 16 px, jerarquía clara.
5. **Textos que caben en dos idiomas:** el español suele ocupar más que el inglés; dejar holgura en botones y etiquetas.
6. **Sobrio y con carácter:** es una herramienta de trabajo, pero puede tener la energía del boxeo. No hay marca previa: la propuesta es libre.

## Mapa de pantallas

Todos entran por la misma puerta y cada rol llega a su propia área. El flujo más usado es Lista de clientes (4) → "+ Sesión" → Nueva sesión (6).

```
Formas de entrar:  [1 Inicio de sesión]  [2 Restablecer contraseña]  [3 Aceptar invitación]
                   (2 y 3 se abren desde un enlace compartido por WhatsApp)
        │
        ├── Entrenador
        │     4 Lista de clientes ──"+ Sesión"──▶ 6 Nueva / editar sesión
        │       │                                   ▲
        │       ▼                                   │ "+ Sesión"
        │     5 Detalle del cliente ────────────────┘
        │       └─▶ 7 Detalle de sesión · 8 Nota general · 9 Crear / editar cliente · 10 Acceso del cliente
        │
        ├── Cliente
        │     11 Inicio del cliente ──▶ 7 Detalle de sesión (solo lectura)
        │
        └── Administrador
              13 Administración

12 Ajustes (idioma, contraseña, cerrar sesión): accesible desde cualquier área
```

El entrenador también crea clientes nuevos (9) desde la lista (4). El cliente solo ve sus propias sesiones, sin editar nada.

## Pantallas

| # | Pantalla | Rol | Contenido | Escritorio |
| --- | --- | --- | --- | --- |
| 1 | Inicio de sesión | Todos | Email, contraseña, enlace "¿Has olvidado tu contraseña?" (indica pedir un enlace al entrenador), selector de idioma | No |
| 2 | Restablecer contraseña | Todos | Se llega desde un enlace recibido por WhatsApp; nueva contraseña (mínimo 12 caracteres) y confirmación | No |
| 3 | Aceptar invitación | Cliente | Bienvenida con el nombre del entrenador y creación de contraseña | No |
| 4 | Lista de clientes | Entrenador | Buscador, filtro activos/archivados, cada fila con nombre, nivel, fecha de última sesión y botón "+ Sesión"; botón "Nuevo cliente" | Sí |
| 5 | Detalle del cliente | Entrenador | Perfil (nivel, objetivo, fecha de alta), estado de acceso a la app, pestañas Historial y Notas, botón "+ Sesión" | Sí |
| 6 | Nueva / editar sesión | Entrenador | Formulario rápido (ver flujo clave) | No |
| 7 | Detalle de sesión | Entrenador y cliente | Todos los campos y la nota; editar y borrar solo para el entrenador | No |
| 8 | Nueva / editar nota general | Entrenador | Un campo de texto libre | No |
| 9 | Crear / editar cliente | Entrenador | Datos del perfil y opción de archivar | No |
| 10 | Acceso del cliente | Entrenador | Generar enlace de invitación o de recuperación, estado (pendiente, usado, caducado), botones Copiar y Compartir por WhatsApp, revocar | No |
| 11 | Inicio del cliente | Cliente | Notas recientes del entrenador destacadas y su historial de sesiones | No |
| 12 | Ajustes | Todos | Idioma, cambiar contraseña, cerrar sesión en todos los dispositivos | No |
| 13 | Administración | Admin | Lista de entrenadores, alta y enlaces de acceso; funcional, sin diseño elaborado | Solo escritorio |

Además, para todas las pantallas:

- **Estados vacíos:** sin clientes, sin sesiones, sin notas.
- **Carga y error:** un patrón común para toda la app.
- **Confirmaciones:** aviso breve tras guardar y diálogo antes de borrar.
- **"Instalar app":** aviso con instrucciones para iPhone (Compartir → Añadir a pantalla de inicio) y Android.

## Flujo clave: registrar una sesión

Es la pantalla que más se usará y la que más cuidado necesita. Objetivo: de la lista de clientes a la sesión guardada en menos de 30 segundos.

1. En la lista de clientes, el botón "+ Sesión" de la fila abre el formulario con el cliente ya elegido.
2. Fecha (hoy) y duración (la última usada con ese cliente) vienen rellenadas.
3. **Duración:** chips de 30, 45, 60 y 90 min, y "Otra" para escribirla.
4. **Tipo:** chips Técnica, Sparring, Físico, Saco/manoplas, Otra.
5. **Intensidad (opcional):** escala del 1 al 10, con deslizador o fila de botones.
6. **Tres textos cortos:** objetivo de la sesión, qué mejorar y qué se está haciendo bien. Pueden dictarse con el micrófono del teclado.
7. **Interruptor "Añadir nota":** despliega un campo más; la nota la verá el cliente.
8. **Botón "Guardar"** fijo abajo. Al guardar, vuelve a la lista con un aviso de confirmación.

Si se cierra el formulario a medias, lo escrito se conserva como borrador. Conviene indicarlo de forma discreta.

## Datos que muestra la app

| Elemento | Campos | Valores u observaciones |
| --- | --- | --- |
| Cliente | Nombre, email (opcional), fecha de alta, nivel, objetivo general, estado | Nivel: Principiante, Intermedio, Avanzado. Estado: Activo, Archivado. Acceso a la app: Sin acceso, Invitación pendiente, Con acceso |
| Sesión | Fecha, duración, tipo, intensidad, objetivo, qué mejorar, qué se hace bien | Tipo: Técnica, Sparring, Físico, Saco/manoplas, Otra. Intensidad 1–10, opcional |
| Nota | Texto, fecha, sesión asociada (opcional) | Ej.: "José, recuerda trabajar los estiramientos antes y después de cada sesión". Visible para el cliente |
| Enlace de acceso | Tipo, estado, caducidad | Invitación (7 días) o recuperación (24 horas); Pendiente, Usado, Caducado |

## Entregables y formato en Figma

### Qué necesitamos

1. **Wireframes** de baja fidelidad de las 13 pantallas, para validarlos con el entrenador antes del color.
2. **Prototipo clicable** del flujo "registrar sesión", para cronometrarlo con el entrenador.
3. **Design system:** colores, tipografía, espaciado, radios y sombras como variables, y componentes base con sus estados (botón, campo de texto, chips, interruptor, escala de intensidad, tarjeta de cliente, fila de sesión, pestañas, aviso, diálogo).
4. **Alta fidelidad** de las 13 pantallas en móvil, y de las pantallas 4 y 5 también en escritorio.
5. **Estados** vacíos, de carga y de error, y el aviso "Instalar app".
6. **Icono de la app** en 192 y 512 px, con versión maskable (cabe en un círculo).

### Restricciones técnicas

- Se construye con Tailwind CSS y la librería de componentes shadcn/ui: cuanto más se parezcan los componentes a esa base, más fiel quedará el resultado.
- Iconos de la librería Lucide.
- Tipografía con licencia libre para web (por ejemplo, Google Fonts).
- Sin fotos ni ilustraciones obligatorias en el MVP.

### Organización del archivo

- Páginas: Fundamentos, Componentes, Pantallas móvil, Pantallas escritorio, Prototipo.
- Tokens como variables de Figma con nombres claros (p. ej. `color/primary`, `space/4`).
- Componentes con variantes y auto layout.
- Pantallas numeradas como en la tabla de este brief, con textos reales en español.

## Proceso y decisiones con el diseñador

### Proceso

1. Wireframes y prototipo del flujo clave.
2. Revisión con el entrenador: prueba de registrar una sesión en menos de 30 segundos.
3. Design system y alta fidelidad.
4. Revisión final con comentarios en el propio Figma.

El desarrollo de la base técnica avanza en paralelo: lo primero que necesitamos son las pantallas 1, 4, 5 y 6.

### Decidido

- **Modo oscuro:** solo modo claro en el MVP.
- **Identidad visual:** ivanbcn puede ser cualquier cosa relacionada con el boxeo; propuesta libre.
