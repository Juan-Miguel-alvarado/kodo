# Decisiones

Decisiones tomadas sin preguntar, con su motivo.

1. **Supabase en `us-east-1`.** Es la región más cercana a Colombia con menor latencia típica (Bogotá → Virginia).
2. **Precios en pesos enteros (`int`).** El COP no usa centavos en la práctica; evita errores de redondeo.
3. **Los pedidos se crean con la función `place_order()` (security definer).** El cliente nunca escribe directo en `orders`: la función toma el precio de la BD, valida la mesa y rechaza platos agotados. Así nadie puede inventar precios desde el navegador, y los clientes no pueden leer pedidos ajenos.
4. **`is_owner()` vive en un esquema `private`.** Las políticas RLS la usan, pero no queda expuesta en la API REST.
5. **Bucket `media` público, solo lectura pública.** Subir, cambiar y borrar fotos solo lo puede hacer el dueño, en la carpeta con el id de su restaurante.
6. **Fotos del demo desde Unsplash** (licencia Unsplash). Varios platos quedan sin foto a propósito para mostrar ese caso.
7. **Usuarios semilla creados por SQL** (`demo@menuqr.app` y `prueba@menuqr.app`) para que el demo y los tests de RLS funcionen sin correo de confirmación.
8. **`cacheComponents` desactivado.** El Next.js 16 del scaffold lo trae activo; el menú, la sesión y los pedidos siempre se leen al momento, así que el modelo dinámico clásico es más simple y evita errores de Suspense.
9. **Tipografía: Atkinson Hyperlegible Next.** Diseñada para baja visión; una sola familia en toda la app. Texto base de 18px (`html { font-size: 112.5% }`).
10. **El color de marca se ajusta solo.** Si el color que elige el restaurante no da 4.5:1 con texto blanco, se oscurece hasta cumplir WCAG AA.
11. **Botones con texto, nunca solo íconos.** "Agregar al pedido", "Quitar uno", "Agregar otro", "Cerrar".
12. **El pedido se guarda en el celular (localStorage)** por restaurante, para no perderlo si se recarga la página.
13. **Si el QR no trae mesa, se pregunta al enviar** ("¿En qué mesa estás?").
14. **La skill `frontend-design` no está instalada en este equipo.** Se aplicaron sus principios a mano: dirección visual "papel cálido + tinta", jerarquía fuerte, alto contraste, mucho espacio.
15. **Los QR usan el dominio desde donde se abre el panel** (`window.location.origin`). Así funcionan igual en local, en previews y en producción sin configurar nada.
16. **PDF con QR vectorial, 4 tarjetas por hoja A4 con líneas de corte.** Dibujar el QR como cuadros (no como imagen) bajó el PDF de 19 MB a 29 KB y se imprime nítido. También hay un QR "General (sin mesa)" para el mostrador.
17. **Pedidos: tablero de 3 columnas** (Nuevo → En preparación → Entregado) que en el celular se apila. Se muestran las últimas 24 horas. Un botón grande avanza cada pedido al siguiente estado.
18. **Sonido de aviso opcional** (los navegadores bloquean el sonido hasta que la persona toca la página) y el número de pedidos nuevos en el título de la pestaña.
19. **Deploy en Vercel, no en Cloudflare.** En este equipo no hay sesión de Cloudflare (`wrangler` sin login) y sí hay acceso a Vercel. Vercel corre Next.js 16 sin adaptadores (el Proxy, las imágenes optimizadas y el render dinámico funcionan tal cual); con Cloudflare habría que sumar OpenNext. Región de funciones `iad1`, la misma zona que Supabase (`us-east-1`).
20. **Dominio `menuqr-colombia.vercel.app`.** `menuqr.vercel.app` ya era de otra persona. Se quitó la protección de Vercel (login) para que el menú sea público.
21. **Producción se desplegó desde la rama `feat/menuqr`** para no tocar `main` sin revisión. Cuando se haga merge del PR, cada push a `main` desplegará solo.
22. **Los tests de integración corren contra el proyecto Supabase real**, usando los usuarios semilla. Limpian los pedidos que crean.
23. **Tras la revisión:** `place_order` limita los pedidos (una mesa no puede repetir en 20 s; máximo 60 pedidos nuevos en 10 min), devuelve el total real y solo muestra al cliente mensajes propios. El público ya no ve `owner_id` y el dueño solo puede cambiar el *estado* de un pedido. El pedido guardado en el celular toma precio y nombre actuales del menú.
24. **Límites conocidos (aceptados por ahora):** el tope global de 200 pedidos nuevos en 10 minutos por restaurante evita inundar la BD, pero alguien decidido podría llenarlo rotando mesas; la defensa de fondo es un captcha (Turnstile) o límite por IP en el borde. Usuarios con sesión pueden ver el `owner_id` (un UUID, sin datos personales). Las fotos reemplazadas no se borran del Storage. Los pedidos no llevan llave de idempotencia (lo cubre en parte el límite de 20 s por mesa). Si se agrega una columna pública a `restaurants`, hay que sumarla al `grant select (...) to anon`.
25. **Rediseño con Magic UI.** Identidad propia de MenuQR: "noche" (#16120E), "crema" (#FBF6EC) y "mango" (#FF7A1A). El mango solo lleva texto oscuro encima (contraste 7:1). La misma tipografía, más gruesa en los títulos. Las animaciones se apagan si el sistema pide "reducir movimiento" (`MotionConfig reducedMotion="user"`).
26. **Logo:** el marcador de un código QR más un plato con tenedor, en un cuadro "noche". Está en `src/app/icon.svg` (favicon) y en `src/components/brand/Logo.tsx`.
27. **El menú del cliente usa el color del restaurante, no el de MenuQR.** La marca MenuQR aparece solo en el pie del menú.
28. **Los componentes de Magic UI se copian al repo** (`src/components/ui`), como pide su instalación con shadcn. `ShimmerLink` es una copia del botón con brillo convertida en enlace, porque un `<button>` dentro de un `<a>` no es válido.
29. **Revisión del rediseño (council).** Las entradas suaves ahora son solo CSS (`.reveal`): sin JavaScript el contenido se ve, y el menú del cliente ya no carga la librería de animación. Con "reducir movimiento" se apagan el brillo del borde, los cuadros del fondo y los números que cuentan. La cinta de platos tiene botón "Pausar cinta". El foco es claro sobre fondos oscuros. Se quitaron componentes de Magic UI sin uso. Se dejaron como están: los colores duplicados `ink`/`noche` (nombres distintos para el panel y la marca) y la frase "Gratis. Sin tarjeta." (la app no cobra).
30. **Ronda 2:** "reducir movimiento" se lee con un hook que en el servidor vale false (sin errores al hidratar); el contador no cuenta con movimiento reducido; se restauró `@custom-variant dark` para que los componentes de Magic UI no cambien con el modo oscuro del sistema.
31. **Diseño final (pedido por el dueño):** estilo sobrio tipo panel (como TLC Transport): grises cálidos, letra Geist, tarjetas con borde fino y sombra suave, panel con menú lateral. Se quitó la página de presentación: `/` es el inicio de sesión con una foto al lado. Con sesión abierta, `/` lleva al panel.
32. **Tamaños:** panel y login usan letra base de 16 px y botones de 44 px (mínimo AA es 24 px). El menú del cliente conserva 18 px para leer fácil.
33. **Logo:** la esquina de un código QR en un cuadro oscuro con un punto naranja. Reemplaza al logo de las decisiones 25–26.
34. **Rediseño con shadcn/ui (tema "neutral"):** todo en blanco, negro y grises; sin color de MenuQR. Componentes en `src/components/ui` (botón, tarjeta, diálogo, alerta, menú desplegable, interruptor, select, cajón `vaul`, avisos `sonner`…). Los mensajes de "guardado" ahora son avisos (toasts) y `window.confirm`/`prompt` se cambiaron por diálogos.
35. **Logo sin color:** una K hecha con cuadritos de código QR, dibujada con `currentColor`. El favicon es la misma K en blanco sobre un cuadro negro. Reemplaza al de la decisión 33.
36. **El menú del cliente sigue usando el color del restaurante** solo en los botones de pedir; el resto es blanco y negro.
37. **shadcn instaló un paquete npm llamado `cn`** y lo importaba en los componentes; se quitó y se usa `cn` de `@/lib/utils`, como corresponde.
38. **Nombre: Kodo** (antes MenuQR). Solo cambió el nombre visible; el repo, la base de datos, el dominio y la clave `menuqr:cart` del celular siguen igual para no romper nada.
39. **Foto del login:** mesa y sillas junto a una ventana (Michael Wave, Unsplash), en blanco y negro con un degradado oscuro para leer el texto.
40. **Sin migas de pan** ("Panel > Pedidos"): el título de cada página ya dice dónde estás.
41. **Menú lateral de shadcn (`Sidebar`) plegable a solo íconos.** Botón arriba a la izquierda o Ctrl/⌘ + B; se recuerda con la cookie `sidebar_state`. Secciones: Métricas, Pedidos, Menú, Banners, Códigos QR y, en Configuración, Restaurante, Ajustes del menú y Cuenta. `/panel` ahora abre Métricas.
42. **Métricas** se calculan en el servidor con los pedidos de los últimos 30 días, en hora de Colombia (`America/Bogota`). Gráficas con `recharts` (componente `chart` de shadcn), en grises.
43. **Migración `20261213000000_banners_ajustes`:** tabla `banners` (el público solo ve los activos) y columnas `description`, `address`, `announcement` y `accepting_orders` en `restaurants` (sumadas al `grant select` de `anon`). `place_order` rechaza pedidos si `accepting_orders` es falso; el menú además esconde los botones de pedir.
44. **Cuenta:** cambiar contraseña y salir. El correo se muestra pero no se cambia desde aquí (pediría confirmar el correo nuevo).
45. **Se ajustaron dos archivos de shadcn por el lint de React:** `use-mobile` usa `useSyncExternalStore` y el esqueleto del sidebar usa un ancho fijo en vez de uno al azar.
46. **Pedidos más fáciles:** pestañas Nuevos / Preparando / Entregados con contador (en vez de 3 columnas); cada tarjeta muestra la mesa en un cuadro grande, la foto de cada plato (`order_items → dishes.image_url`), la cantidad grande, los pasos del pedido y un solo botón para avanzar. Si un pedido lleva 10 min o más sin entregarse, se marca en rojo.
47. **Pedidos de la misma mesa juntos:** en Nuevos y Preparando, los pedidos de una mesa se ven en una sola tarjeta, separados por "Pedido 1, Pedido 2…" con su hora, y el total de la mesa arriba. El botón avanza todos a la vez. En Entregados no se juntan (pueden ser otros clientes en la misma mesa).
48. **Tarjeta de pedido compacta:** "Mesa N" como texto (sin cuadro grande); la espera va grande a la derecha ("14 min") y en rojo desde los 10 min; abajo "Pidió 5:31 p. m.". Platos en filas cortas (cantidad en cajita, foto pequeña, nombre). Se quitó la barra de pasos (la pestaña ya dice el estado); total y botón en una sola línea. La espera se actualiza cada 15 s.
49. **Pantalla de mesero (`/mesero`), sin pantalla de cocina** (se probó una y se quitó a pedido del dueño):
    - Cuadrícula de mesas: libre / pedido nuevo / preparando, con minutos de espera (rojo desde 10). Se actualiza sola cada 20 s.
    - Al abrir una mesa: platos con foto, buscador y categorías; a la derecha "Ya pidió" (con "Ya lo entregué") y el pedido nuevo con nota.
    - Usa la misma `place_order` que el QR (precios, agotados, pausa y límites). Al enviar sale "Enviado a la cocina" y vuelve a las mesas.
    - **No tiene salida al panel**: sin enlace de vuelta, y el botón "atrás" del navegador solo regresa a las mesas (si hay platos sin enviar, pregunta antes de borrarlos). Se conserva el estado del historial de Next.js para que su router no recargue.
    - Mismos tamaños que el resto del panel (sin letra agrandada).
50. **Meseros entran con un enlace con código (`/m/<código>`), sin cuenta:**
    - El código (32 caracteres al azar) vive en `waiter_links`; solo el dueño lo ve (RLS). Se crea o cambia con `rotate_waiter_code`, y se apaga borrándolo.
    - La pantalla usa funciones `security definer` que validan el código: `waiter_restaurant`, `waiter_open_orders` y `waiter_mark_delivered` (solo puede marcar entregado, nada más). Los pedidos van por `place_order` como el QR.
    - Sin sesión no se entra a `/panel`. Código falso → 404. La página no se indexa.
    - Se gestiona en Panel → Equipo → Meseros (copiar, QR, cambiar, apagar). Se quitó la ruta `/mesero`.
51. **Todo pasa a llamarse Kodo:** repo de GitHub `Juan-Miguel-alvarado/kodo` (GitHub redirige el nombre viejo), proyecto de Vercel `kodo` y dominio `kodo-colombia.vercel.app` (`kodo.vercel.app` ya era de otra persona). `menuqr-colombia.vercel.app` se deja activo para que los QR ya impresos sigan funcionando. Siguen igual, para no romper nada: los correos demo `@menuqr.app`, la clave `menuqr:cart` del carrito y la carpeta local.
