<p align="center"><img src="docs/brand/logo-mark.svg" width="96" alt="Logo de Kodo"></p>

# Kodo

Menú digital con código QR para restaurantes pequeños en Colombia.

- **El cliente** escanea el QR de su mesa, ve el menú por categorías, busca un plato, ve foto, descripción, precio en pesos y si está agotado, arma su pedido y lo envía con el número de mesa. También puede pedir por WhatsApp.
- **El restaurante** entra a su panel, crea categorías y platos (con foto, precio, disponible/agotado y orden por arrastre), configura logo, color, horario, WhatsApp, anuncio y banners, descarga los QR de cada mesa (PNG o PDF para imprimir), ve métricas de ventas y ve los pedidos llegar en tiempo real, agrupados por mesa: nuevo → en preparación → entregado. Puede pausar los pedidos cuando quiera.
- **Los meseros** toman pedidos para clientes sin celular desde una tablet, con un enlace secreto (sin la contraseña del dueño y sin ver el panel). El dueño puede cambiar o apagar el enlace.

**En vivo:** https://kodo-colombia.vercel.app

## Pruébalo

| Qué | Dónde |
| --- | --- |
| Menú de ejemplo (mesa 5) | `https://kodo-colombia.vercel.app/r/sabor-costeno?mesa=5` |
| Panel del restaurante | `https://kodo-colombia.vercel.app/entrar` |
| Usuario demo | `demo@menuqr.app` |
| Contraseña demo | `SaborCosteno2026` |

Abre el menú en el celular, envía un pedido y míralo llegar en el panel desde el PC.

## Capturas

### Panel del restaurante

**Pedidos de hoy:** los pedidos de una misma mesa salen juntos, con fotos y el tiempo de espera en grande (rojo desde los 10 min).

![Pedidos](docs/panel-pedidos.png)

| Métricas de ventas | Editor del menú |
| --- | --- |
| ![Métricas](docs/panel-metricas.png) | ![Menú](docs/panel-menu.png) |

### Meseros

Para clientes sin celular: el mesero abre un enlace secreto en una tablet, elige la mesa, toca los platos y los envía a la cocina. No necesita la contraseña del dueño ni ve el panel.

| Mesas | Tomar pedido |
| --- | --- |
| ![Mesas](docs/mesero-mesas.png) | ![Tomar pedido](docs/mesero-mesa.png) |

El dueño crea, cambia o apaga el enlace en **Panel → Meseros**:

![Enlace para meseros](docs/panel-meseros.png)

### Cliente (celular)

| Menú | Pedido |
| --- | --- |
| <img src="docs/menu.png" width="300" alt="Menú"> | <img src="docs/pedido.png" width="300" alt="Pedido"> |

### Inicio de sesión

![Inicio de sesión](docs/inicio.png)

Hoja de QR para imprimir (4 por hoja):

![QR](docs/qr-pdf.png)

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind CSS 4
- Supabase: Auth, Postgres con RLS en todas las tablas, Storage (fotos) y Realtime (pedidos)
- `qrcode` + `jspdf` en el navegador para los QR y el PDF
- `@dnd-kit` para ordenar arrastrando (también con teclado)
- shadcn/ui (Radix) para los componentes, `sonner` para avisos, `vaul` para cajones, `recharts` para las métricas y `motion` para la entrada de pedidos nuevos (respeta “reducir movimiento”)
- `lucide-react` para los íconos, siempre junto a un texto
- Deploy en Vercel (ver [DECISIONES.md](DECISIONES.md))

## Correrlo en tu PC

Necesitas Node 20 o más y un proyecto de Supabase.

```bash
git clone https://github.com/Juan-Miguel-alvarado/kodo.git
cd kodo
npm install
cp .env.example .env.local   # y llena los valores
npm run dev                  # http://localhost:3000
```

### Base de datos

1. Ejecuta en orden los archivos de `supabase/migrations/` (en el SQL Editor de Supabase o con `supabase db push`).
2. Ejecuta `supabase/seed.sql` para crear el restaurante demo "Sabor Costeño" (4 categorías, 15 platos), sus usuarios y un segundo restaurante para los tests.
3. En Supabase → Authentication → Sign In / Providers → Email, apaga **Confirm email** si quieres que los restaurantes nuevos entren sin confirmar el correo (recomendado para el flujo de 10 minutos).

### Variables de entorno

| Variable | Para qué |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Llave pública (`sb_publishable_…`). Es segura en el navegador porque todo está protegido con RLS |
| `NEXT_PUBLIC_SITE_URL` | Opcional. URL pública del sitio |

No se usa la llave `service_role` en ninguna parte.

## Tests

```bash
npm test           # unitarios + flujos críticos contra Supabase
npm run typecheck
npm run lint
npm run build
```

`tests/supabase.test.ts` corre contra el proyecto de `.env.local` (necesita la semilla) y prueba:

- crear, editar y borrar un plato como dueño; un visitante no puede crear platos;
- enviar un pedido sin cuenta: el total sale de los precios de la BD, se rechazan platos agotados, mesas inexistentes y pedidos vacíos; nadie puede leer pedidos sin ser dueño;
- RLS entre restaurantes: otro dueño no ve ni cambia pedidos ajenos, no edita platos ni datos de otro restaurante, no se apropia de restaurantes ni sube fotos a carpetas ajenas.

## Seguridad

- RLS en `restaurants`, `categories`, `dishes`, `banners`, `orders`, `order_items` y `waiter_links`.
- El menú es de lectura pública; solo el dueño escribe.
- Los clientes crean pedidos solo con la función `place_order()`, que valida mesa, disponibilidad y toma los precios de la base de datos.
- Los meseros solo usan funciones que validan su código secreto: ver mesas abiertas, pedir y marcar entregado.
- Fotos en el bucket `media`, una carpeta por restaurante; solo el dueño puede subir o borrar.

## Accesibilidad

Una sola tipografía (Atkinson Hyperlegible Next), texto más grande en el menú del cliente, botones siempre con texto, contraste AA (el color de marca se oscurece solo si hace falta), formularios con etiquetas y mensajes en español de Colombia.

Fotos del demo: [Unsplash](https://unsplash.com) (licencia Unsplash).
