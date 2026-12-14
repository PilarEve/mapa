# Sistema Integrado de Monitoreo y Visualización de Inundaciones Urbanas

Plataforma web geoespacial orientada al monitoreo, recopilación, moderación y visualización interactiva de eventos de inundación y afectaciones hidrometeorológicas urbanas en el **Área Metropolitana de Asunción, Paraguay**.

## Integrantes

- **Evelyn Paredes**
- **Venus Ayala**

---

## Características principales

- **Mapa interactivo público (`/mapa`)**: Visualización cartográfica con **Leaflet / React Leaflet**, conmutador de tres mapas base (Claro, Calles y Satélite), capa de mapa de calor (*Heatmap*), buscador de calles/barrios con Nominatim y panel lateral sincronizado de actividad reciente.
- **Reportes ciudadanos web**: Formulario participativo con captura fotográfica obligatoria (cámara o galería, hasta 50 MB, soporte JPG/PNG/WEBP/HEIC/HEIF/AVIF y subida resumible TUS para archivos grandes), 11 etiquetas de afectación, geolocalización GPS o selección en mapa y protecciones anti-bots.
- **Integración multicanal de reportes**: Unificación en el mapa de reportes provenientes del formulario web (`reportes`), del bot de mensajería (`reportes_whatsapp`) y de la carga administrativa verificada (`reportes_manual`).
- **Hemeroteca georreferenciada de noticias**: Visualización y consulta de eventos históricos de prensa escrita y recolección automatizada (`noticias_historicas` y `dataset_principal`).
- **Filtrado dinámico**: Filtros por categoría en URL (`?vista=todos|reportes|noticias`), filtros rápidos de afectaciones (`QuickFilters`), estado de validación, rango temporal y botón de restablecimiento.
- **Panel administrativo seguro (`/admin`)**: Autenticación con **Supabase Auth (`@supabase/ssr`)**, validación de rol en servidor (`requireAdmin`) y base de datos (`private.administradores` + RLS), moderación de reportes ciudadanos (con resguardo privado SHA-256 de evidencias rechazadas), moderación de WhatsApp y noticias, módulo de **Carga manual** con 4 métodos de ubicación (Mapa, enlace de Google Maps con resolución de links cortos, Coordenadas y Dirección/cruce de calles) y gestión completa de **Reportes manuales** (aprobar, pasar a pendiente, rechazar, editar y eliminar).
- **Módulo de estaciones (`/estaciones`)**: Interfaz preparada para la futura integración de telemetría hidrometeorológica IoT.

---

## Tecnologías principales

| Categoría | Tecnologías |
| :--- | :--- |
| **Framework y UI** | Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4, Lucide React |
| **Cartografía** | Leaflet 1.9, React Leaflet 5, `leaflet.heat`, OpenStreetMap / Nominatim, Esri ArcGIS Tiles |
| **Backend y Datos** | Supabase (PostgreSQL, Row Level Security, RPC `SECURITY DEFINER`, Auth SSR, Storage + TUS `tus-js-client`) |
| **Despliegue** | Git / GitHub, Vercel |

---

## Requisitos y ejecución local

1. **Instalar dependencias**:
   ```bash
   npm install
   ```

2. **Configurar variables de entorno**:
   Crear un archivo `.env.local` en la raíz del proyecto con las credenciales públicas de Supabase:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-clave-anon-publica
   ```

3. **Iniciar el servidor de desarrollo**:
   ```bash
   npm run dev
   ```
   Abrir [http://localhost:3000](http://localhost:3000) en el navegador.

4. **Comandos adicionales**:
   ```bash
   npm run build   # Compilación de producción y verificación de tipos
   npm run start   # Ejecución del servidor compilado
   npm run lint    # Análisis estático con ESLint
   ```

---

## Estructura principal del repositorio

```text
my-app/
├── app/                  # Rutas del App Router (inicio, /mapa, /estaciones, /admin/*)
├── src/
│   ├── components/       # Componentes de mapa, formularios, filtros y navegación
│   ├── lib/              # Clientes Supabase (browser/SSR), autorización admin y utilidades
│   ├── types/            # Interfaces TypeScript (Report, NoticiaHistorica)
│   └── data/             # Datos de respaldo (mockReports)
├── supabase/
│   ├── migrations/       # Migraciones SQL de seguridad y Storage
│   └── manual/           # Scripts SQL de administración, RPCs y políticas RLS
├── public/               # Recursos estáticos
└── docs/                 # Documentación técnica y académica paso a paso
```

---

## Documentación completa

Toda la documentación técnica y guía académica del proyecto se encuentra organizada por capítulos en **[`docs/00-indice.md`](docs/00-indice.md)**.
