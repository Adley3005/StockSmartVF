# StockSmart

> Que nunca más te pregunten "¿tienes?" y tengas que decir "se acabó".

StockSmart es una app para **bodegas y minimarkets de Lima**. Ayuda a anotar ventas, ver qué productos vencen o se están acabando y llevar el **cuaderno de fiados** de los vecinos, todo desde el celular y sin necesidad de internet.

Es el producto mínimo viable (PMV) del curso *Oportunidades de Negocios* (USIL, 2026-2, Grupo 1).

> **Datos de demostración.** La app viene con datos ficticios ("Minimarket Don Pepe", 48 productos y algunos vecinos con fiado). No son datos reales de bodegas ni de personas.

## Qué hace

| Pantalla | Para qué sirve |
| --- | --- |
| **Hoy** | Botón para anotar una venta, **semáforo de vencimientos** (vencidos, por vencer y vigentes), hasta 3 tareas del día y cuánto se vendió. |
| **Vender** | Mostrador rápido: toca un producto para sumarlo, cobra en efectivo (calcula el vuelto), Yape, Plin o fiado. Se puede deshacer la venta durante 5 segundos. |
| **Productos** | Lista con estado de stock y vencimiento, filtros, crear producto nuevo, recibir mercadería por lotes, mermas y conteo de stock. |
| **Fiados** | Cuaderno de fiados por vecino, con tope de crédito, abonos y recordatorio por WhatsApp. |

Reglas importantes: el stock se maneja por **lotes** y se vende primero lo que vence antes (FEFO); recibir mercadería **exige** fecha de vencimiento; los tickets son correlativos; las métricas se calculan a partir de las ventas.

## Pensado para quien atiende

- **Primero el celular** (diseñado a 390 × 844), con una mano y mientras se atiende.
- Texto de 16 px, etiquetas de 13 px como mínimo y botones de 44 × 44 px o más.
- El color nunca va solo: cada estado lleva su texto ("Vencido hace 3 días").
- Palabras de bodega: fiado, vecino, vuelto, reponer.
- **App instalable (PWA):** se agrega a la pantalla de inicio y abre sin conexión.

## Cómo usarla en tu computadora

Necesitas [Node.js](https://nodejs.org/) 20 o superior.

```bash
npm install          # instala las dependencias
npm run dev          # abre http://localhost:3000 (también en tu red local: http://IP-DE-TU-PC:3000)
```

Para probar en el celular, conéctalo al mismo wifi y abre `http://IP-DE-TU-PC:3000`.

### Otros comandos

```bash
npm run lint                # revisa los tipos con TypeScript
npm run build               # build de producción en dist/
npm run preview             # sirve dist/ (aquí sí funciona el modo sin conexión)
npm run generate-pwa-assets # regenera los íconos a partir de public/logo-toldo.svg
```

> El service worker (modo sin conexión) solo funciona con `build` + `preview` o en el despliegue, no con `npm run dev`.

## Datos y cuenta

Los datos se guardan en **Firebase** (Firestore) con la cuenta del dueño (correo y contraseña). La app guarda una copia en el celular: **funciona sin internet** y sincroniza sola al volver la señal. La primera vez en un equipo nuevo sí necesita internet.

Configuración: copia `.env.example` como `.env.local` y completa los datos de tu proyecto Firebase. Sin esa configuración, la app funciona solo con los datos del equipo, sin cuenta.

Para desarrollar sin tocar la base real: `npm run emulators` (necesita Java) y en otra terminal `VITE_FIREBASE_EMULATORS=true npm run dev`.

Para volver a la demo: **Ajustes → Restablecer datos de demo**.

## Despliegue

Se publica en **Vercel** desde la rama `main` (framework Vite, comando `npm run build`, carpeta `dist`). Necesita las variables `VITE_FIREBASE_*` de `.env.example`.

## Tecnología

React 19 · TypeScript · Vite 6 · Tailwind CSS 4 · lucide-react · vite-plugin-pwa

```
src/
├─ App.tsx                 # estructura, pestaña activa y modales
├─ context/BodegaContext.tsx  # estado y reglas de negocio (única fuente de verdad)
├─ data/mockData.ts        # datos de demostración (fechas relativas a hoy)
├─ utils/helpers.ts        # fechas, estados de stock y vencimiento, formatos
└─ components/
   ├─ views/               # Hoy, Vender, Productos, Fiados
   ├─ today/               # semáforo, tareas del día, resumen de ventas
   ├─ sell/                # buscador de vecinos para fiar
   └─ modals/              # recibir, merma, contar, nuevo producto, abono…
```

## Marca

Paleta: Espresso `#3B2A1E`, Cacao `#6B4A33`, Caramelo `#B07A4F`, Ámbar `#D9A441` y Crema `#F6EFDF`. Tipografías: Bricolage Grotesque (títulos), DM Sans (texto) y Caveat (acentos). Todo está definido en `src/index.css` (`@theme`).

## Próximos pasos

- Varios celulares en la misma bodega (dueño y ayudante).
- Más pruebas con bodegueros reales.
