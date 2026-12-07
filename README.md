# Mioki 3D

Sitio de MIOKI STUDIO para objetos que resuelven necesidades cotidianas: Home & office, organización y accesorios. La portada destaca los productos compartidos por el usuario y dirige consultas a WhatsApp e Instagram: <https://www.instagram.com/mioki_3d/>.

El logo entregado para la marca se guarda en `public/images/brand/mioki-logo.png` y se usa en la portada.
Las consultas y compras también pueden llegar por WhatsApp al `+57 318 540 4038`.
La identidad visual usa tonos vino, rosa empolvado y crema; los contactos de WhatsApp e Instagram usan sus iconos de marca.

## Desarrollo local

```sh
pnpm install
pnpm dev
```

## Publicación

En la primera publicación, selecciona **Settings → Pages → Build and deployment → Source → GitHub Actions** en el repositorio. Después, cada cambio en `main` se compila y publica automáticamente desde GitHub Actions. La página estática incluye una colección navideña con nieve animada (desactivada cuando se prefiere reducir el movimiento) y un carrito que conserva la selección en el dispositivo y prepara el pedido por WhatsApp. Como los precios y la disponibilidad no están configurados para el catálogo actual, se confirman por WhatsApp antes de cerrar la compra:

<https://sebas010699.github.io/mioki-studio/>

Las fotos de temporada están en `public/images/products/osito-navideno.png`, `set-navideno.png`, `arboles-navidenos.png` y `coleccion-navidad.png`. No se muestran los antiguos precios de anillos; las secciones de administración, inventario de Supabase y Google Sheets descritas abajo son herramientas internas heredadas y requieren actualizarse antes de usarse con el nuevo catálogo.

## Inventario y administración

La tienda usa Supabase para mostrar el inventario y registrar cada pedido antes de abrir WhatsApp. Los pedidos pendientes reservan stock; desde el panel puedes marcarlos pagados o cancelarlos. Al cancelar un pedido pendiente, sus unidades vuelven al inventario.

1. En el proyecto de Supabase, abre **SQL Editor**, pega y ejecuta `supabase/migrations/20260717000000_inventory_orders.sql`.
2. En **Authentication → Users**, crea una cuenta para `sebas010699@hotmail.com` y define su contraseña.
3. En el repositorio de GitHub, abre **Settings → Secrets and variables → Actions → Variables** y crea estas variables con los valores de **Supabase → Project Settings → API**:
   - `NEXT_PUBLIC_SUPABASE_URL`: URL del proyecto.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: clave publicable (`sb_publishable_...`).
4. Para desarrollo local, copia esos dos valores a `.env.local` con los mismos nombres (puedes partir de `.env.example`). Reinicia `pnpm dev` después de cambiarlos.
5. Abre `/admin/` en el sitio e inicia sesión. Desde allí puedes modificar productos, precios, inventario y ver pedidos; cancelar uno pendiente devuelve sus unidades.

La clave publishable está diseñada para usarse en el navegador. **No** configures una clave `secret` ni `service_role` en el sitio, en GitHub Pages o en variables `NEXT_PUBLIC_*`. Los permisos de inventario y pedidos se aplican mediante RLS y funciones SQL; solamente la cuenta administradora indicada puede operar el panel.

## Inventario en Google Sheets

Puedes usar una hoja privada de Google para consultar productos y pedidos, sincronizar inventario y precios, y revisar ventas y ganancias brutas estimadas. Supabase sigue siendo la base oficial; los pedidos pendientes continúan reservando unidades y cancelar un pedido las devuelve al inventario. Los costos de compra se guardan solo en Sheets y no se publican en la tienda.

1. En Supabase **SQL Editor**, ejecuta `supabase/migrations/20261013000000_google_sheets_product_sync.sql` y después `supabase/migrations/20261014000000_google_sheets_concurrent_sync.sql`. La última migración conserva los cambios de stock cuando coinciden con una venta y solo permite sincronizar a la cuenta administradora.
2. Crea una hoja de cálculo privada en Google Sheets. Abre **Extensiones → Apps Script**, reemplaza el contenido de `Code.gs` por el código de `scripts/google-sheets-inventory.gs` y guarda el proyecto.
3. En Apps Script, abre **Configuración del proyecto → Propiedades del script** y agrega:
   - `SUPABASE_URL`: URL del proyecto Supabase.
   - `SUPABASE_PUBLISHABLE_KEY`: clave publicable (`sb_publishable_...`).
   - `ADMIN_EMAIL`: `sebas010699@hotmail.com`.
   - `ADMIN_PASSWORD`: la contraseña de la cuenta administradora de Supabase.
4. En Apps Script, ejecuta `setupInventory` y autoriza los permisos que solicita Google. La contraseña se elimina de las propiedades después de conectar; el script conserva una sesión renovable. Se crean las hojas **Inventario**, **Pedidos**, **Ventas por mes** y **Resumen**, con tablas filtrables, indicadores y gráficas.
5. En **Inventario**, edita **Stock**, **Precio venta (COP)** y **Precio compra (COP)**. Stock y precio de venta se sincronizan con Supabase; el costo de compra es privado de la hoja. Los costos registrados se guardan en **Historial de costos** y se aplican solo a pedidos pagados desde la fecha en que se ingresan; no se atribuye una ganancia retrospectiva a pedidos anteriores al primer costo registrado. **Ganancia bruta** es ventas menos costo de producto, no ganancia neta: no descuenta envíos, comisiones ni otros gastos. **Costo del inventario** solo suma productos cuyo costo está registrado. Los cambios manuales de stock se aplican como un ajuste a las existencias actuales para conservar unidades descontadas por ventas concurrentes. Una vez activada, la sincronización funciona automáticamente al editar inventario y cada cinco minutos.

Para actualizar una hoja ya conectada, reemplaza el contenido de Apps Script `Code.gs` por la versión actual de `scripts/google-sheets-inventory.gs`, guarda y recarga la hoja. Luego, una sola vez, elige **Juli y Sebas → Actualizar todo y activar sincronización automática**. Esa acción instala los activadores e intenta actualizar inventario, pedidos y resumen en el momento; si ya hay otra sincronización trabajando, evita el conflicto y los datos se actualizarán en el próximo ciclo automático. También migra la hoja antigua conservando los cambios pendientes de stock y precio. Las actualizaciones automáticas corren al editar inventario y cada cinco minutos. No es necesario ejecutar otras funciones manualmente. Las lecturas y escrituras se agrupan por rango y reintentan errores internos transitorios de Google Sheets; las referencias de sincronización se guardan en columnas ocultas.

Mantén la hoja y el proyecto de Apps Script privados, y compártelos solo con personas de confianza: quienes puedan editar el proyecto podrían actuar con los permisos de la cuenta administradora. Nunca pegues la contraseña ni una clave `secret` o `service_role` en celdas, en el código fuente o en el repositorio. Si Supabase rechaza o revoca el token de sesión, agrega temporalmente `ADMIN_PASSWORD` en las propiedades del script y vuelve a elegir **Juli y Sebas → Actualizar todo y activar sincronización automática**. El script inicia sesión de nuevo y elimina esa propiedad después del intento; no guarda la contraseña de forma permanente. Las modificaciones de código de esta integración no cambian la página publicada; el SQL y la configuración de Sheets son pasos separados.

### Borrar todo el historial de pedidos

Si realmente quieres eliminar todos los pedidos y reiniciar la numeración desde 1, copia y ejecuta manualmente `supabase/maintenance/clear_order_history_and_restart_numbers.sql` en Supabase **SQL Editor**. Esta operación es irreversible: elimina pedidos y sus detalles; devuelve al inventario las unidades reservadas por pedidos pendientes, pero no modifica el stock por pedidos pagados o cancelados. Después, actualiza **Pedidos** y el resumen desde el menú **Juli y Sebas** en Google Sheets.
