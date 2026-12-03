# Capítulo 04: Estructura y Funcionamiento del Proyecto Next.js

Este documento proporciona un desglose técnico, descriptivo y exhaustivo de la **estructura real del código fuente** del proyecto de tesis. Documenta detalladamente la arquitectura híbrida (componentes de servidor, componentes de cliente y *Server Actions*), las rutas públicas y administrativas, los componentes reutilizables, las utilidades de seguridad y los scripts SQL incluidos en el repositorio actual.

---

## 1. Objetivo del capítulo

El propósito de este capítulo es brindar un mapa de orientación claro y preciso para cualquier persona que abra el repositorio, permitiendo responder de inmediato:

- **¿Dónde está cada módulo del proyecto?**
- **¿Qué función cumple cada carpeta (`app/`, `src/`, `supabase/`, `docs/`)?**
- **¿Cómo se dividen las rutas públicas y las rutas protegidas del panel administrativo (`/admin`)?**
- **¿Dónde residen los componentes cartográficos, formularios y filtros?**
- **¿Cómo se conectan las páginas, las *Server Actions*, el proxy de sesión y Supabase?**

---

## 2. Raíz del proyecto

Se denomina **raíz del proyecto** a la carpeta principal que contiene el archivo [`package.json`](../../package.json) y agrupa todo el código de la aplicación:

```text
my-app/
```

Todos los comandos de desarrollo y construcción (`npm run dev`, `npm run build`, `npm run lint`) deben ejecutarse posicionados exactamente en este directorio.

---

## 3. Árbol general del proyecto

A continuación se presenta el mapa de archivos y carpetas **realmente existente** en el repositorio:

```text
my-app/
├── app/                              # Enrutamiento principal de Next.js 16 (App Router)
│   ├── admin/                        # Panel administrativo protegido por sesión y rol
│   │   ├── carga-manual/             # Ruta `/admin/carga-manual` (Alta y edición manual)
│   │   │   ├── actions.ts            # Server Actions: crear, actualizar y resolver URLs cortas
│   │   │   └── page.tsx              # Página SSR protegida (soporta `?editar=<uuid>`)
│   │   ├── login/                    # Ruta `/admin/login` (Inicio de sesión administrativo)
│   │   │   └── page.tsx
│   │   ├── manuales/                 # Ruta `/admin/manuales` (Gestión de reportes manuales)
│   │   │   ├── ManualReportActions.tsx
│   │   │   ├── actions.ts            # Server Actions: cambiar estado y eliminar con limpieza Storage
│   │   │   └── page.tsx
│   │   ├── noticias/                 # Ruta `/admin/noticias` (Moderación de noticias)
│   │   │   ├── NoticiaActions.tsx
│   │   │   ├── actions.ts            # Server Actions: rechazar y restaurar noticia
│   │   │   └── page.tsx
│   │   ├── whatsapp/                 # Ruta `/admin/whatsapp` (Moderación canal WhatsApp)
│   │   │   ├── WhatsappReportActions.tsx
│   │   │   ├── actions.ts            # Server Actions: aprobar, rechazar y restaurar WhatsApp
│   │   │   └── page.tsx
│   │   ├── AdminNav.tsx              # Barra de pestañas de las 5 secciones administrativas
│   │   ├── ReportActions.tsx         # Botones interactivos de moderación ciudadana
│   │   ├── actions.ts                # Server Actions de autenticación (login / logout)
│   │   ├── page.tsx                  # Ruta `/admin` (Moderación de reportes ciudadanos web)
│   │   └── review-actions.ts         # Server Actions: aprobar, rechazar (SHA-256) y restaurar
│   ├── estaciones/                   # Ruta `/estaciones` (Interfaz preparada para nodos IoT)
│   │   └── page.tsx
│   ├── mapa/                         # Ruta `/mapa` (Visor cartográfico público principal)
│   │   └── page.tsx
│   ├── test-db/                      # Ruta `/test-db` (Diagnóstico básico de lectura)
│   │   └── page.tsx
│   ├── favicon.ico                   # Ícono de pestaña del navegador
│   ├── globals.css                   # Estilos globales y directivas Tailwind CSS 4
│   ├── layout.tsx                    # Layout raíz con `FiltersUIProvider` y `Navigation`
│   └── page.tsx                      # Página de inicio (Landing Page)
├── src/                              # Módulos reutilizables de interfaz, lógica y tipos
│   ├── components/                   # 16 componentes React (mapa, formularios, filtros, UI)
│   ├── data/                         # Datos locales de contingencia (`reports.ts`)
│   ├── lib/                          # Clientes Supabase, autorización admin y utilidades
│   │   ├── admin/
│   │   │   └── auth.ts               # Capa DAL: `checkIsAdmin()` y `requireAdmin()`
│   │   ├── supabase/
│   │   │   └── server.ts             # Cliente Supabase SSR basado en cookies (`@supabase/ssr`)
│   │   ├── activity.ts               # Unificación y filtrado temporal de reportes y noticias
│   │   ├── mapVista.ts               # Parser de vistas URL (`todos | reportes | noticias`)
│   │   └── supabase.ts               # Cliente Supabase de navegador (`@supabase/supabase-js`)
│   └── types/                        # Interfaces TypeScript (`report.ts`)
├── supabase/                         # Infraestructura SQL versionada de base de datos y Storage
│   ├── migrations/                   # Migraciones numeradas de seguridad RLS y buckets
│   └── manual/                       # Scripts SQL idempotentes (admin, RPCs y políticas)
├── public/                           # Recursos estáticos servidos desde `/`
├── docs/                             # Documentación académica y técnica estructurada
├── .env.local                        # Variables de entorno locales (ignorado en Git)
├── .gitignore                        # Exclusiones del control de versiones
├── AGENTS.md                         # Reglas de contexto para agentes de desarrollo IA
├── CLAUDE.md                         # Referencia a `AGENTS.md`
├── eslint.config.mjs                 # Configuración de ESLint 9
├── next.config.ts                    # Dominios remotos permitidos para imágenes
├── package.json                      # Scripts y dependencias del proyecto
├── package-lock.json                 # Árbol exacto de versiones instaladas
├── postcss.config.mjs                # Configuración PostCSS para Tailwind CSS 4
├── proxy.ts                          # Proxy de Next.js 16 para refresco de sesión en `/admin`
└── tsconfig.json                     # Configuración del compilador TypeScript y alias `@/*`
```

---

## 4. Carpeta `app/` y sistema de rutas

La carpeta `app/` implementa el **App Router** de Next.js 16, combinando páginas públicas de libre acceso con un subárbol administrativo protegido.

### Tabla completa de rutas de la aplicación

| Ruta URL | Archivo principal | Acceso | Función en la plataforma |
| :--- | :--- | :---: | :--- |
| **`/`** | [`app/page.tsx`](../../app/page.tsx) | Público | *Landing page* institucional con contexto del AMA y accesos rápidos. |
| **`/mapa`** | [`app/mapa/page.tsx`](../../app/mapa/page.tsx) | Público | Visor cartográfico interactivo a pantalla completa (`MapClient` -> `MapView`). Soporta `?vista=todos\|reportes\|noticias`. |
| **`/estaciones`** | [`app/estaciones/page.tsx`](../../app/estaciones/page.tsx) | Público | Maquetado del panel hidrometeorológico para las futuras estaciones IoT. |
| **`/test-db`** | [`app/test-db/page.tsx`](../../app/test-db/page.tsx) | Público (Dev) | Página auxiliar de diagnóstico de conectividad con Supabase. |
| **`/admin/login`** | [`app/admin/login/page.tsx`](../../app/admin/login/page.tsx) | Público | Formulario de autenticación para administradores. |
| **`/admin`** | [`app/admin/page.tsx`](../../app/admin/page.tsx) | Admin | Bandeja de moderación de **Reportes ciudadanos** web (con URLs firmadas del bucket privado si la foto pública fue retirada). |
| **`/admin/whatsapp`** | [`app/admin/whatsapp/page.tsx`](../../app/admin/whatsapp/page.tsx) | Admin | Bandeja de moderación de **Reportes de WhatsApp**. |
| **`/admin/noticias`** | [`app/admin/noticias/page.tsx`](../../app/admin/noticias/page.tsx) | Admin | Moderación de visibilidad de artículos en **Noticias históricas** (`dataset_principal`). |
| **`/admin/manuales`** | [`app/admin/manuales/page.tsx`](../../app/admin/manuales/page.tsx) | Admin | Listado filtrable y gestión CRUD de **Reportes manuales** (aprobar, pasar a pendiente, rechazar, editar, eliminar). |
| **`/admin/carga-manual`** | [`app/admin/carga-manual/page.tsx`](../../app/admin/carga-manual/page.tsx) | Admin | Formulario de **Carga manual** y modo edición (`?editar=<uuid>`) de incidentes verificados. |

---

## 5. Componentes React en `src/components/`

El directorio [`src/components/`](../../src/components/) aloja **16 componentes** especializados:

| Componente | Archivo | Función principal |
| :--- | :--- | :--- |
| **`Navigation`** | [`Navigation.tsx`](../../src/components/Navigation.tsx) | Barra superior global con submenú de vistas del mapa (`Todo`, `Reportes`, `Noticias`), ancla del botón `Filtros` y navegación móvil. |
| **`FiltersUIContext`** | [`FiltersUIContext.tsx`](../../src/components/FiltersUIContext.tsx) | Contexto React que coordina la apertura/cierre del panel de filtros y el nodo DOM del header donde se monta mediante `createPortal`. |
| **`MapClient`** | [`MapClient.tsx`](../../src/components/MapClient.tsx) | Cargador dinámico (`next/dynamic` con `ssr: false`) que evita errores de `window` en Leaflet e incluye `<Suspense>`. |
| **`MapView`** | [`MapView.tsx`](../../src/components/MapView.tsx) | Orquestador principal del mapa público: consulta las 5 tablas en paralelo, normaliza datos, gestiona capas base, selección y filtros. |
| **`ReportMarker`** | [`ReportMarker.tsx`](../../src/components/ReportMarker.tsx) | Marcador tipo pin SVG (`L.divIcon`) coloreado según estado (`validado` azul `#2563eb`, `pendiente` ámbar `#d97706`) con popup de evidencias, soporte HEIC y registro de referencia. |
| **`NewsMarker`** | [`NewsMarker.tsx`](../../src/components/NewsMarker.tsx) | Marcador tipo pin SVG ámbar (`#d97706`) para eventos de prensa con popup periodístico y enlace a la fuente original. |
| **`HeatmapLayer`** | [`HeatmapLayer.tsx`](../../src/components/HeatmapLayer.tsx) | Capa imperativa de densidad espacial basada en `leaflet.heat` para reportes visibles. |
| **`FilterPanel`** | [`FilterPanel.tsx`](../../src/components/FilterPanel.tsx) | Panel acordeón de filtros (Mapa base, Estado, Fecha, 11 Afectaciones, Mapa de calor y botón `Restablecer filtros`). |
| **`QuickFilters`** | [`QuickFilters.tsx`](../../src/components/QuickFilters.tsx) | Barra horizontal flotante de chips rápidos para filtrar afectaciones frecuentes directamente sobre el mapa. |
| **`SidebarReports`** | [`SidebarReports.tsx`](../../src/components/SidebarReports.tsx) | Panel lateral sincronizado de **Actividad reciente** (combina reportes y noticias visibles) con *flyTo* y apertura automática de popup. |
| **`SearchBar`** | [`SearchBar.tsx`](../../src/components/SearchBar.tsx) | Buscador geográfico conectado a Nominatim (acotado a Paraguay) con autocompletado y *debounce*. |
| **`CustomZoomControl`** | [`CustomZoomControl.tsx`](../../src/components/CustomZoomControl.tsx) | Botones flotantes personalizados de acercamiento (`+`) y alejamiento (`-`). |
| **`ReportForm`** | [`ReportForm.tsx`](../../src/components/ReportForm.tsx) | Modal público para enviar reportes ciudadanos (GPS/mapa, cámara o galería, hasta 50 MB, TUS, *honeypot* y validación temporal). |
| **`ManualForm`** | [`ManualForm.tsx`](../../src/components/ManualForm.tsx) | Formulario administrativo de 2 columnas para crear o editar reportes manuales con 4 métodos de ubicación, huso horario de Paraguay y subida a Storage. |
| **`InteractiveMap`** | [`InteractiveMap.tsx`](../../src/components/InteractiveMap.tsx) | Mapa selector Leaflet reutilizable dentro de `ManualForm` para fijar coordenadas con clic y animación `flyTo`. |

*(Además, los subcomponentes específicos de botones de moderación administrativa viven junto a sus rutas en `app/admin/AdminNav.tsx`, `ReportActions.tsx`, `WhatsappReportActions.tsx`, `NoticiaActions.tsx` y `ManualReportActions.tsx` para mantener cohesión con sus Server Actions).*

---

## 6. Utilidades y capa de acceso a datos (`src/lib/` y `src/types/`)

- **[`src/lib/supabase.ts`](../../src/lib/supabase.ts)**: Cliente público de navegador (`createClient` de `@supabase/supabase-js`) utilizado por el visor `/mapa` y la subida pública de imágenes.
- **[`src/lib/supabase/server.ts`](../../src/lib/supabase/server.ts)**: Cliente de servidor (`createServerClient` de `@supabase/ssr`) que lee y actualiza la sesión de Supabase Auth almacenada en cookies HTTP seguras, sin utilizar jamás `service_role` en la aplicación web.
- **[`src/lib/admin/auth.ts`](../../src/lib/admin/auth.ts)**: Capa de autorización (*Data Access Layer*) marcada con `import 'server-only'`. Expone `requireAdmin()`, que valida el usuario contra Supabase Auth (`getUser()`) y verifica en PostgreSQL su pertenencia a la nómina de administradores mediante la RPC `es_administrador_actual()`.
- **[`src/lib/activity.ts`](../../src/lib/activity.ts)**: Funciones puras (`buildActivityItems`, `matchesDateRange`, `getReportDate`, `getNewsDate`) que unifican reportes y noticias bajo el tipo discriminado `ActivityItem` ordenado cronológicamente.
- **[`src/lib/mapVista.ts`](../../src/lib/mapVista.ts)**: Define el tipo `MapVista` (`'todos' | 'reportes' | 'noticias'`), el parser de query string `parseVista()` y el constructor de enlaces `mapaHref()`.
- **[`src/types/report.ts`](../../src/types/report.ts)**: Define las interfaces centrales `Report` (con `origen?: 'web' | 'whatsapp' | 'manual'`) y `NoticiaHistorica`.

---

## 7. Carpeta `supabase/` (Infraestructura SQL)

El repositorio versiona todos los scripts SQL necesarios para reproducir o auditar la seguridad del backend:

- **`supabase/migrations/`**:
  - [`20261023_etapa1_seguridad.sql`](../../supabase/migrations/20261023_etapa1_seguridad.sql): Esquema `private`, tabla `private.administradores`, función `private.es_administrador()`, endurecimiento de RLS e índices/columnas de moderación.
  - [`20261024_etapa1_bloque2_storage.sql`](../../supabase/migrations/20261024_etapa1_bloque2_storage.sql): Configuración del bucket privado `reportes-privados` y políticas de resguardo de evidencias.
- **`supabase/manual/`**:
  - [`admin_setup.sql`](../../supabase/manual/admin_setup.sql), [`etapa4_validacion.sql`](../../supabase/manual/etapa4_validacion.sql), [`reportes_restauracion.sql`](../../supabase/manual/reportes_restauracion.sql), [`diagnostico_retiro.sql`](../../supabase/manual/diagnostico_retiro.sql): Alta de administradores y RPCs de moderación/restauración de reportes ciudadanos.
  - [`whatsapp_moderacion.sql`](../../supabase/manual/whatsapp_moderacion.sql): Listado y RPCs de moderación para `reportes_whatsapp`.
  - [`noticias_moderacion.sql`](../../supabase/manual/noticias_moderacion.sql) y [`noticias_diagnostico.sql`](../../supabase/manual/noticias_diagnostico.sql): Moderación y diagnóstico de `dataset_principal`.
  - [`reportes_manual_politicas.sql`](../../supabase/manual/reportes_manual_politicas.sql): Permisos `GRANT`, política RLS de inserción validada y política de borrado en Storage para `imagenes/manuales/%`.

---

## 8. `proxy.ts` (Pasarela de sesión en Next.js 16)

En Next.js 16, el archivo [`proxy.ts`](../../proxy.ts) en la raíz reemplaza la antigua convención `middleware.ts`. Su alcance está acotado exclusivamente a `/admin` y `/admin/:path*`:

```typescript
export const config = {
  matcher: ['/admin', '/admin/:path*'],
};
```

- **Sitio público sin sobrecarga**: Las rutas `/`, `/mapa` y `/estaciones` no pasan por el proxy.
- **Refresco de sesión y redirección optimista**: En `/admin/*`, refresca las cookies de `@supabase/ssr`, aplica cabeceras `Cache-Control: private, no-store` y redirige a `/admin/login` si no hay sesión activa. La autorización definitiva se vuelve a exigir en servidor dentro de cada página y *Server Action* mediante `requireAdmin()`.

---

## 9. `package.json` y dependencias instaladas

El archivo [`package.json`](../../package.json) declara las siguientes dependencias productivas:

- **Framework y UI**: `next` (`16.2.4`), `react` (`19.2.4`), `react-dom` (`19.2.4`), `lucide-react` (`^1.14.0`), `date-fns` (`^4.1.0`).
- **Cartografía**: `leaflet` (`^1.9.4`), `react-leaflet` (`^5.0.0`), `leaflet.heat` (`^0.2.0`), `@types/leaflet`, `@types/leaflet.heat`.
- **Backend, Auth SSR y Subidas Resumibles**: `@supabase/supabase-js` (`^2.105.3`), `@supabase/ssr` (`^0.12.7`), `tus-js-client` (`^4.3.1`).
- **Desarrollo**: `typescript` (`^5`), `tailwindcss` (`^4`), `@tailwindcss/postcss` (`^4`), `eslint` (`^9`), `eslint-config-next` (`16.2.4`).

---

## 10. Flujo de ejecución: Público vs. Administrativo

```text
FLUJO PÚBLICO (/mapa)                           FLUJO ADMINISTRATIVO (/admin/*)
─────────────────────                           ───────────────────────────────
Navegador solicita /mapa                        Navegador solicita /admin/manuales
          │                                               │
          ▼                                               ▼
[app/mapa/page.tsx]                             [proxy.ts] refresca cookie Auth SSR
          │                                               │
          ▼                                               ▼
[MapClient.tsx] (ssr: false)                    [Server Component / Server Action]
          │                                               │
          ▼                                               ▼
[MapView.tsx] ──► [src/lib/supabase.ts]         [requireAdmin()] ──► RPC es_administrador_actual()
                          │                                               │
                          └───────────────────────┬───────────────────────┘
                                                  ▼
                                  [Supabase PostgreSQL (RLS) + Storage]
```

---

## 11. Guía rápida: ¿Dónde modificar cada funcionalidad?

- **Cambiar capas base, carga de datos o estado general del mapa**: [`src/components/MapView.tsx`](../../src/components/MapView.tsx).
- **Cambiar etiquetas de afectación o reglas del formulario público**: [`src/components/ReportForm.tsx`](../../src/components/ReportForm.tsx) y [`src/components/FilterPanel.tsx`](../../src/components/FilterPanel.tsx).
- **Ajustar los chips de filtro rápido sobre el mapa**: [`src/components/QuickFilters.tsx`](../../src/components/QuickFilters.tsx).
- **Modificar el formulario de carga/edición manual o sus 4 modos de ubicación**: [`src/components/ManualForm.tsx`](../../src/components/ManualForm.tsx) y [`app/admin/carga-manual/actions.ts`](../../app/admin/carga-manual/actions.ts).
- **Modificar pestañas o acciones del panel administrativo**: [`app/admin/AdminNav.tsx`](../../app/admin/AdminNav.tsx) y las subcarpetas de [`app/admin/`](../../app/admin/).
- **Revisar o actualizar políticas SQL y RPCs**: [`supabase/migrations/`](../../supabase/migrations/) y [`supabase/manual/`](../../supabase/manual/).
