# Capítulo 11 · Filtros, Vistas por URL, Sidebar e Interacción

## 1. Arquitectura general de filtrado e interacción

Para evitar la saturación visual sobre el Área Metropolitana de Asunción y distinguir con claridad entre eventos verificados, pendientes y antecedentes periodísticos, la interfaz del visor `/mapa` articula cinco piezas coordinadas:

1. **Selector de categoría en URL (`?vista=todos|reportes|noticias`)**: Integrado en la barra de navegación superior ([`Navigation.tsx`](../../src/components/Navigation.tsx)) y parseado con [`src/lib/mapVista.ts`](../../src/lib/mapVista.ts).
2. **Portal del panel de filtros en cabecera (`FiltersUIContext.tsx` + `FilterPanel.tsx`)**: El botón *"Filtros"* vive en el header global y despliega el panel mediante un Portal de React (`createPortal`) anclado exactamente debajo del botón.
3. **Barra flotante de filtros rápidos (`QuickFilters.tsx`)**: Ubicada junto al buscador geográfico sobre el mapa, permite activar o desactivar con un toque las etiquetas de afectación más frecuentes.
4. **Motor unificado de actividad (`src/lib/activity.ts`)**: Combina reportes y noticias filtrados en una sola secuencia cronológica (`ActivityItem[]`).
5. **Panel lateral sincronizado (`SidebarReports.tsx`)**: Lista la **Actividad reciente** visible en el mapa y, al hacer clic sobre cualquier tarjeta, realiza un vuelo animado (`flyTo`) y abre el `Popup` del marcador correspondiente.

---

## 2. Filtrado de categoría mediante URL (`src/lib/mapVista.ts`)

En lugar de ocultar las fuentes únicamente en un estado volátil, la categoría principal forma parte de la URL de `/mapa`:

| URL | Valor `MapVista` | Capas activas en `MapView` | Comportamiento de filtros específicos |
| :--- | :---: | :--- | :--- |
| `/mapa` *(sin parámetro)* | `'todos'` | Reportes + Noticias | Todos los filtros habilitados. |
| `/mapa?vista=reportes` | `'reportes'` | Solo Reportes (web, WhatsApp y manuales) | Todos los filtros de reportes y Heatmap habilitados. |
| `/mapa?vista=noticias` | `'noticias'` | Solo Noticias (`dataset_principal` + `noticias_historicas`) | Las secciones exclusivas de reportes (Estado, Afectaciones, Mapa de calor y `QuickFilters`) se deshabilitan/ocultan automáticamente sin perder la selección previa del usuario. |

Esto permite compartir enlaces directos a una vista específica desde [`Navigation.tsx`](../../src/components/Navigation.tsx).

---

## 3. Panel de filtros (`FilterPanel.tsx`) y valores por defecto

El componente [`src/components/FilterPanel.tsx`](../../src/components/FilterPanel.tsx) organiza sus controles en secciones desplegables tipo acordeón e incorpora un botón **`Restablecer filtros`** en su pie:

| Control | Estado en `MapView.tsx` | Valor por defecto | Comportamiento |
| :--- | :--- | :--- | :--- |
| **Mapa base** | `activeBaseMap` | `'light'` | Alterna entre *Claro* (Esri Light Gray), *Calles* (OpenStreetMap) y *Satélite* (Esri World Imagery). |
| **Estado de reportes** | `selectedStatuses` | **`['validado']`** (`DEFAULT_STATUSES`) | Muestra por defecto únicamente reportes **verificados**; el usuario puede marcar también `pendiente` (*los reportes `rechazado` nunca se exponen en el mapa público*). |
| **Fecha** | `selectedDateRange` | **`'todo'`** (`DEFAULT_DATE_RANGE`) | Filtra tanto reportes como noticias por `'todo'`, `'hoy'`, `'7dias'` o `'30dias'` mediante `matchesDateRange()`. |
| **Afectaciones (11 tags)** | `selectedTags` | `[]` (todas) | Selección múltiple sincronizada bidireccionalmente con `QuickFilters.tsx`. |
| **Opciones: Mapa de calor** | `isHeatmapVisible` | `false` | Conmuta entre pines individuales y la capa de densidad `HeatmapLayer`. |
| **Restablecer filtros** | `handleResetFilters()` | — | Restaura `selectedStatuses = ['validado']`, `selectedDateRange = 'todo'` y `selectedTags = []`, habilitándose solo cuando algún filtro difiere del valor por defecto. |

---

## 4. Contexto y Portal del menú de filtros (`FiltersUIContext.tsx`)

En [`app/layout.tsx`](../../app/layout.tsx), toda la aplicación está envuelta en `<FiltersUIProvider>` ([`src/components/FiltersUIContext.tsx`](../../src/components/FiltersUIContext.tsx)):
- `Navigation.tsx` registra la referencia DOM del contenedor del botón *"Filtros"* (`setAnchorEl`) y muestra un indicador visual cuando el panel está abierto.
- `MapView.tsx` renderiza `<FilterPanel />` dentro de ese contenedor usando `createPortal(...)`, logrando que el menú cuelgue limpiamente del header superior sin duplicar estado global ni acoplar componentes no relacionados con `/mapa`.

---

## 5. Chips rápidos (`QuickFilters.tsx`) y Buscador (`SearchBar.tsx`)

En la franja superior del lienzo cartográfico se disponen:
- **[`SearchBar.tsx`](../../src/components/SearchBar.tsx)**: Geocodificador con autocompletado sobre Nominatim (`countrycodes=py`) que centra el mapa (`flyTo` a zoom 16) en cualquier calle, avenida o barrio buscado.
- **[`QuickFilters.tsx`](../../src/components/QuickFilters.tsx)**: Chips interactivos compartiendo el mismo estado `selectedTags` que `FilterPanel.tsx`, pensados para filtrar en un toque afectaciones críticas (como *Calle inundada*, *Árbol caído* o *Interrupción de tránsito*) especialmente desde pantallas móviles.

---

## 6. Panel lateral unificado de Actividad Reciente (`SidebarReports.tsx` + `activity.ts`)

El módulo [`src/lib/activity.ts`](../../src/lib/activity.ts) transforma `filteredReports` y `filteredNews` en una lista única `activityItems` ordenada de más reciente a más antigua:

- En **escritorio (`>= 768px` con puntero fino)**, el panel lateral se abre automáticamente al entrar al mapa e invoca `mapRef.invalidateSize()` tras la transición CSS.
- En **dispositivos móviles**, inicia cerrado para priorizar el mapa a pantalla completa y puede desplegarse desde su pestaña/botón lateral.
- Al pulsar una tarjeta del panel (`handleSelectItemFromSidebar`), si el mapa de calor estaba activo se desactiva para revelar los pines, la cámara vuela hacia las coordenadas del evento y, al terminar el movimiento (`moveend`), se abre automáticamente el `Popup` del marcador correspondiente.

---

## 7. Resumen de archivos de interfaz e interacción

| Archivo | Rol en la experiencia de usuario |
| :--- | :--- |
| [`src/components/Navigation.tsx`](../../src/components/Navigation.tsx) | Barra global, selector de `?vista=` y botón ancla de filtros. |
| [`src/components/FiltersUIContext.tsx`](../../src/components/FiltersUIContext.tsx) | Coordinación de apertura y anclaje DOM mediante React Context + Portal. |
| [`src/lib/mapVista.ts`](../../src/lib/mapVista.ts) | Tipado y construcción de URLs para las vistas `todos`, `reportes` y `noticias`. |
| [`src/lib/activity.ts`](../../src/lib/activity.ts) | Normalización de fechas, filtrado temporal y unificación de `ActivityItem`. |
| [`src/components/FilterPanel.tsx`](../../src/components/FilterPanel.tsx) | Acordeones de filtros, 11 etiquetas, valores por defecto y `Restablecer filtros`. |
| [`src/components/QuickFilters.tsx`](../../src/components/QuickFilters.tsx) | Chips rápidos flotantes de afectaciones. |
| [`src/components/SidebarReports.tsx`](../../src/components/SidebarReports.tsx) | Panel lateral colapsable de actividad reciente sincronizado con los popups de Leaflet. |
| [`src/components/SearchBar.tsx`](../../src/components/SearchBar.tsx) | Búsqueda de direcciones y barrios vía Nominatim. |
