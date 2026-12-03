# Capítulo 07 · Base de Datos, Seguridad RLS y Almacenamiento

## 1. Introducción y alcance

Este capítulo documenta la arquitectura de datos **real y activa** en PostgreSQL y Supabase Storage que sostiene la plataforma de monitoreo de inundaciones urbanas en el Área Metropolitana de Asunción. Abarca las **cinco tablas operativas del esquema `public`**, el esquema protegido **`private`** para control de administradores, las funciones RPC transaccionales, los tres *buckets* de almacenamiento y los scripts SQL versionados en [`supabase/`](../../supabase/).

---

## 2. Inventario general de tablas en PostgreSQL

La plataforma separa claramente los datos públicos/moderables (esquema `public`) de la nómina de privilegios administrativos (esquema `private`, inaccesible desde la API pública de PostgREST):

| Esquema y Tabla | Propósito en el sistema | Consumido en `/mapa` | Gestionado en `/admin` |
| :--- | :--- | :---: | :---: |
| **`public.reportes`** | Reportes ciudadanos enviados desde el formulario web público. | Sí (`estado != 'rechazado'`) | `/admin` (aprobar, rechazar con resguardo SHA-256, restaurar) |
| **`public.reportes_whatsapp`** | Reportes ingresados a través del canal automatizado de WhatsApp. | Sí (`estado != 'rechazado'`) | `/admin/whatsapp` (aprobar, rechazar, restaurar) |
| **`public.reportes_manual`** | Reportes verificados cargados o editados manualmente por administradores. | Sí (`estado = 'validado'`) | `/admin/carga-manual` y `/admin/manuales` (CRUD completo) |
| **`public.dataset_principal`** | Artículos periodísticos georreferenciados recolectados de forma estructurada. | Sí (visibles, sin `rechazada_en`) | `/admin/noticias` (rechazar / ocultar y restaurar) |
| **`public.noticias_historicas`** | Archivo hemerográfico base de inundaciones históricas en el AMA. | Sí (combinado con `dataset_principal`) | Lectura de referencia histórica |
| **`private.administradores`** | Nómina cerrada de UUIDs (`auth.users.id`) con permisos de administración. | No (oculto a PostgREST) | Evaluado vía `private.es_administrador()` |

*(Nota: Las tablas de telemetría IoT como `estaciones` o `mediciones` aún no forman parte del esquema activo y se incorporarán durante la integración física del nodo piloto).*

---

## 3. Esquema detallado de las tablas de reportes

### 3.1. Tabla `public.reportes` (Reportes ciudadanos web)

Almacena las incidencias enviadas desde [`ReportForm.tsx`](../../src/components/ReportForm.tsx) y los metadatos de auditoría y resguardo de imágenes gestionados desde [`app/admin/review-actions.ts`](../../app/admin/review-actions.ts).

| Columna | Tipo PostgreSQL | Descripción funcional |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Identificador único del reporte. |
| `descripcion` | `text` | Relato opcional ingresado por el ciudadano. |
| `latitud` / `longitud` | `float8` | Coordenadas geográficas en grados decimales (WGS84). |
| `imagen_url` | `text` | URL pública en el bucket `reportes` (`imagenes/<uuid>.<ext>`), o `null` cuando es retirada tras rechazo. |
| `archivo_tipo` | `text` | Tipo de evidencia (`'imagen'`; `'video'` solo por retrocompatibilidad histórica). |
| `afectaciones` | `_text` (`text[]`) | Arreglo con una o más de las 11 etiquetas de afectación. |
| `estado` | `text` | `'pendiente'` (inicial), `'validado'` o `'rechazado'`. |
| `creado_en` | `timestamptz` | Marca temporal exacta de recepción del reporte. |
| `revisado_por` | `uuid` | Usuario administrador (`auth.users.id`) que ejecutó la última acción de moderación. |
| `revisado_en` | `timestamptz` | Fecha y hora de la revisión administrativa. |
| `imagen_privada_path` | `text` | Ruta interna en el bucket privado `reportes-privados` cuando el reporte fue rechazado. |
| `imagen_sha256` | `text` | Hash criptográfico SHA-256 verificado al copiar/restaurar la evidencia original. |
| `imagen_publica_retirada` | `boolean` | Indica si la copia pública ya fue eliminada efectivamente del bucket abierto. |

---

### 3.2. Tabla `public.reportes_whatsapp` (Canal de mensajería)

Almacena los reportes captados mediante el flujo de WhatsApp, representados en el mapa público con `origen: 'whatsapp'` y moderados en [`app/admin/whatsapp/`](../../app/admin/whatsapp/page.tsx).

| Columna principal | Tipo PostgreSQL | Descripción funcional |
| :--- | :--- | :--- |
| `id` | `uuid` / `text` (PK) | Identificador único del reporte de mensajería. |
| `descripcion` | `text` | Texto descriptivo del mensaje procesado. |
| `latitud` / `longitud` | `float8` | Ubicación geográfica reportada. |
| `imagen_url` | `text` | Evidencia visual asociada al reporte. |
| `archivo_tipo` | `text` | Tipo de medio adjunto (`'imagen'`). |
| `afectaciones` | `_text` (`text[]`) | Etiquetas de impacto asociadas. |
| `estado` | `text` | `'pendiente'`, `'validado'` o `'rechazado'`. |
| `creado_en` | `timestamptz` | Fecha y hora de ingreso del mensaje. |
| `revisado_por` / `revisado_en` | `uuid` / `timestamptz` | Trazabilidad del administrador revisor. |

---

### 3.3. Tabla `public.reportes_manual` (Carga manual administrativa)

Almacena los reportes ingresados o editados por administradores desde [`/admin/carga-manual`](../../app/admin/carga-manual/page.tsx) y administrados en [`/admin/manuales`](../../app/admin/manuales/page.tsx). En el mapa público se muestran únicamente aquellos con `estado = 'validado'` y se ordenan según la fecha real del suceso (`fecha_evento`).

| Columna | Tipo PostgreSQL | Restricción / Valores | Función en la aplicación |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | Primary Key | Identificador único del reporte manual. |
| `descripcion` | `text` | Nullable | Observaciones o detalle técnico del evento. |
| `latitud` | `float8` | Not Null (`-90..90`) | Latitud obtenida por Mapa, Google Maps, Coordenadas o Dirección. |
| `longitud` | `float8` | Not Null (`-180..180`) | Longitud obtenida en el formulario manual. |
| `imagen_url` | `text` | Not Null en alta | URL pública en `reportes/imagenes/manuales/<uuid>.<ext>`. |
| `archivo_tipo` | `text` | `'imagen'` | Tipo de archivo multimedia almacenado. |
| `afectaciones` | `_text` (`text[]`) | Mínimo 1 en alta | Lista de etiquetas de afectación seleccionadas. |
| `estado` | `text` | `'pendiente' \| 'validado' \| 'rechazado'` | Al crearse desde Carga manual ingresa directamente como `'validado'`. |
| `fecha_evento` | `timestamptz` | Not Null | Fecha y hora reales en que ocurrió la inundación (ingresada en hora de Paraguay `UTC-3`). |
| `origen_manual` | `text` | `'whatsapp_manual' \| 'redes_sociales' \| 'observacion_campo' \| 'otro'` | Fuente documental de donde provino el registro manual. |
| `creado_por` | `uuid` | FK `auth.users(id)` | Administrador que dio de alta el reporte. |
| `creado_en` | `timestamptz` | Default `now()` | Marca temporal de registro en base de datos. |
| `revisado_por` | `uuid` | Nullable | Último administrador que modificó el registro o su estado. |
| `revisado_en` | `timestamptz` | Nullable | Marca temporal de última edición o cambio de estado. |
| `idempotencia_token` | `uuid` | Unique | Token generado por formulario para impedir inserciones duplicadas por doble envío. |

---

## 4. Catálogo oficial de 11 afectaciones (`afectaciones: text[]`)

Tanto [`ReportForm.tsx`](../../src/components/ReportForm.tsx), [`ManualForm.tsx`](../../src/components/ManualForm.tsx) como [`FilterPanel.tsx`](../../src/components/FilterPanel.tsx) comparten exactamente las **11 etiquetas oficiales de afectación**:

1. `Calle inundada`
2. `Deslizamiento`
3. `Árbol caído`
4. `Vivienda afectada`
5. `Vehículo afectado`
6. `Persona atrapada`
7. `Fallecimiento reportado`
8. `Interrupción de tránsito`
9. `Servicio público afectado`
10. `Acumulación de basura`
11. `Sin daños visibles`

---

## 5. Tablas hemerográficas y de prensa (`dataset_principal` y `noticias_historicas`)

El sistema combina dos tablas complementarias para los marcadores de prensa ([`NewsMarker.tsx`](../../src/components/NewsMarker.tsx)):

- **`public.dataset_principal`**: Tabla principal alimentada por procesos de recopilación periodística estructurada y conectada al módulo de moderación [`/admin/noticias`](../../app/admin/noticias/page.tsx). Incluye soporte de ocultamiento lógico mediante columna de rechazo (`rechazada_en`) administrada vía RPCs (`noticias_admin_listado`, `rechazar_noticia`, `restaurar_noticia`), además de metadatos como `evento_id`, `ciudad` y `barrio_zona`.
- **`public.noticias_historicas`**: Tabla hemerográfica curada con eventos históricos emblemáticos del AMA (`id`, `fecha_publicacion`, `titulo`, `descripcion`, `fuente`, `url`, `ubicacion_texto`, `latitud`, `longitud`, `tipo_evento`, `gravedad`, `imagen_url`, `creado_en`).

En [`MapView.tsx`](../../src/components/MapView.tsx), ambas fuentes se normalizan (soportando coordenadas en columnas `latitud`/`longitud` o `lat`/`lng`, incluso si provienen como cadenas con coma decimal) y se deduplican por identificador.

---

## 6. Seguridad en Base de Datos: Esquema `private`, RLS y RPCs

La seguridad de datos sigue una arquitectura de **defensa en profundidad** documentada en [`supabase/migrations/`](../../supabase/migrations/) y [`supabase/manual/`](../../supabase/manual/):

### 6.1. Esquema `private` y verificación de administrador
- **`private.administradores`**: Tabla interna fuera del esquema expuesto por PostgREST que almacena los `user_id` autorizados.
- **`private.es_administrador()`**: Función SQL `SECURITY DEFINER` que comprueba si `auth.uid()` pertenece a `private.administradores`.
- **`public.es_administrador_actual()`**: *Wrapper* invocable por RPC desde [`src/lib/admin/auth.ts`](../../src/lib/admin/auth.ts) para validar el acceso al panel `/admin`.

### 6.2. Políticas RLS (*Row Level Security*) y permisos `GRANT`
- **Lectura pública controlada**: El rol `anon` solo puede consultar registros permitidos para visualización pública (por ejemplo, reportes no rechazados o reportes manuales validados, y noticias no rechazadas).
- **Inserción ciudadana acotada**: En `public.reportes`, los usuarios anónimos únicamente pueden hacer `INSERT` con `estado = 'pendiente'`, sin permisos de `UPDATE` ni `DELETE`.
- **Operaciones exclusivas de administradores**: En `public.reportes_manual` (ver [`supabase/manual/reportes_manual_politicas.sql`](../../supabase/manual/reportes_manual_politicas.sql)), solo usuarios autenticados que cumplen `private.es_administrador()` pueden insertar (`estado in ('pendiente', 'validado')`), actualizar o eliminar filas.

### 6.3. Funciones RPC de moderación atómica
Para evitar condiciones de carrera cuando más de un administrador revisa reportes simultáneamente, las transiciones críticas se ejecutan mediante procedimientos almacenados:
- **Reportes ciudadanos**: `aprobar_reporte(p_id)`, `rechazar_reporte(p_id, p_privada_path, p_sha256)`, `marcar_imagen_publica_retirada(p_id)`, `restaurar_reporte(p_id, p_imagen_url)`.
- **Reportes de WhatsApp**: `whatsapp_admin_listado()`, `aprobar_reporte_whatsapp(p_id)`, `rechazar_reporte_whatsapp(p_id)`, `restaurar_reporte_whatsapp(p_id)`.
- **Noticias**: `noticias_admin_listado()`, `rechazar_noticia(p_id)`, `restaurar_noticia(p_id)`.

---

## 7. Arquitectura de Supabase Storage

El proyecto utiliza **tres *buckets*** diferenciados según el nivel de exposición requerido:

| Bucket | Tipo | Rutas internas | Políticas y finalidad |
| :--- | :---: | :--- | :--- |
| **`reportes`** | Público | `imagenes/<uuid>.<ext>`<br>`imagenes/manuales/<uuid>.<ext>` | Aloja evidencias visibles en el mapa público. Permite subida anónima acotada en `imagenes/` y subida/eliminación exclusiva de administradores en `imagenes/manuales/`. |
| **`reportes-privados`** | **Privado** | `rechazados/<id>/<archivo>` | Bóveda de auditoría sin acceso público. Resguarda con verificación SHA-256 los bytes originales (con EXIF intacto) de reportes ciudadanos rechazados; solo accesible por administradores mediante URLs firmadas temporales. |
| **`noticias_historicas`** | Público | Imágenes periodísticas | Repositorio de imágenes ilustrativas asociadas a registros hemerográficos. |

---

## 8. Diagrama integral de datos y almacenamiento

```text
                                    SUPABASE CLOUD
                                          │
              ┌───────────────────────────┴───────────────────────────┐
              ▼                                                       ▼
     POSTGRESQL + RLS                                         SUPABASE STORAGE
  ├── public.reportes ──────────────────────────────► Bucket público: `reportes`
  │     └── (si se rechaza: copia + hash SHA-256) ──► Bucket privado: `reportes-privados`
  ├── public.reportes_whatsapp
  ├── public.reportes_manual ───────────────────────► `reportes/imagenes/manuales/`
  ├── public.dataset_principal
  ├── public.noticias_historicas ───────────────────► Bucket público: `noticias_historicas`
  └── private.administradores + funciones RPC
```

---

## 9. Preguntas clave para defensa académica

- **¿Por qué existen tres tablas de reportes (`reportes`, `reportes_whatsapp`, `reportes_manual`) en lugar de mezclar todo sin control?**
  Porque cada canal tiene reglas de seguridad, metadatos de auditoría y niveles de confianza inicial distintos: el formulario web es anónimo e inicia en `pendiente`; WhatsApp proviene de ingesta externa moderable; y `reportes_manual` registra `fecha_evento`, `origen_manual`, `creado_por` e `idempotencia_token` bajo control exclusivo de administradores, unificándose limpiamente en el frontend mediante la interfaz `Report` (`origen: 'web' | 'whatsapp' | 'manual'`).
- **¿Por qué se resguarda la imagen en un bucket privado al rechazar un reporte ciudadano?**
  Para retirar de inmediato del acceso público cualquier imagen inapropiada, errónea o sensible sin destruir la evidencia original ni perder trazabilidad académica/forense, permitiendo además restaurar el reporte de forma íntegra (verificada por SHA-256) si fue rechazado por error.
