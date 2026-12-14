# Capítulo 08 · Mapa Interactivo y Leaflet

## 1. Introducción y papel del mapa en la plataforma

El mapa interactivo constituye el eje central de la plataforma web de monitoreo de inundaciones en el Área Metropolitana de Asunción. Transforma registros estructurados de **cinco tablas de Supabase** en representaciones espaciales dinámicas e interactivas sobre el territorio.

### Funciones principales en la plataforma:
1. **Unificación multicanal de reportes (`ReportMarker`)**: Despliega en un único lienzo los reportes ciudadanos web (`reportes`), los reportes recibidos vía bot (`reportes_whatsapp`) y los reportes verificados cargados desde el panel administrativo (`reportes_manual` con `estado = 'validado'`).
2. **Representación territorial de prensa (`NewsMarker`)**: Visualiza de forma combinada y deduplicada las noticias de `dataset_principal` y `noticias_historicas`.
3. **Capa analítica de mapa de calor (`HeatmapLayer`)**: Proyecta la densidad espacial de reportes visibles para identificar puntos críticos de anegamiento.
4. **Geolocalización y selección espacial (`ReportForm` e `InteractiveMap`)**: Permite tanto a ciudadanos como a administradores fijar coordenadas mediante GPS, clic directo sobre el mapa, enlaces de Google Maps o geocodificación Nominatim.

---

## 2. Dependencias cartográficas en `package.json`

En [`package.json`](../../package.json) se declaran las siguientes librerías geoespaciales:

| Dependencia | Versión | Función en la plataforma |
| :--- | :--- | :--- |
| `leaflet` | `^1.9.4` | Motor cartográfico JavaScript 2D (mosaicos, proyecciones WGS84, eventos y animaciones `flyTo`). |
| `react-leaflet` | `^5.0.0` | Componentes declarativos de React (`<MapContainer>`, `<TileLayer>`, `<Marker>`, `<Popup>`). |
| `leaflet.heat` | `^0.2.0` | Plugin imperativo de Leaflet para calcular mapas de calor de densidad. |
| `@types/leaflet` / `@types/leaflet.heat` | `^1.9.21` / `^0.2.5` | Tipado estático de TypeScript para la API de Leaflet y mapas de calor. |

---

## 3. Jerarquía de componentes cartográficos

El proyecto utiliza Leaflet en dos contextos: el **visor público principal** (`/mapa`) y los **selectores interactivos de ubicación** en los formularios público y administrativo:

```text
1. Visor público (/mapa)
   └─ app/mapa/page.tsx
        └─ src/components/MapClient.tsx (dynamic import con ssr: false + Suspense)
             └─ src/components/MapView.tsx
                  ├─ src/components/SearchBar.tsx          (Geocodificación Nominatim)
                  ├─ src/components/QuickFilters.tsx       (Chips rápidos de afectaciones)
                  ├─ src/components/FilterPanel.tsx        (Portal en cabecera vía FiltersUIContext)
                  ├─ src/components/SidebarReports.tsx     (Panel lateral de Actividad reciente)
                  ├─ src/components/ReportMarker.tsx       (Marcadores de reportes web/WhatsApp/manual)
                  ├─ src/components/NewsMarker.tsx         (Marcadores de noticias)
                  ├─ src/components/HeatmapLayer.tsx       (Capa de calor de reportes)
                  └─ src/components/CustomZoomControl.tsx  (Controles flotantes + / -)

2. Selectores de ubicación en formularios
   ├─ src/components/ReportForm.tsx       (Mini-mapa Leaflet integrado en modal ciudadano)
   └─ src/components/InteractiveMap.tsx   (Mapa selector reutilizado en ManualForm.tsx en /admin/carga-manual)
```

---

## 4. Carga cliente sin SSR (`"use client"` y `ssr: false`)

Leaflet accede directamente a `window` y `document` al inicializarse. Para evitar fallos `window is not defined` durante el renderizado en servidor de Next.js 16:

- **[`src/components/MapClient.tsx`](../../src/components/MapClient.tsx)** importa `MapView` mediante `dynamic(() => import('./MapView'), { ssr: false })` envuelto en `<Suspense>` (necesario porque `MapView` lee `useSearchParams()`).
- En `/admin/carga-manual`, **[`src/components/ManualForm.tsx`](../../src/components/ManualForm.tsx)** carga [`InteractiveMap.tsx`](../../src/components/InteractiveMap.tsx) también con `dynamic(..., { ssr: false })`.

---

## 5. Configuración inicial y los 3 mapas base reales

El mapa inicia centrado en Asunción (`ASUNCION_CENTER = [-25.2855, -57.6150]`, `zoom = 13`, `SELECTED_ITEM_ZOOM = 16`). En [`src/components/MapView.tsx`](../../src/components/MapView.tsx) están configurados tres proveedores gratuitos de mosaicos (*tiles*) sin requerir claves comerciales:

| Clave interna | Nombre en UI | Proveedor y URL del `TileLayer` | `maxNativeZoom` |
| :--- | :--- | :--- | :---: |
| **`light`** *(Por defecto)* | Mapa claro | Esri Canvas Light Gray (`.../Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`) | `16` |
| **`voyager`** | Calles | OpenStreetMap Standard (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`) | `19` |
| **`satellite`** | Satélite | Esri World Imagery (`.../World_Imagery/MapServer/tile/{z}/{y}/{x}`) | `19` |

---

## 6. Consolidación de las 5 fuentes de datos desde Supabase

Al montarse `MapView.tsx`, un efecto asíncrono ejecuta cinco lecturas simultáneas (`Promise.all`):

1. **`public.reportes`** (`estado != 'rechazado'`): Mapeado a `Report` con `origen: 'web'` y `dateTime: creado_en`.
2. **`public.reportes_whatsapp`** (`estado != 'rechazado'`): Mapeado a `Report` con `origen: 'whatsapp'` y `dateTime: creado_en`.
3. **`public.reportes_manual`** (`estado = 'validado'`): Mapeado a `Report` con `origen: 'manual'` y **`dateTime: fecha_evento || creado_en`**, respetando la fecha real en que sucedió la inundación.
4. **`public.dataset_principal`** + **`public.noticias_historicas`**: Normalizados con un *parser* tolerante de coordenadas (acepta `latitud`/`longitud` o `lat`/`lng`, números o cadenas con coma decimal), deduplicados por `id` y filtrados para descartar coordenadas fuera de rango o nulas.

Si ocurre un fallo total de red y no hay datos remotos disponibles, el visor cuenta con un respaldo controlado hacia `mockReports` ([`src/data/reports.ts`](../../src/data/reports.ts)).

---

## 7. Marcadores vectoriales SVG (`L.divIcon`), Popups y sincronización

Para evitar dependencias de imágenes `.png` rotas en bundlers modernos, todos los pines del proyecto (`ReportMarker`, `NewsMarker`, `ReportForm` e `InteractiveMap`) utilizan iconos vectoriales SVG generados con `L.divIcon`:

- **[`ReportMarker.tsx`](../../src/components/ReportMarker.tsx)**:
  - Pin azul (`#2563eb`) cuando `report.status === 'validado'`.
  - Pin ámbar (`#d97706`) con centro claro cuando `report.status === 'pendiente'`.
  - Muestra estado, fecha/hora, descripción, etiquetas de afectación e imagen de evidencia (detectando formatos `.heic`/`.heif` para ofrecer enlace directo cuando el navegador de escritorio no los decodifica nativamente).
- **[`NewsMarker.tsx`](../../src/components/NewsMarker.tsx)**:
  - Pin ámbar (`#d97706`, 24×24 px) con popup estructurado: insignia de noticia histórica, titular, imagen opcional, descripción, fecha (`dd/MM/yyyy`), tipo de evento, gravedad, fuente, ubicación textual y botón externo *"Ver noticia completa"*.
- **Apertura sincronizada desde el panel lateral**: Cada marcador se registra en un diccionario `itemMarkers` (`Map<string, L.Marker>`) mediante su `markerKey` (`report:<id>` o `news:<id>`). Al seleccionar un elemento en [`SidebarReports.tsx`](../../src/components/SidebarReports.tsx), el mapa ejecuta `flyTo` hasta nivel de zoom 16 y abre automáticamente el `Popup` correspondiente aplicando `POPUP_AUTOPAN_PADDING_TOP_LEFT` ([`src/lib/activity.ts`](../../src/lib/activity.ts)) para no quedar tapado por las barras superiores.

---

## 8. Capa de mapa de calor (`HeatmapLayer.tsx`) y controles auxiliares

- **[`HeatmapLayer.tsx`](../../src/components/HeatmapLayer.tsx)**: Genera una superficie continua de densidad a partir de `filteredReports` usando `leaflet.heat`. Se desactiva automáticamente si el usuario cambia a la vista exclusiva de noticias (`?vista=noticias`), conservando la preferencia guardada al regresar a `todos` o `reportes`.
- **[`SearchBar.tsx`](../../src/components/SearchBar.tsx)**: Consulta la API abierta de Nominatim restringida a Paraguay (`countrycodes=py`) y desplaza suavemente el encuadre (`mapRef.flyTo`) hacia el barrio o intersección buscada.
- **[`InteractiveMap.tsx`](../../src/components/InteractiveMap.tsx)**: Componente dedicado al formulario administrativo `ManualForm`, que permite fijar o corregir con un clic la posición exacta de un reporte manual y recentra automáticamente la vista cuando las coordenadas cambian desde cualquiera de las otras pestañas (Google Maps, Coordenadas o Dirección).

---

## 9. Resumen de archivos del subsistema cartográfico

| Archivo | Responsabilidad |
| :--- | :--- |
| [`app/mapa/page.tsx`](../../app/mapa/page.tsx) | Ruta pública `/mapa`. |
| [`src/components/MapClient.tsx`](../../src/components/MapClient.tsx) | Carga dinámica sin SSR y `<Suspense>`. |
| [`src/components/MapView.tsx`](../../src/components/MapView.tsx) | Orquestación general del mapa, consultas paralelas a las 5 tablas y sincronización UI. |
| [`src/components/ReportMarker.tsx`](../../src/components/ReportMarker.tsx) | Pin SVG diferenciando validados/pendientes y popup ciudadano/WhatsApp/manual. |
| [`src/components/NewsMarker.tsx`](../../src/components/NewsMarker.tsx) | Pin SVG y popup periodístico para noticias históricas y `dataset_principal`. |
| [`src/components/HeatmapLayer.tsx`](../../src/components/HeatmapLayer.tsx) | Mapa de calor basado en `leaflet.heat`. |
| [`src/components/SearchBar.tsx`](../../src/components/SearchBar.tsx) | Geocodificación de lugares en Paraguay con Nominatim. |
| [`src/components/CustomZoomControl.tsx`](../../src/components/CustomZoomControl.tsx) | Controles de zoom personalizados. |
| [`src/components/InteractiveMap.tsx`](../../src/components/InteractiveMap.tsx) | Selector cartográfico interactivo para carga y edición manual en `/admin/carga-manual`. |
