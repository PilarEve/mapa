# Capítulo 01: Descripción General del Proyecto

Este documento constituye la introducción general y marco conceptual del proyecto de trabajo final de grado para la carrera de Ingeniería Mecatrónica (FIUNA). Presenta una visión integral del sistema, contextualizando la problemática de las inundaciones urbanas, los objetivos planteados, las fuentes multicanal de información, la arquitectura de datos y moderación, y una comparativa técnica transparente entre lo propuesto académicamente y lo efectivamente implementado en el código fuente actual.

---

## 1. Descripción general del proyecto

El proyecto consiste en un **sistema integrado de monitoreo, moderación y visualización de inundaciones urbanas en el Área Metropolitana de Asunción (AMA)**.

Su propósito fundamental es abordar la falta de información hidrometeorológica centralizada, verificada y accesible durante y después de eventos de precipitaciones intensas. Para ello, combina herramientas de **ciencia ciudadana multicanal** (reportes web, canal de mensajería por WhatsApp y carga técnica verificada), **hemeroteca georreferenciada de prensa** (registros históricos y dataset automatizado), un **panel administrativo seguro de moderación** y visualización cartográfica digital interactiva, contemplando además la futura integración de una **red de sensores basados en Internet de las Cosas (IoT)** en la cuenca del arroyo Mburicaó.

---

## 2. Contexto y problemática

### El problema de las inundaciones urbanas en Asunción

En el Área Metropolitana de Asunción (AMA), las precipitaciones intensas generan de forma recurrente episodios severos de inundación y formación de raudales repentinos. Estos eventos afectan gravemente la movilidad urbana, causan daños materiales significativos en infraestructuras y vehículos, e imponen situaciones de elevado riesgo para la seguridad física de peatones y conductores.

### Factores condicionantes identificados

Según la información documentada en la propuesta de anteproyecto de grado:

1. **Deficiencia de infraestructura de drenaje**: Aproximadamente solo el **20% de la ciudad de Asunción dispone de cobertura de desagüe pluvial**, y gran parte de la infraestructura existente data de la década de 1970, lo que evidencia una capacidad sumamente limitada frente a lluvias de gran volumen.
2. **Distribución de puntos críticos**: Se han identificado más de **80 puntos críticos de acumulación de agua** repartidos en el AMA:
   - **Lambaré**: 31 puntos críticos.
   - **Mariano Roque Alonso**: 20 puntos críticos.
   - **Luque**: 15 puntos críticos.
   - **Asunción**: 11 puntos críticos.
   - **Fernando de la Mora**: 11 puntos críticos.
3. **Dispersión y falta de datos validados**: La información sobre anegamientos, calles clausuradas y comportamiento de cauces durante lluvias intensas suele circular de manera dispersa en redes sociales, mensajería y prensa, sin georreferenciación unificada ni curaduría técnica accesible para la ciudadanía e investigadores.

---

## 3. Objetivo del sistema

Es necesario diferenciar el alcance académico global del proyecto de tesis del alcance tecnológico ya operativo en la plataforma de software:

```text
                          ┌─────────────────────────────────────────────────────────┐
                          │                 OBJETIVO GENERAL                        │
                          │   Monitoreo y visualización de inundaciones urbanas    │
                          └────────────────────────────┬────────────────────────────┘
                                                       │
                   ┌───────────────────────────────────┴───────────────────────────────────┐
                   ▼                                                                       ▼
┌───────────────────────────────────────┐                               ┌───────────────────────────────────────┐
│          Objetivo Académico           │                               │         Objetivo Tecnológico          │
│        (Tesis Mecatrónica)            │                               │        (Plataforma de Software)       │
├───────────────────────────────────────┤                               ├───────────────────────────────────────┤
│ • Diseñar e implementar una estación  │                               │ • Proveer un visor web interactivo    │
│   de monitoreo IoT (nivel y lluvia).  │                               │   construido con Next.js 16 + React.  │
│ • Evaluar la estación en la cuenca    │                               │ • Capturar reportes ciudadanos web,   │
│   piloto del arroyo Mburicaó.         │                               │   vía WhatsApp y por carga manual.    │
│ • Analizar la correlación entre       │                               │ • Moderar evidencias con Supabase     │
│   mediciones físicas y reportes.      │                               │   Auth SSR, RLS y funciones RPC.      │
│ • Redactar y defender el Libro TFG.   │                               │ • Renderizar mapas con Leaflet,       │
│                                       │                               │   noticias históricas y capas de calor│
└───────────────────────────────────────┘                               └───────────────────────────────────────┘
```

---

## 4. Fuentes de información del sistema

El proyecto integra múltiples canales complementarios de captura y consulta. A continuación se detalla el estado real de cada fuente según el código fuente actual del repositorio:

| Fuente de Información | Descripción | Estado de Implementación | Justificación en el Código |
| :--- | :--- | :--- | :--- |
| **Reportes Ciudadanos Web** | Registro participativo público con ubicación GPS/mapa, 11 etiquetas de afectación y fotografía obligatoria (hasta 50 MB con TUS). | **Implementado** | [`ReportForm.tsx`](../../src/components/ReportForm.tsx), [`MapView.tsx`](../../src/components/MapView.tsx) y tabla `public.reportes` en Supabase. |
| **Reportes vía WhatsApp** | Incidencias recibidas desde el canal automatizado de mensajería y moderadas por administradores. | **Implementado** | Tabla `public.reportes_whatsapp`, lectura en [`MapView.tsx`](../../src/components/MapView.tsx) y moderación en [`app/admin/whatsapp/`](../../app/admin/whatsapp/page.tsx). |
| **Reportes de Carga Manual** | Eventos verificados cargados o editados por administradores (observación de campo, redes sociales, WhatsApp manual) con 4 métodos de ubicación. | **Implementado** | [`ManualForm.tsx`](../../src/components/ManualForm.tsx), [`InteractiveMap.tsx`](../../src/components/InteractiveMap.tsx), rutas `/admin/carga-manual` y `/admin/manuales`, tabla `public.reportes_manual`. |
| **Imágenes y Resguardo Forense** | Subida de evidencias públicas y resguardo privado con verificación SHA-256 al rechazar reportes ciudadanos. | **Implementado** | Buckets `reportes` (`imagenes/` e `imagenes/manuales/`) y `reportes-privados`, gestionados desde [`ReportForm.tsx`](../../src/components/ReportForm.tsx), [`ManualForm.tsx`](../../src/components/ManualForm.tsx) y [`review-actions.ts`](../../app/admin/review-actions.ts). |
| **Noticias Históricas y Dataset** | Eventos periodísticos históricos y registros recolectados en el dataset principal georreferenciado. | **Implementado** | Consulta combinada y deduplicada a `public.dataset_principal` y `public.noticias_historicas` en [`MapView.tsx`](../../src/components/MapView.tsx), renderizada con [`NewsMarker.tsx`](../../src/components/NewsMarker.tsx) y moderada en [`/admin/noticias`](../../app/admin/noticias/page.tsx). |
| **Estaciones y Sensores IoT** | Mediciones telemétricas de nivel de agua y precipitación (pluviómetro). | **En desarrollo / Maquetado** | Ruta [`app/estaciones/page.tsx`](../../app/estaciones/page.tsx) con interfaz preparada ("Próxima Integración") para recibir telemetría futura. |
| **Modelos de IA / Predicción** | Algoritmos predictivos de inundación o visión por computadora sobre fotografías. | **Planificado** | Hoja de ruta futura del ecosistema de investigación; actualmente la validación visual la realizan administradores autenticados en `/admin`. |

---

## 5. Funcionamiento conceptual

El flujo integral de información del sistema abarca adquisición multicanal, almacenamiento seguro, curaduría administrativa y visualización geoespacial:

```text
┌───────────────────────┐  ┌───────────────────────┐  ┌───────────────────────┐
│ Reportes Web + TUS    │  │ Reportes WhatsApp /   │  │ Noticias Históricas + │
│ (Ciudadanía anónima)  │  │ Carga Manual Admin    │  │ Dataset Principal     │
└───────────┬───────────┘  └───────────┬───────────┘  └───────────┬───────────┘
            │                          │                          │
            └──────────────────────────┼──────────────────────────┘
                                       ▼
                      ┌─────────────────────────────────┐
                      │       SUPABASE CLOUD            │
                      │ • PostgreSQL + Políticas RLS    │
                      │ • Auth SSR + Esquema `private`  │
                      │ • RPCs atómicas de moderación   │
                      │ • Storage público y privado     │
                      └────────┬───────────────┬────────┘
                               │               │
             Moderación / CRUD │               │ Consulta pública filtrada
                               ▼               ▼
                 ┌───────────────────┐   ┌───────────────────────────────┐
                 │ Panel `/admin`    │   │ Visor Público `/mapa`         │
                 │ • Ciudadanos      │   │ • MapView + 3 Mapas Base      │
                 │ • WhatsApp        │   │ • QuickFilters + FilterPanel  │
                 │ • Noticias        │   │ • Heatmap + Sidebar Actividad │
                 │ • Manuales / Alta │   └───────────────────────────────┘
                 └───────────────────┘
```

1. **Adquisición**: Un ciudadano envía un reporte con fotografía desde `ReportForm` (estado inicial `"pendiente"`), ingresa un reporte por el canal de WhatsApp, o un administrador registra directamente un evento validado desde `/admin/carga-manual` (`ManualForm`).
2. **Almacenamiento**: Las fotografías se alojan en Supabase Storage (usando carga directa o protocolo resumible TUS para archivos mayores a 6 MB, hasta 50 MB) y los metadatos geoespaciales y temporales se guardan en PostgreSQL bajo reglas estrictas de *Row Level Security (RLS)*.
3. **Moderación y Curaduría**: Desde `/admin`, los administradores autenticados verifican, aprueban, restauran, editan o rechazan registros. En los reportes ciudadanos rechazados, la imagen original se resguarda con verificación de integridad SHA-256 en el bucket privado `reportes-privados` antes de retirarse de la vista pública.
4. **Visualización e Interacción**: El visor `/mapa` (`MapView`) unifica reportes validados/pendientes y noticias visibles en una lista cronológica (`ActivityItem`), permitiendo explorar marcadores diferenciados, mapas de calor (*Heatmap*), búsqueda de calles/barrios y filtros rápidos.

---

## 6. Componentes principales del sistema

Al inspeccionar el código fuente del proyecto, se distinguen los siguientes bloques arquitectónicos:

- **Aplicación Web (Frontend y SSR)**: Desarrollada en **Next.js 16 (App Router)** con **React 19**, **TypeScript 5** y **Tailwind CSS 4**.
- **Visor Cartográfico Público (`/mapa`)**: Implementado con **Leaflet** y **React Leaflet** en [`MapView.tsx`](../../src/components/MapView.tsx), acompañado de [`ReportMarker.tsx`](../../src/components/ReportMarker.tsx), [`NewsMarker.tsx`](../../src/components/NewsMarker.tsx), [`HeatmapLayer.tsx`](../../src/components/HeatmapLayer.tsx), [`SearchBar.tsx`](../../src/components/SearchBar.tsx) y [`CustomZoomControl.tsx`](../../src/components/CustomZoomControl.tsx).
- **Sistema de Filtrado y Actividad**: Navegación por vistas en URL (`?vista=todos|reportes|noticias`), chips rápidos ([`QuickFilters.tsx`](../../src/components/QuickFilters.tsx)), panel desplegable mediante Portal ([`FilterPanel.tsx`](../../src/components/FilterPanel.tsx), [`FiltersUIContext.tsx`](../../src/components/FiltersUIContext.tsx)) y panel lateral sincronizado ([`SidebarReports.tsx`](../../src/components/SidebarReports.tsx)).
- **Formularios de Captura Geoespacial**:
  - Público: [`ReportForm.tsx`](../../src/components/ReportForm.tsx) con GPS/clic en mapa, selector de cámara o galería, soporte HEIC/HEIF/AVIF hasta 50 MB, carga TUS y controles anti-automatización (*honeypot* y tiempo mínimo).
  - Administrativo: [`ManualForm.tsx`](../../src/components/ManualForm.tsx) + [`InteractiveMap.tsx`](../../src/components/InteractiveMap.tsx) con 4 métodos de geolocalización (Mapa, enlace largo o corto de Google Maps, Coordenadas y Dirección/intersección vial con Nominatim), fecha real del evento en huso horario de Paraguay (`America/Asuncion`) y modo edición.
- **Panel Administrativo y Seguridad (`/admin`)**: Pasarela de sesión en [`proxy.ts`](../../proxy.ts), cliente SSR en [`src/lib/supabase/server.ts`](../../src/lib/supabase/server.ts), verificación de autorización en [`src/lib/admin/auth.ts`](../../src/lib/admin/auth.ts) (`requireAdmin`) y 5 módulos operativos (`Reportes ciudadanos`, `Reportes de WhatsApp`, `Noticias históricas`, `Reportes manuales` y `Carga manual`).
- **Infraestructura SQL Versionada**: Migraciones y scripts idempotentes en [`supabase/migrations/`](../../supabase/migrations/) y [`supabase/manual/`](../../supabase/manual/) que definen el esquema `private.administradores`, políticas RLS y funciones RPC `SECURITY DEFINER`.

---

## 7. Estado actual del desarrollo

### Implementado y en producción
- Plataforma web *responsive* completa con Next.js 16, React 19 y Tailwind CSS 4, desplegada en Vercel.
- Visor interactivo con 3 capas base (Claro Esri Light Gray, Calles OpenStreetMap y Satélite Esri World Imagery), buscador geográfico y controles personalizados.
- Captura de reportes ciudadanos web con fotografía obligatoria (hasta 50 MB, formatos modernos móviles HEIC/HEIF/AVIF y subida resumible TUS), 11 categorías de afectación y defensas anti-bots.
- Integración en el mapa público de **5 tablas de Supabase**: `reportes`, `reportes_whatsapp`, `reportes_manual` (validados), `dataset_principal` y `noticias_historicas`.
- Filtrado por defecto orientado a calidad de datos (`DEFAULT_STATUSES = ['validado']`, con opción de incluir pendientes), filtros rápidos por etiqueta, filtro temporal, mapa de calor y restablecimiento en un clic.
- Panel administrativo completo (`/admin`) protegido con Supabase Auth SSR, esquema privado de administradores, moderación atómica por RPC, resguardo privado de evidencias rechazadas, carga manual verificada y edición/eliminación de reportes manuales.

### En desarrollo o parcialmente implementado
- **Módulo de Estaciones Hidrometeorológicas (`/estaciones`)**: La vista [`app/estaciones/page.tsx`](../../app/estaciones/page.tsx) presenta la interfaz visual de monitoreo lista para conectarse a las tablas de telemetría cuando los nodos físicos entren en operación.

### Planificado
- **Despliegue de hardware IoT en la cuenca piloto del arroyo Mburicaó**: Construcción y validación en campo de la estación hidrometeorológica (ESP32, sensores de nivel/precipitación, RTC y respaldo MicroSD).
- **Modelos de análisis espacial avanzado e IA**: Ponderación automatizada de riesgo hídrico y clasificación asistida por visión artificial.

---

## 8. Evolución del proyecto

1. **Fase 1: Anteproyecto de Grado (FIUNA)**
   - Identificación de la problemática pluvial y de los más de 80 puntos críticos en el AMA, planteando una arquitectura convergente entre monitoreo ciudadano, contexto histórico y sensores IoT.
2. **Fase 2: Prototipo Inicial y Presentación ERMAC 2026**
   - Puesta en marcha de la primera versión del visor en Next.js + Leaflet + Supabase con reportes ciudadanos básicos y las primeras noticias históricas georreferenciadas.
3. **Fase 3: Consolidación Multicanal, Moderación y Seguridad (Estado Actual)**
   - Incorporación de autenticación SSR y políticas RLS estrictas, creación del panel `/admin` con 5 pestañas de trabajo, integración del canal WhatsApp y del `dataset_principal` de noticias, soporte móvil de alta capacidad con TUS (50 MB / HEIC) y módulo completo de carga y edición manual de reportes verificados.

---

## 9. Resumen para estudio (Ayuda memoria)

- **¿Qué problema resuelve?**: Centraliza, georreferencia y valida información sobre inundaciones urbanas y raudales en el Área Metropolitana de Asunción (AMA).
- **¿Qué fuentes alimentan hoy el mapa público?**: Reportes ciudadanos web (`reportes`), reportes recibidos por bot (`reportes_whatsapp`), reportes cargados por administradores (`reportes_manual`), dataset automatizado de prensa (`dataset_principal`) y archivo hemerográfico (`noticias_historicas`).
- **¿Cómo se garantiza la confiabilidad de los datos mostrados?**: Por defecto el mapa público exhibe reportes con estado **`validado`**, respaldados por un panel administrativo (`/admin`) protegido mediante Supabase Auth, verificación en servidor (`requireAdmin`) y control de permisos en PostgreSQL (`private.es_administrador()`).
- **¿Qué queda preparado para la siguiente etapa del TFG?**: La ruta `/estaciones` para enlazar en tiempo real la telemetría de la estación hidrometeorológica IoT en la cuenca del arroyo Mburicaó.
