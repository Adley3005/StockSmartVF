# CLAUDE.md — StockSmart

Guía para Claude Code. Léela antes de tocar el código. **Responde y escribe en español** (la interfaz, los mensajes de commit y los comentarios nuevos van en español).

## Qué es

StockSmart es una app de inventario, punto de venta y "cuaderno de fiados" para **bodegas y minimarkets de Lima, Perú**. Es el PMV del curso *Oportunidades de Negocios* (USIL, 2026-2, Grupo 1).

- **Usuario objetivo:** dueños y encargados de bodega de 25 a 55 años, con poco manejo tecnológico. Usan un Android de gama media, con una mano, mientras atienden.
- **Persona de referencia:** Rosa Quispe, 46 años, "Bodega Rosita" (San Martín de Porres). Usa Yape y Plin y abandonó otro sistema por ser "muy complicado y caro".
- **Promesa:** "Que nunca más te pregunten '¿tienes?' y tengas que decir 'se acabó'."
- **Prioridad del producto:** **app móvil (PWA responsive) antes que web de escritorio.**

## Comandos (Windows, en `D:\adley\StockSmart`)

```bash
npm install          # dependencias
npm run dev          # http://localhost:3000 (también expuesto en la red local: http://IP-PC:3000)
                     # bodega 3D de prueba: http://localhost:3000/bodega.html
npm run lint         # tsc --noEmit — debe terminar sin errores
npm test             # pruebas (Vitest): reglas de negocio y sincronización
npm run test:coverage # cobertura de src/domain (caja blanca)
npm run emulators    # Firebase Auth + Firestore locales (necesita Java). Para usarlos: VITE_FIREBASE_EMULATORS=true
npm run deploy:rules # publica firestore.rules (antes: npx firebase login)
npm run build        # build de producción en dist/ — debe terminar sin errores
npm run preview      # sirve dist/ para probar el build
```

Antes de dar por terminado cualquier cambio, ejecuta `npm run lint`, `npm test` **y** `npm run build`.

## Despliegue

- El repositorio es `github.com/Adley3005/StockSmartVF` (rama `main`).
- Se publica en **Vercel** (plan Hobby gratuito, uso académico no comercial). Cada `git push` a `main` vuelve a desplegar solo.
- Configuración de Vercel: framework Vite, build `npm run build`, salida `dist`. **Variables de entorno:** las 6 `VITE_FIREBASE_*` de `.env.example` (en local van en `.env.local`, que no se sube).
- **Backend: Firebase** (proyecto `stocksmart-79014`, plan gratuito Spark). Auth con correo y contraseña; Firestore con caché local persistente (funciona sin internet). Sin variables de Firebase la app funciona en modo local (`localStorage`), sin cuenta.
- Estructura en Firestore: `bodegas/{uid}` (`schema`, `ticketCounter`) y subcolecciones `products`, `customers`, `sales`, `stockAdjustments`, un documento por registro. Las reglas (`firestore.rules`) aíslan cada bodega por el uid del dueño y no dejan editar una venta (solo anularla). Si cambias las reglas, pruébalas con los emuladores.
- Un solo dispositivo por bodega por ahora. Con varios a la vez habría que mover el contador de tickets y el descuento de stock a transacciones.
- Solo haz commit o push si el usuario lo pide.

## Stack

React 19 · TypeScript 5.8 · Vite 6 · Tailwind CSS 4 (plugin `@tailwindcss/vite`, sin `tailwind.config`) · `lucide-react` para íconos. **`@types/react` y `@types/react-dom` son obligatorios**: sin ellos `npm run lint` no revisa los componentes (pasó hasta nov. 2026 y ocultó props equivocadas).

Las dependencias sobrantes de la plantilla de Google AI Studio ya se eliminaron (backlog 9).

## Arquitectura

```
src/
├─ main.tsx                 # monta <App/> dentro de <StrictMode>
├─ App.tsx                  # layout, pestaña activa, estado abierto/cerrado de los modales, toast
├─ types.ts                 # Product, Lot, SaleTransaction, CustomerFiado, StockAdjustmentRecord…
├─ context/BodegaContext.tsx  # estado de la app: conecta el dominio con las pantallas
├─ domain/                  # reglas de negocio PURAS con pruebas: inventory, fiados, sales, validation, stockCount, barcode, money, ids
├─ bodega/                  # bodega 3D de prueba (bodega.html): layout (puro, con pruebas), labels, Store, Shelves, Player…
├─ data/storage.ts          # guardado local (localStorage) con esquema y migraciones
├─ data/cloudSync.ts        # sincronización con Firestore: escribe solo los documentos que cambiaron
├─ firebase.ts              # inicializa Firebase (Auth + Firestore con caché offline)
├─ auth/                    # AuthGate (sesión), LoginScreen, LoadingScreen
├─ data/mockData.ts         # datos demo: 48 productos, vecinos con fiado, ventas semilla
├─ utils/helpers.ts         # fechas (getTodayISO, America/Lima), estados de stock y vencimiento, formato
└─ components/
   ├─ Header.tsx, Navigation.tsx    # barra inferior en móvil, barra lateral en escritorio (md:)
   ├─ views/   TodayView · SellView · ProductsView · FiadosView   (pestañas: hoy | vender | productos | fiados)
   └─ modals/  12 modales (Abono, Receive, Merma, StockCount, Supplier, Scanner, Edit, NewCustomer,
               FiadoDetail, WhatsAppReminder, Settings, DesignTokens)
```

**Flujo de datos:** las vistas leen y escriben **solo** mediante `useBodega()`. No dupliques en las vistas un estado de negocio que ya está en el contexto.

**Reglas de negocio:** van en `src/domain` como funciones puras, con su prueba en `domain.test.ts`. El contexto calcula con el estado vigente **antes** de `setState` y los updaters solo aplican el resultado.

**Persistencia:** solo `src/data/storage.ts` sabe dónde se guarda. Clave `stocksmart_data` con `schema: 3`; `migrate()` convierte datos anteriores (incluida la clave vieja `stocksmart_app_data_v2`). Si cambias la forma de los datos, **sube `SCHEMA_VERSION` y agrega la migración con su prueba**. Las preferencias del equipo (turno) van aparte (`stocksmart_device`). `resetToDemoData()` restaura la demo.

**Ids, dinero y fechas:** ids con `newId(prefijo)` (randomUUID); montos con `round2`; "hoy" con `getTodayISO()` y el día de una venta con `toLimaDateISO(timestamp)` (zona America/Lima). Las ventas guardan `SaleItem` (id, nombre, precio, cantidad), no el producto completo.

## Reglas de negocio que no se deben romper

- **Lotes y FEFO.** El stock de un producto es la suma de `lots[].quantity`. Las ventas descuentan primero del lote que vence antes. `expiryDate` del producto = vencimiento más próximo entre sus lotes (`getProductEarliestExpiry`).
- **Recibir mercadería** crea un lote nuevo y **exige** una fecha de vencimiento. Nunca sobrescribe la fecha de los lotes existentes.
- **Deshacer venta** devuelve exactamente lo descontado (`sale.deducted[productId]`), no la cantidad vendida, y **al mismo lote** del que salió (`sale.deductedLots`, ver `restoreStockToLots`). El ticket queda con `status: 'ANULADO'`. No se borra.
- **Nunca se vende más de lo que hay.** La canasta no pasa del stock (`setCartLine`/`addToCartLine` en `validation.ts`; al escanear, el selector de cantidad usa `remainingToAdd` = stock − lo que ya está en la canasta) y `buildSale` rechaza la venta si una línea pide más que el stock vigente: lo cobrado siempre es igual a lo descontado. Las cantidades y montos escritos se validan con `parseUnits`/`parseMoney` (enteros, 2 decimales, topes de `LIMITS`); un valor inválido se rechaza con mensaje, no se corrige en silencio.
- **Los tickets son correlativos** y nunca se reutiliza un número.
- **Contar stock** solo ajusta los productos que el usuario modificó, y guarda un `StockAdjustmentRecord`. Hay conteo **rápido** (agotados, por reponer y lo más vendido de 7 días: `quickCountProducts`) y **completo** (por pasillo). Si sube un producto sin lotes, se exige su vencimiento (`needsExpiryForCount`). El día del último conteo va en `stocksmart_device` (`lastStockCountDay`) y "Para hoy" recuerda contar a los 30 días, solo si queda lugar entre las 3 tareas.
- **"Sí tengo, corregir":** cuando el mostrador dice que no alcanza, el aviso trae ese botón (`ToastAction`) y abre `QuickStockFixModal`; queda como ajuste de conteo (`correctStockFromCounter`) y la canasta se completa con lo que se quería vender.
- **Abono mayor que la deuda:** el saldo queda en 0 y `registerAbono` devuelve `changeDue` (el vuelto). No se pierde.
- **Las métricas se derivan de `sales`** (total del día, tickets, Top). No se guardan números fijos.
- **Fechas:** usa siempre `getTodayISO()` y `formatLongDate()` (zona `America/Lima`). Nunca escribas una fecha "de hoy" a mano.
- **Estados:** stock `Agotado | Bajo | OK`; vencimiento `Vencido | Por vencer | Vigente`. Son dos ejes **separados**. Nunca muestres días negativos: escribe "Vencido hace N días".

## Convenciones de React

- Los **updaters de `setState` deben ser puros**: nada de `showToast`, `setTimeout` ni mutar variables externas dentro de ellos. Se ejecutan dos veces en StrictMode.
  - Ejemplo: `processSale` calcula `deductedMap` con `products` **antes** de `setProducts`, y el updater solo aplica `deductStockFefo` (función pura).
- **Modales:** pásales **IDs**, no objetos, y léelos del contexto para que muestren el dato vigente. Móntalos solo cuando están abiertos (`{abierto && <Modal key={id} …/>}`), para que no arrastren el estado de un uso anterior.
- Componentes en PascalCase, un componente por archivo. Si una vista pasa de ~300 líneas, divídela en subcomponentes (`SellView.tsx` tiene ~940).

## UX y accesibilidad (requisitos del público objetivo)

- Pensado primero para móvil: diseña y prueba a **390 × 844**. Nada debe cortarse ni causar scroll horizontal.
- **Áreas táctiles de 44 × 44 px como mínimo.** Texto de **16 px** en el cuerpo y **13 px como mínimo** en etiquetas (evita `text-[10px]` y `text-[11px]`).
- **No bloquees el zoom**: nunca uses `user-scalable=no`.
- El color nunca es el único indicador: cada estado lleva su texto ("Agotado", "Vencido hace 3 días").
- Un solo botón primario por pantalla. Las acciones destructivas van lejos de las frecuentes y piden confirmación.
- Vocabulario de bodega, no de ERP: "fiado", "vecino", "vuelto", "mostrador", "reponer". Nada de "dashboard", "SKU" ni "inventario" en textos principales. Se tutea.
- El teléfono de los vecinos se muestra enmascarado (`maskPhone`).

## Marca

- **Paleta:** Espresso `#3B2A1E`, Cacao `#6B4A33`, Caramelo `#B07A4F` (`#8A5A3B` si va como texto), Ámbar `#D9A441` (para CTA, con texto espresso encima), Crema `#F6EFDF`.
- **Semáforo:** rojo `#C8372D`, ámbar `#D9A441` y verde `#4C8A4F`, siempre con texto.
- **Tipografías:** Bricolage Grotesque 800 para títulos, DM Sans para el texto y Caveat solo para acentos tipo nota.
- **Mascota:** Stocky, un perezoso con polo marrón de StockSmart. Tono cercano, simple y de barrio.
- La paleta y las fuentes viven en `@theme` (`src/index.css`). Usa los tokens (`bg-ambar`, `text-espresso`, `font-display`, `font-hand`…), no hex sueltos.

## Datos de demo

- Son ficticios ("Minimarket Don Pepe", 48 productos). **Nunca los presentes como datos reales** de bodegas ni de usuarios.
- Los resultados de validación del informe son un **escenario simulado**. No inventes estadísticas en la interfaz ni en los textos.

## Backlog priorizado

1. ~~**Fechas de los datos semilla relativas a hoy**~~ ✅ Hecho: `d(n)` = `addDays(getTodayISO(), n)` en `mockData.ts`. Ajustes tiene "Restablecer datos de demo".
2. ~~**El header se corta en móvil**~~ ✅ Hecho: en móvil solo saludo, fecha, punto de conexión y avatar.
3. ~~**PWA instalable**~~ ✅ Hecho con `vite-plugin-pwa` (config en `vite.config.ts`). Logo en `public/logo-toldo.svg`; si cambia, regenera los íconos con `npm run generate-pwa-assets`. El service worker solo funciona en el build (`npm run build && npm run preview`), no en `npm run dev`.
4. ~~**Corregir `processSale`**~~ ✅ Hecho: updater puro con `deductStockFefo`.
5. ~~**Accesibilidad:** subir textos de 10-12 px y botones de 28 px a los mínimos indicados.~~ ✅ Hecho: `text-xs` = 13 px en `@theme` (index.css), botones de ícono de 44 px.
6. ~~**Fiado:** buscador de vecinos, sin vecino preseleccionado y con confirmación al pasar el tope (fue la tarea con menos éxito en la validación).~~ ✅ Hecho: `FiadoCustomerPicker` (buscador sin tildes, sin preselección, confirmación al pasar el tope).
7. ~~**Crear producto nuevo** desde la app (pedido recurrente del feedback).~~ ✅ Hecho: botón "Nuevo producto" en Productos, `NewProductModal` y `addProduct` en el contexto.
8. ~~**Migrar a la paleta y tipografías de la marca.**~~ ✅ Hecho: `@theme` en `src/index.css` redefine `slate` (neutros cálidos) y `emerald` (verde del semáforo); tokens `espresso`, `ambar`, `crema`…; CTA en ámbar con texto espresso; fuentes `font-display` y `font-hand`.
9. ~~**Limpiar dependencias** que sobran de AI Studio; renombrar el paquete (`react-example` → `stocksmart`); reescribir el README.~~ ✅ Hecho. Quedan 4 avisos moderados de `npm audit` en `glob`/`minimatch` (solo en el build del service worker, vía `vite-plugin-pwa`); no aplicar `audit fix --force` porque baja el plugin de versión.
10. **Más adelante:**
    - ~~Escáner real con cámara~~ ✅ Hecho: `useBarcodeScanner` (`src/hooks/`) usa `BarcodeDetector` y, si no existe, carga `@zxing/browser` bajo demanda. Necesita https (en `http://IP-PC:3000` no hay cámara; se puede escribir el código). Botón "Probar con un código de la demo" para presentaciones.
    - ~~Backend con sincronización~~ ✅ Hecho con Firebase (Auth + Firestore offline). Al primer ingreso se suben los datos del equipo (o la demo). Pendiente: varios dispositivos por bodega (transacciones) y paginar el historial de ventas cuando crezca.
11. **Bodega 3D para probar el escaneo.** ✅ Primera versión hecha en `bodega.html` + `src/bodega/` (React Three Fiber, sin drei). Fuera del caché del PWA (`globIgnores` en `vite.config.ts`). Si el navegador no bloquea el mouse (Pointer Lock), pasa a "modo arrastrar". Los 48 códigos de la demo son EAN-13 válidos; los datos guardados con 12 dígitos se encuentran igual (`findByBarcode`/`sameBarcode` en `domain/barcode.ts`). Ambientación: calle con casas vecinas, árboles y postes generados con semilla (`scenery.ts`), cielo gris de Lima con niebla, refrigeradores con vidrio para Lácteos y Bebidas (el vidrio no intercepta clics), decoración (`Decor.tsx`) y Don Pepe en la caja (`Cashier.tsx`, personaje ficticio). Una prueba recorre la grilla y confirma que la decoración no tapa el camino a ninguna góndola. Pendiente: lector láser (código exacto + Enter agrega a la canasta), multiusuario y stock en vivo.
    Idea original:
    - Página aparte `bodega.html` con Three.js / React Three Fiber (no Unity): bodeguita low-poly con toldo de marca, estantes por góndola (colores de `aisles.ts`) y los productos de la demo. Recorrido en primera persona con teclado y mouse; al hacer clic, el producto se acerca y muestra su etiqueta grande.
    - Se escanea con **código de barras** (estándar de los productos), apuntando el celular a la pantalla de la PC. Antes hay que pasar los códigos de la demo a **EAN-13 válidos** (hoy tienen 12 dígitos y sin dígito de control comprobado).
    - Etiquetas sin logos de marcas reales. Uso: demo con pantalla compartida, un solo usuario. Multiusuario y stock sincronizado cuando exista el backend (tiempo real).

## Documentos de referencia

En el proyecto de Claude "OPORTUNIDADES DE NEGOCIO - STOCKSMART": `StockSmart_contexto_proyecto.md` (negocio, segmento y marca), `StockSmart_mejoras.md` (auditoría de bugs y mejoras) y `StockSmart_v1.0_baja_fidelidad.md` (guía del PMV de baja fidelidad, versión que se entrega en el Avance 2).
