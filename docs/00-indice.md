# Índice General de Documentación - Proyecto de Tesis

Este documento sirve como página principal e índice general para la navegación completa de la documentación del proyecto de tesis. Está diseñado tanto para permitir a un desarrollador o evaluador reproducir la plataforma desde cero, como para servir de guía de estudio técnico y defensa académica del sistema.

---

# PARTE I · CONSTRUCCIÓN DE LA PLATAFORMA WEB

### [01 · Introducción y descripción del proyecto](01-introduccion/01-descripcion-general.md)
Descripción del problema social e hidrometeorológico que aborda la plataforma, sus objetivos generales y específicos, fuentes multicanal de datos, alcance funcional implementado y arquitectura general.

### [02 · Preparación del entorno](02-preparacion-entorno/01-preparacion-entorno.md)
Instalación y preparación de herramientas necesarias (Node.js, npm, Git, editor de código Antigravity/VS Code y terminal PowerShell).

### [03 · Creación del proyecto Next.js](03-creacion-nextjs/01-crear-proyecto-nextjs.md)
Creación de la aplicación desde cero con Next.js 16 (App Router), TypeScript, Tailwind CSS y primeros comandos de ejecución.

### [04 · Estructura del proyecto](04-estructura-proyecto/01-estructura-y-arquitectura.md)
Organización completa de carpetas (`app/`, `app/admin/`, `src/`, `supabase/`), convenciones del App Router, Server/Client Components, Server Actions, `proxy.ts` y arquitectura de la aplicación.

### [05 · Git y GitHub](05-git-github/01-git-github-desde-cero.md)
Control de versiones, flujo de trabajo con ramas (`main`, `dev`, `dev-Evelyn`, `dev-Venus`), convenciones de commits, vinculación con el repositorio remoto en GitHub y sincronización.

### [06 · Supabase](06-supabase/01-supabase-y-conexion.md)
Configuración del backend como servicio (BaaS) en Supabase Cloud, variables de entorno, cliente público de navegador (`@supabase/supabase-js`), cliente SSR autenticado con cookies (`@supabase/ssr`), RPCs y carga resumible TUS.

### [07 · Base de datos](07-base-datos/01-estructura-base-datos.md)
Esquema relacional completo (`reportes`, `reportes_whatsapp`, `reportes_manual`, `dataset_principal`, `noticias_historicas`), esquema `private.administradores`, políticas RLS, buckets de Storage (`reportes`, `reportes-privados`, `noticias_historicas`) y scripts SQL en `supabase/`.

### [08 · Mapa interactivo y Leaflet](08-mapa-leaflet/01-mapa-interactivo-leaflet.md)
Integración del mapa interactivo con Leaflet y React Leaflet, carga sin SSR (`MapClient`), 3 capas base cartográficas, consolidación de 5 fuentes de datos, marcadores personalizados, popups, Heatmap y selector `InteractiveMap`.

### [09 · Reportes ciudadanos](09-reportes-ciudadanos/01-reportes-ciudadanos-y-carga-imagenes.md)
Formulario público participativo (`ReportForm`), geolocalización GPS y en mapa, 11 etiquetas de afectación, fotografía obligatoria hasta 50 MB (incluyendo HEIC/HEIF/AVIF), subida resumible TUS, selector cámara/galería y controles anti-bots.

### [10 · Noticias históricas](10-noticias-historicas/01-noticias-historicas.md)
Estructura de datos hemerográficos, integración dual de `noticias_historicas` y `dataset_principal`, normalización de coordenadas, marcadores violetas, popups periodísticos y moderación administrativa.

### [11 · Filtros, sidebar e interacción](11-filtros-interfaz/01-filtros-sidebar-interaccion.md)
Navegación por vistas en URL (`?vista=todos|reportes|noticias`), portal de filtros en cabecera (`FiltersUIContext`), chips rápidos (`QuickFilters`), restablecimiento de filtros y panel lateral sincronizado de actividad reciente (`SidebarReports`).

### [12 · Despliegue con Vercel](12-vercel/01-despliegue-vercel.md)
Publicación de la aplicación en la nube, configuración de variables de entorno públicas y administrativas en producción, e integración continua entre GitHub, Vercel y Supabase.

### [13 · Panel administrativo, moderación y carga manual](13-panel-administrativo/01-panel-administrativo-y-moderacion.md)
Arquitectura de seguridad multicapa (`proxy.ts`, `requireAdmin`, `private.es_administrador()`), login administrativo, moderación de reportes ciudadanos (con bóveda privada SHA-256), moderación de WhatsApp y noticias, formulario de **Carga manual** con 4 métodos de ubicación y gestión CRUD de **Reportes manuales**.

---

# Ruta de aprendizaje recomendada

Para reconstruir y comprender la plataforma desde cero se recomienda seguir el siguiente flujo secuencial:

```text
Fundamentos (01-02)
        ↓
Next.js y Arquitectura (03-04)
        ↓
Git / GitHub (05)
        ↓
Supabase y Clientes Browser/SSR (06)
        ↓
Base de Datos, RLS y Storage (07)
        ↓
Mapa Interactivo Leaflet (08)
        ↓
Reportes Ciudadanos + TUS (09)
        ↓
Noticias Históricas y Dataset (10)
        ↓
Filtros, QuickFilters y Sidebar (11)
        ↓
Despliegue en Vercel (12)
        ↓
Panel Administrativo y Carga Manual (13)
```

**¿Por qué este orden?**
1. **Fundamentos y Entorno (01–05):** Dejan lista la estación de trabajo, inicializan Next.js 16 con su arquitectura híbrida (Server/Client Components y Server Actions) y aseguran el control de versiones en Git/GitHub.
2. **Backend, Seguridad y Datos (06–07):** Establecen la infraestructura en Supabase (PostgreSQL, RLS, Auth SSR, funciones RPC y buckets públicos/privados de Storage) antes de consumir datos en la interfaz.
3. **Módulos Públicos de Visualización y Participación (08–11):** Integran el visor cartográfico con Leaflet y construyen los flujos de reportes ciudadanos, hemeroteca de noticias y filtrado sincronizado.
4. **Despliegue y Administración (12–13):** Publican la plataforma en producción con Vercel y detallan la operación interna del panel administrativo (`/admin`), la moderación multicanal y la carga manual verificada.

---

# Ayuda memoria general

| Tecnología | ¿Para qué la usamos? |
| :--- | :--- |
| **HTML / CSS / Tailwind CSS 4** | Estructura semántica y diseño responsivo moderno mediante utilidades. |
| **TypeScript 5** | Lógica de aplicación con tipado estático seguro en cliente y servidor. |
| **React 19** | Biblioteca de componentes interactivos, Hooks, Context y Portals. |
| **Next.js 16** | Framework principal (App Router, Server Components, Server Actions y `proxy.ts`). |
| **Leaflet / React Leaflet** | Renderizado de mapas interactivos 2D, marcadores vectoriales y popups. |
| **`leaflet.heat`** | Generación dinámica de mapas de calor de densidad de reportes. |
| **Supabase (`supabase-js` + `@supabase/ssr`)** | Backend integral: API de datos, autenticación por cookies HTTP, RPCs y Storage. |
| **`tus-js-client`** | Subida resumible por fragmentos (*chunks*) para fotografías pesadas (hasta 50 MB). |
| **PostgreSQL + RLS** | Base de datos relacional con políticas de seguridad por fila y esquema privado de permisos. |
| **Nominatim (OpenStreetMap)** | Geocodificación abierta de calles, barrios e intersecciones viales. |
| **Git / GitHub** | Control de versiones local y repositorio colaborativo remoto. |
| **Vercel** | Compilación en la nube, CDN global y despliegue continuo (*CI/CD*). |

---

# FLUJO GENERAL DE LA PLATAFORMA

```text
CIUDADANOS / VISITANTES                        ADMINISTRADORES (/admin)
          │                                               │
          ▼                                               ▼
NEXT.JS 16 APP ROUTER (/mapa, /estaciones)     PROXY + SUPABASE AUTH SSR + requireAdmin()
          │                                               │
          ▼                                               ▼
COMPONENTES CLIENTE (MapView, ReportForm)      SERVER ACTIONS + FORMULARIO MANUAL
          │                                               │
          └──────────────────────┬────────────────────────┘
                                 ▼
                             SUPABASE
  ├── PostgreSQL: reportes, reportes_whatsapp, reportes_manual,
  │               dataset_principal, noticias_historicas, private.administradores
  ├── Funciones RPC (SECURITY DEFINER): moderación atómica y verificación de rol
  └── Storage: bucket público 'reportes' (web y manuales),
               bucket privado 'reportes-privados' (resguardo SHA-256),
               bucket 'noticias_historicas'
                                 │
                                 ▼
       MAPA PÚBLICO (Leaflet: Marcadores, Popups, Heatmap, QuickFilters y Sidebar)
```

---

# ¿DÓNDE BUSCAR?

| Quiero recordar... | Capítulo |
| :--- | :---: |
| Qué problema resuelve la tesis y qué módulos están activos | [01](01-introduccion/01-descripcion-general.md) |
| Cómo instalar todo y configurar el entorno en Windows | [02](02-preparacion-entorno/01-preparacion-entorno.md) |
| Cómo crear el proyecto Next.js y sus comandos principales | [03](03-creacion-nextjs/01-crear-proyecto-nextjs.md) |
| Cómo está organizado el repositorio (`app/`, `src/`, `supabase/`) | [04](04-estructura-proyecto/01-estructura-y-arquitectura.md) |
| Cómo usar Git, GitHub y las ramas del equipo | [05](05-git-github/01-git-github-desde-cero.md) |
| Cómo funcionan los clientes Supabase (navegador y SSR) | [06](06-supabase/01-supabase-y-conexion.md) |
| Qué tablas, políticas RLS, RPCs y buckets existen en Supabase | [07](07-base-datos/01-estructura-base-datos.md) |
| Cómo funciona el mapa interactivo, las capas base y `InteractiveMap` | [08](08-mapa-leaflet/01-mapa-interactivo-leaflet.md) |
| Cómo funciona el formulario ciudadano, HEIC y la subida TUS | [09](09-reportes-ciudadanos/01-reportes-ciudadanos-y-carga-imagenes.md) |
| Cómo se integran `noticias_historicas` y `dataset_principal` | [10](10-noticias-historicas/01-noticias-historicas.md) |
| Cómo funcionan `?vista=`, `QuickFilters`, el portal de filtros y el sidebar | [11](11-filtros-interfaz/01-filtros-sidebar-interaccion.md) |
| Cómo publicar la plataforma y configurar variables en Vercel | [12](12-vercel/01-despliegue-vercel.md) |
| Cómo funcionan `/admin`, la moderación, `Carga manual` y `Reportes manuales` | [13](13-panel-administrativo/01-panel-administrativo-y-moderacion.md) |

---

# PARTE II · ADQUISICIÓN Y PROCESAMIENTO DE DATOS

> **Estado:** `En desarrollo / Integrado parcialmente mediante dataset_principal y bot de WhatsApp`

Hoja de ruta para la documentación de los pipelines externos de extracción y preparación automatizada de información:

* **14 · Web scraping desde cero:** Fundamentos y arquitectura de scraping para fuentes meteorológicas y medios digitales.
* **15 · Recolección automática de noticias:** Scripts programados para la extracción continua de artículos hacia `dataset_principal`.
* **16 · Limpieza y preparación de datos:** Normalización de texto, eliminación de duplicados y estructuración de datos no estructurados.
* **17 · Georreferenciación de noticias:** Extracción de entidades de lugar (NER/Geocoding) para asignar coordenadas a eventos periodísticos.
* **18 · Clasificación e ingesta por mensajería:** Categorización de eventos e integración automatizada del canal de reportes vía WhatsApp (`reportes_whatsapp`).

---

# PARTE III · ANÁLISIS E INTELIGENCIA ARTIFICIAL

> **Estado:** `Planificado`

Hoja de ruta para el desarrollo de algoritmos inteligentes y análisis avanzado:

* **19 · Análisis espacial y temporal:** Detección de patrones de recurrencia y mapas de calor históricos.
* **20 · Indicadores y niveles de riesgo:** Algoritmos de ponderación para calcular el riesgo por sector o cuenca.
* **21 · IA para análisis de imágenes:** Modelos de visión por computadora para detectar acumulación de agua o inundaciones en fotos.
* **22 · Validación asistida de imágenes ciudadanas:** Filtros automáticos complementarios a la moderación administrativa.
* **23 · Modelos de riesgo/predicción:** Modelado predictivo basado en datos históricos, lluvias y reportes en tiempo real.

---

# PARTE IV · ESTACIONES IoT

> **Estado:** `En desarrollo / Integración futura con la ruta /estaciones`

Hoja de ruta para la red física de sensores meteorológicos e hidrométricos:

* **24 · Arquitectura de la estación hidrometeorológica:** Diseño de hardware, fuente de alimentación y gabinete intemperie.
* **25 · ESP32 y ESP-IDF:** Programación del microcontrolador principal y gestión de tareas en tiempo real.
* **26 · RTC DS3231:** Módulo de reloj en tiempo real para estampas de tiempo de alta precisión en almacenamiento offline.
* **27 · MicroSD:** Registro local de datos (*datalogging*) como respaldo ante fallos de conectividad.
* **28 · RS485 y sensores:** Protocolos industriales para la lectura de sensores de nivel de agua y pluviómetros.
* **29 · Comunicación con la plataforma:** Envío de telemetría a la API/Supabase mediante WiFi/GSM/LoRa.

---

# PARTE V · INTEGRACIÓN Y VALIDACIÓN

> **Estado:** `Planificado`

Hoja de ruta para la consolidación del ecosistema completo de la tesis:

* **30 · Integración de sensores, noticias y reportes multicanal:** Unificación de los ejes de captura en un único mapa de situación.
* **31 · Arquitectura final del sistema:** Diagrama integral end-to-end de hardware, backend, IA, moderación y frontend.
* **32 · Pruebas y validación:** Protocolos de pruebas de rendimiento, seguridad, usabilidad en campo y tolerancia a fallos.
* **33 · Resultados:** Conclusiones, evaluación de impacto de la plataforma y trabajo futuro.
