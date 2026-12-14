# Capítulo 13 · Panel Administrativo, Moderación y Carga Manual

## 1. Objetivo del capítulo

Este capítulo documenta de extremo a extremo la arquitectura de seguridad, autenticación, moderación multicanal y carga manual implementada bajo el subárbol **`/admin`**. Su propósito dentro de la plataforma es garantizar que toda la información exhibida por defecto a la ciudadanía en el mapa público haya pasado por un flujo auditable de verificación técnica, sin depender de claves privilegiadas (`service_role`) en el servidor web.

---

## 2. Arquitectura de seguridad en 3 capas (Defensa en profundidad)

El acceso a `/admin` y a todas sus operaciones de escritura está protegido simultáneamente en tres niveles independientes:

```text
1. CAPA DE BORDE / SESIÓN: proxy.ts (matcher: ['/admin', '/admin/:path*'])
   • Refresca cookies de sesión Supabase Auth (@supabase/ssr)
   • Aplica Cache-Control: private, no-store
   • Redirección optimista a /admin/login si no existe usuario autenticado
                                 │
                                 ▼
2. CAPA DE SERVIDOR (DAL): src/lib/admin/auth.ts -> requireAdmin()
   • Protegido con import 'server-only'
   • Valida el token contra el servidor Auth con supabase.auth.getUser()
   • Ejecuta la RPC public.es_administrador_actual()
   • Si el usuario no figura en private.administradores, cierra sesión y redirige
                                 │
                                 ▼
3. CAPA DE BASE DE DATOS Y STORAGE: PostgreSQL RLS + RPCs SECURITY DEFINER
   • Esquema interno private.administradores (fuera de PostgREST)
   • Función private.es_administrador() exigida en políticas RLS y dentro de cada RPC
   • Políticas de Storage específicas para buckets 'reportes' y 'reportes-privados'
```

### Alta de nuevos administradores
Para autorizar un administrador, el usuario se crea en **Supabase Authentication** y su `UUID` se registra en `private.administradores` ejecutando el script idempotente [`supabase/manual/admin_setup.sql`](../../supabase/manual/admin_setup.sql) en el SQL Editor de Supabase.

---

## 3. Navegación y módulos del panel (`/admin`)

La barra [`app/admin/AdminNav.tsx`](../../app/admin/AdminNav.tsx) articula las **5 secciones operativas** del panel administrativo, además de la pantalla de acceso `/admin/login` y el cierre de sesión (`cerrarSesion` en [`app/admin/actions.ts`](../../app/admin/actions.ts)):

| Pestaña en `AdminNav` | Ruta URL | Tabla principal | Operaciones disponibles |
| :--- | :--- | :--- | :--- |
| **Reportes ciudadanos** | `/admin` | `public.reportes` | Filtrar por estado, aprobar, rechazar (con bóveda privada SHA-256) y restaurar. |
| **Reportes de WhatsApp** | `/admin/whatsapp` | `public.reportes_whatsapp` | Filtrar por estado, aprobar, rechazar y restaurar a pendientes. |
| **Noticias históricas** | `/admin/noticias` | `public.dataset_principal` | Filtrar (*Todas / Visibles / Rechazadas*), rechazar (ocultar del mapa) y restaurar. |
| **Reportes manuales** | `/admin/manuales` | `public.reportes_manual` | Filtrar con contadores, aprobar / pasar a pendiente, rechazar, **editar** y **eliminar**. |
| **Carga manual** | `/admin/carga-manual` | `public.reportes_manual` | Crear reportes ya validados (o editar existentes vía `?editar=<uuid>`) con 4 métodos de ubicación. |

---

## 4. Moderación de Reportes Ciudadanos Web (`/admin`)

Implementado en [`app/admin/page.tsx`](../../app/admin/page.tsx), [`app/admin/ReportActions.tsx`](../../app/admin/ReportActions.tsx) y [`app/admin/review-actions.ts`](../../app/admin/review-actions.ts):

1. **Aprobación atómica (`aprobarReporte`)**: Invoca la RPC `aprobar_reporte(p_id)`, cambiando el estado a `'validado'` y registrando `revisado_por` y `revisado_en`. El reporte pasa de inmediato a mostrarse por defecto en `/mapa`.
2. **Rechazo seguro con resguardo forense (`rechazarReporte`)**:
   - Antes de alterar el estado, el servidor descarga los bytes originales de la foto desde el bucket público `reportes` (conservando metadatos EXIF intactos), calcula su **hash SHA-256**, los sube al bucket privado `reportes-privados` (`rechazados/<id>/<archivo>`) y vuelve a descargar/verificar el hash para confirmar integridad bit a bit.
   - Ejecuta la RPC atómica `rechazar_reporte` guardando `imagen_privada_path` e `imagen_sha256`.
   - Retira el archivo del bucket público `reportes` y marca `imagen_publica_retirada = true` (con soporte de reintento si la red fallara en el último paso).
   - En `/admin`, los administradores siguen pudiendo inspeccionar la evidencia retirada mediante URLs firmadas temporales (`createSignedUrl` de corta duración).
3. **Restauración íntegra (`restaurarReporte`)**: Si un reporte rechazado debe rehabilitarse, copia el archivo desde `reportes-privados` de vuelta al bucket público verificando nuevamente su hash SHA-256 y ejecuta la RPC `restaurar_reporte`, devolviéndolo a `'pendiente'`.

---

## 5. Moderación de Reportes de WhatsApp (`/admin/whatsapp`)

Implementado en [`app/admin/whatsapp/page.tsx`](../../app/admin/whatsapp/page.tsx), [`WhatsappReportActions.tsx`](../../app/admin/whatsapp/WhatsappReportActions.tsx) y [`actions.ts`](../../app/admin/whatsapp/actions.ts), respaldado por [`supabase/manual/whatsapp_moderacion.sql`](../../supabase/manual/whatsapp_moderacion.sql):

- Consulta el listado administrativo completo mediante la RPC `whatsapp_admin_listado()` (con respaldo directo a tabla si aún no se hubiera corrido el script).
- Permite filtrar por `Pendientes`, `Validados`, `Rechazados` y `Todos` con contadores en tiempo real.
- Ejecuta las transiciones `aprobarReporteWhatsapp` (`'validado'`), `rechazarReporteWhatsapp` (`'rechazado'`) y `restaurarReporteWhatsapp` (regresa a `'pendiente'` tanto desde `'rechazado'` como desde `'validado'`).

---

## 6. Moderación de Noticias (`/admin/noticias`)

Implementado en [`app/admin/noticias/page.tsx`](../../app/admin/noticias/page.tsx), [`NoticiaActions.tsx`](../../app/admin/noticias/NoticiaActions.tsx) y [`actions.ts`](../../app/admin/noticias/actions.ts), respaldado por [`supabase/manual/noticias_moderacion.sql`](../../supabase/manual/noticias_moderacion.sql):

- Lista los artículos de `public.dataset_principal` vía RPC `noticias_admin_listado()`.
- Permite ocultar del mapa público artículos irrelevantes o mal georreferenciados mediante `rechazar_noticia(p_id)` (marca `rechazada_en`) o rehabilitarlos con `restaurar_noticia(p_id)` sin destruir registros del dataset.

---

## 7. Módulo de Carga Manual y Edición (`/admin/carga-manual`)

Implementado en [`app/admin/carga-manual/page.tsx`](../../app/admin/carga-manual/page.tsx), [`app/admin/carga-manual/actions.ts`](../../app/admin/carga-manual/actions.ts), [`src/components/ManualForm.tsx`](../../src/components/ManualForm.tsx) y [`src/components/InteractiveMap.tsx`](../../src/components/InteractiveMap.tsx).

Permite al equipo administrador registrar incidentes verificados provenientes de cuatro orígenes documentales (`whatsapp_manual`, `redes_sociales`, `observacion_campo` u `otro`).

### 7.1. Cuatro métodos integrados de localización geográfica
El formulario `ManualForm.tsx` ofrece cuatro pestañas sincronizadas que convergen sobre las mismas coordenadas (`lat`, `lng`) y actualizan la vista previa del mapa:

1. **`Mapa`**: Selección directa con un clic sobre [`InteractiveMap.tsx`](../../src/components/InteractiveMap.tsx) (Leaflet + OpenStreetMap centrado en Asunción con animación `flyTo`).
2. **`Google Maps`**: Extracción automática de coordenadas pegando enlaces largos (`@lat,lng`, `?q=lat,lng`, `!3dlat!4dlng`) o enlaces cortos (`maps.app.goo.gl/...`, `goo.gl/maps/...`), resueltos de forma segura en el servidor mediante la *Server Action* `resolveGoogleMapsShortUrl()` validando dominios permitidos contra SSRF.
3. **`Coordenadas`**: Carga numérica directa en campos separados de Latitud y Longitud, o pegando el par combinado (`-25.2855, -57.6150`) en un solo paso.
4. **`Dirección` (Geocodificación + Cruce de calles)**: Búsqueda sobre Nominatim en ciudades del AMA (*Asunción, Lambaré, Fernando de la Mora, Luque, San Lorenzo, Mariano Roque Alonso*, etc.). Soporta tanto una calle simple como la **intersección geométrica exacta entre Calle Principal y Calle Secundaria**, calculando el punto más cercano entre los segmentos poligonales de ambas arterias en OpenStreetMap.

### 7.2. Evidencia fotográfica, huso horario de Paraguay e idempotencia
- **Subida de imagen obligatoria**: Valida formatos `JPG`, `JPEG`, `PNG`, `WEBP`, `HEIC`, `HEIF` y `AVIF` de hasta **50 MB**, subiendo a `reportes/imagenes/manuales/<uuid>.<ext>` (usando `tus-js-client` con el token de sesión del administrador para archivos >= 6 MB).
- **Fecha y hora real del evento (`fecha_evento`)**: El control `datetime-local` se inicializa y convierte explícitamente respetando el huso horario de Paraguay (`America/Asuncion`, `UTC-3`), permitiendo cargar eventos ocurridos horas o días antes conservando su estampa cronológica real en el mapa.
- **Inserción directa como `'validado'` e idempotencia**: `crearReporteManual()` inserta el registro directamente con `estado: 'validado'` y un `idempotencia_token` (`UUID` único) que evita duplicados ante reintentos de red.
- **Modo Edición (`?editar=<uuid>`)**: Al abrir `/admin/carga-manual?editar=<id>`, la página precarga todos los datos del reporte en `ManualForm` (`initialData`). Si durante la edición el administrador reemplaza la fotografía, `actualizarReporteManual()` limpia automáticamente el archivo anterior en Storage.

---

## 8. Gestión de Reportes Manuales (`/admin/manuales`) y visibilidad pública

Implementado en [`app/admin/manuales/page.tsx`](../../app/admin/manuales/page.tsx), [`ManualReportActions.tsx`](../../app/admin/manuales/ManualReportActions.tsx), [`actions.ts`](../../app/admin/manuales/actions.ts) y respaldado por [`supabase/manual/reportes_manual_politicas.sql`](../../supabase/manual/reportes_manual_politicas.sql):

- Muestra tarjetas con fotografía, estado, origen manual (*WhatsApp manual*, *Redes sociales*, *Observación de campo*, *Otro*), etiquetas de afectación, enlace directo a coordenadas en Google Maps, fecha del evento y fecha de registro.
- Ofrece filtros con contadores (`Todos`, `Pendientes`, `Validados`, `Rechazados`) y cuatro acciones sobre cada tarjeta:
  1. **Cambiar estado**: *Aprobar* (`'validado'`), *A pendiente* (`'pendiente'`), *Rechazar* (`'rechazado'`) o *Restaurar*.
  2. **Editar**: Abre `/admin/carga-manual?editar=<id>` con todos los campos precargados.
  3. **Eliminar**: Solicita confirmación explícita, borra la fila de `public.reportes_manual` y elimina su imagen asociada en `reportes/imagenes/manuales/`.
- **Integración automática con `/mapa`**: Todo reporte manual cuyo estado sea `'validado'` se publica automáticamente en el mapa interactivo público ([`MapView.tsx`](../../src/components/MapView.tsx)) y en el panel lateral de actividad reciente, revalidando caché (`revalidatePath('/mapa')`) en cada acción administrativa.

---

## 9. Resumen de archivos del subsistema administrativo

| Archivo | Función |
| :--- | :--- |
| [`proxy.ts`](../../proxy.ts) | Refresco de sesión SSR y redirección optimista en `/admin/*`. |
| [`src/lib/supabase/server.ts`](../../src/lib/supabase/server.ts) | Cliente Supabase SSR con cookies HTTP. |
| [`src/lib/admin/auth.ts`](../../src/lib/admin/auth.ts) | `checkIsAdmin()` y `requireAdmin()` contra `es_administrador_actual`. |
| [`app/admin/login/page.tsx`](../../app/admin/login/page.tsx) y [`app/admin/actions.ts`](../../app/admin/actions.ts) | Inicio y cierre de sesión de administradores. |
| [`app/admin/AdminNav.tsx`](../../app/admin/AdminNav.tsx) | Navegación entre las 5 pestañas administrativas. |
| [`app/admin/page.tsx`](../../app/admin/page.tsx) y [`app/admin/review-actions.ts`](../../app/admin/review-actions.ts) | Moderación ciudadana y bóveda privada SHA-256. |
| [`app/admin/whatsapp/`](../../app/admin/whatsapp/page.tsx) | Moderación de reportes del canal WhatsApp. |
| [`app/admin/noticias/`](../../app/admin/noticias/page.tsx) | Moderación de visibilidad de `dataset_principal`. |
| [`app/admin/carga-manual/`](../../app/admin/carga-manual/page.tsx), [`ManualForm.tsx`](../../src/components/ManualForm.tsx), [`InteractiveMap.tsx`](../../src/components/InteractiveMap.tsx) | Alta y edición manual con 4 métodos de ubicación. |
| [`app/admin/manuales/`](../../app/admin/manuales/page.tsx) | Listado filtrable, cambio de estado, edición y borrado de reportes manuales. |
| [`supabase/migrations/`](../../supabase/migrations/) y [`supabase/manual/`](../../supabase/manual/) | Scripts SQL de seguridad, RLS, Storage y procedimientos RPC. |
