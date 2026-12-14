# Capítulo 10 · Noticias Históricas y Dataset Periodístico

## 1. Propósito del módulo de noticias

El módulo hemerográfico dota a la plataforma de **memoria histórica y documental georreferenciada** sobre inundaciones, raudales, desbordes de arroyos y daños de infraestructura en el Área Metropolitana de Asunción. Permite contrastar espacialmente las zonas históricamente vulnerables con los reportes actuales recibidos desde la web, WhatsApp o carga manual.

---

## 2. Arquitectura dual de fuentes (`dataset_principal` + `noticias_historicas`)

Actualmente la plataforma integra y unifica **dos tablas de PostgreSQL** en Supabase para poblar la capa de noticias del mapa público:

| Tabla en Supabase | Rol dentro del sistema | Moderación en `/admin/noticias` |
| :--- | :--- | :---: |
| **`public.dataset_principal`** | Tabla estructurada principal de artículos periodísticos georreferenciados (incluye campos adicionales como `evento_id`, `ciudad`, `barrio_zona` y control de ocultamiento lógico `rechazada_en`). | **Sí** (aprobar/restaurar visibilidad u ocultar mediante RPCs) |
| **`public.noticias_historicas`** | Catálogo hemerográfico curado de eventos históricos de inundación en el AMA (con soporte de imágenes en el bucket `noticias_historicas`). | Lectura histórica permanente |

---

## 3. Estructura de la interfaz `NoticiaHistorica`

En [`src/types/report.ts`](../../src/types/report.ts), los registros provenientes de ambas tablas se representan bajo la interfaz unificada `NoticiaHistorica`:

```typescript
export interface NoticiaHistorica {
  id: string | number;
  latitud: number;
  longitud: number;
  titulo: string;
  descripcion?: string;
  fuente: string;
  fecha_publicacion: string;
  ubicacion_texto: string;
  tipo_evento: string;
  gravedad: string;
  imagen_url?: string;
  url?: string;
  creado_en?: string;
  evento_id?: number;
  ciudad?: string;
  barrio_zona?: string | null;
}
```

### Diferencia entre campos temporales y espaciales
- **`fecha_publicacion` vs. `creado_en`**: `fecha_publicacion` representa la fecha real en que ocurrió o se publicó el suceso periodístico (usada para ordenar y filtrar por fecha mediante `getNewsDate()` en [`src/lib/activity.ts`](../../src/lib/activity.ts)), mientras que `creado_en` indica cuándo se insertó el registro en PostgreSQL.
- **`ubicacion_texto` / `barrio_zona` vs. `latitud` / `longitud`**: El texto conserva la referencia barrial o vial comprensible para las personas, mientras que las coordenadas decimales (`float8`) posicionan el marcador en Leaflet.

---

## 4. Consulta, normalización y deduplicación en `MapView.tsx`

En [`src/components/MapView.tsx`](../../src/components/MapView.tsx), la carga de noticias ejecuta ambas consultas en paralelo y aplica una etapa defensiva de normalización:

1. **Conversión tolerante de coordenadas**: Extrae coordenadas desde `latitud`/`longitud` (o `lat`/`lng`), convirtiendo cadenas con coma decimal si existieran y verificando rangos geográficos válidos (`[-90, 90]` y `[-180, 180]`, descartando `(0, 0)` o `NaN`).
2. **Exclusión de noticias rechazadas**: Las políticas RLS y el filtrado excluyen artículos marcados como rechazados en `dataset_principal` (`rechazada_en IS NOT NULL`), de modo que lo ocultado en `/admin/noticias` desaparece de inmediato del mapa público.
3. **Deduplicación por identificador**: Se combinan primero los registros de `dataset_principal` y luego los de `noticias_historicas` usando un `Set` de IDs para evitar duplicados visuales.

---

## 5. Representación en el mapa (`NewsMarker.tsx`) y en Actividad Reciente

- **Marcador cartográfico ([`src/components/NewsMarker.tsx`](../../src/components/NewsMarker.tsx))**: Dibuja un pin vectorial SVG de color ámbar (`#d97706`, 24×24 px). Al abrir su `Popup`, presenta de forma limpia los campos disponibles (omitiendo campos vacíos): insignia *"Noticia histórica"*, titular, fotografía opcional, resumen, fecha formateada (`dd/MM/yyyy`), tipo de evento, gravedad, medio/fuente, ubicación textual y el botón externo *"Ver noticia completa"* (`target="_blank"`).
- **Integración con el panel lateral ([`src/components/SidebarReports.tsx`](../../src/components/SidebarReports.tsx))**: A través de `buildActivityItems()` ([`src/lib/activity.ts`](../../src/lib/activity.ts)), las noticias visibles también aparecen intercaladas cronológicamente en el panel lateral de **Actividad reciente**, permitiendo hacer clic en una noticia de la lista para volar (`flyTo`) directamente al punto del mapa y abrir su ficha.
- **Moderación administrativa ([`app/admin/noticias/`](../../app/admin/noticias/page.tsx))**: Los administradores pueden revisar la lista completa vía RPC `noticias_admin_listado()`, filtrar entre *Todas*, *Visibles* y *Rechazadas*, y ejecutar `rechazar_noticia` o `restaurar_noticia` sin borrar filas históricas de la base de datos.
