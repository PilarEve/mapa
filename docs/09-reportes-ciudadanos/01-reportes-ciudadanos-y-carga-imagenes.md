# Capítulo 09 · Reportes Ciudadanos y Carga Resumible de Imágenes

## 1. Objetivo de los reportes ciudadanos

Los reportes ciudadanos constituyen el canal público de **ciencia ciudadana** de la plataforma. Permiten que cualquier persona presente en el Área Metropolitana de Asunción notifique en tiempo real una calle anegada, raudal o daño asociado a lluvias intensas directamente desde su teléfono móvil o computadora, sin requerir registro previo.

Para asegurar alta calidad de evidencia y tolerancia a redes móviles durante tormentas, el módulo incorpora **fotografía obligatoria**, soporte para formatos nativos de teléfonos modernos (**HEIC, HEIF, AVIF** además de JPG, PNG y WEBP), **subida resumible por fragmentos TUS hasta 50 MB**, **11 etiquetas de afectación**, **defensas anti-bots** y un ciclo posterior de **moderación administrativa**.

---

## 2. Flujo completo de un reporte ciudadano web

```text
1. Ciudadano pulsa el botón "+" (Reportar) en /mapa -> Abre modal ReportForm.tsx
                                │
                                ▼
2. Captura de datos en el cliente:
   • Fotografía obligatoria (selector "Tomar foto" con cámara trasera o "Elegir de galería")
   • Ubicación obligatoria (GPS navigator.geolocation o clic en mini-mapa Leaflet)
   • Etiquetas de afectación (11 opciones en AVAILABLE_TAGS) + Descripción opcional
                                │
                                ▼
3. Validaciones de seguridad y calidad:
   • Anti-bot: campo honeypot oculto vacío + tiempo mínimo de llenado >= 3 segundos
   • Coordenadas numéricas válidas y archivo de imagen válido (<= 50 MB)
                                │
                                ▼
4. Subida a Supabase Storage (bucket público 'reportes' -> imagenes/<uuid>.<ext>):
   • Archivo < 6 MB  ──► Subida estándar supabase.storage.upload(...)
   • Archivo >= 6 MB ──► Subida resumible TUS (tus-js-client) con progreso % en vivo
                                │
                                ▼
5. Inserción en PostgreSQL:
   • supabase.from('reportes').insert({ ..., estado: 'pendiente', archivo_tipo: 'imagen' })
                                │
                                ▼
6. Ciclo de moderación y publicación:
   • El reporte queda registrado como 'pendiente' para revisión en /admin
   • Un administrador lo aprueba ('validado', visible por defecto en /mapa) o lo rechaza
     (resguardando la evidencia original con SHA-256 en el bucket privado 'reportes-privados')
```

---

## 3. Archivos involucrados

| Archivo | Función principal |
| :--- | :--- |
| [`src/components/ReportForm.tsx`](../../src/components/ReportForm.tsx) | Modal de captura ciudadana, selector cámara/galería, mini-mapa GPS, subida estándar/TUS, controles anti-bot e inserción en `public.reportes`. |
| [`src/components/MapView.tsx`](../../src/components/MapView.tsx) | Botón de apertura del formulario, recepción del nuevo reporte (`onSubmit`) y lectura desde Supabase. |
| [`src/lib/supabase.ts`](../../src/lib/supabase.ts) | Cliente Supabase de navegador. |
| [`app/admin/page.tsx`](../../app/admin/page.tsx) y [`app/admin/review-actions.ts`](../../app/admin/review-actions.ts) | Bandeja administrativa donde se aprueban, rechazan o restauran los reportes enviados desde este formulario. |

---

## 4. Campos y validaciones de `ReportForm.tsx`

| Campo | Control de interfaz | Obligatorio | Columna en `public.reportes` |
| :--- | :--- | :---: | :--- |
| **Evidencia fotográfica** | Selector modal: *Tomar foto* (`capture="environment"`) o *Elegir de galería* | **Sí** | `imagen_url` (`text`), `archivo_tipo` (`'imagen'`) |
| **Ubicación geográfica** | Botón *Usar mi ubicación actual* (GPS) o clic en mini-mapa Leaflet | **Sí** | `latitud` (`float8`), `longitud` (`float8`) |
| **Tipo de afectación** | Selector múltiple de 11 etiquetas (`AVAILABLE_TAGS`) | Opcional | `afectaciones` (`_text` / `text[]`) |
| **Descripción** | `<textarea>` libre | Opcional | `descripcion` (`text`) |

### Las 11 etiquetas de afectación disponibles
1. `Calle inundada`
2. `Deslizamiento`
3. `Árbol caído`
4. `Vivienda afectada`
5. `Vehículo afectado`
6. `Persona atrapada` *(activa aviso destacado de emergencia)*
7. `Fallecimiento reportado` *(activa aviso destacado de emergencia)*
8. `Interrupción de tránsito`
9. `Servicio público afectado`
10. `Acumulación de basura`
11. `Sin daños visibles`

---

## 5. Soporte móvil de imágenes (50 MB, HEIC/HEIF/AVIF y protocolo TUS)

Durante lluvias intensas, los usuarios suelen tomar fotografías de alta resolución directamente con teléfonos iOS o Android sobre redes celulares variables. `ReportForm.tsx` resuelve tres desafíos técnicos habituales:

1. **Modal de origen en móviles**: Al pulsar para adjuntar evidencia, el usuario puede elegir entre abrir directamente la cámara trasera (`capture="environment"`) o seleccionar una foto existente de su galería, con opción de reemplazar o quitar la vista previa antes de enviar.
2. **Compatibilidad amplia de formatos y límite de 50 MB**: Se validan tipos MIME y extensiones para `JPG`, `JPEG`, `PNG`, `WEBP`, `HEIC`, `HEIF` y `AVIF` (necesario porque algunos navegadores móviles reportan `file.type === ""` en archivos `.heic`), admitiendo archivos de hasta **50 MB** (`50 * 1024 * 1024` bytes).
3. **Subida resumible con `tus-js-client`**:
   - Para archivos menores a **6 MB**, se utiliza `supabase.storage.from('reportes').upload(...)`.
   - Para archivos de **6 MB o más**, `uploadWithTus()` transmite el archivo al endpoint `/storage/v1/upload/resumable` en fragmentos de 6 MB con reintentos automáticos (`[0, 1000, 3000, 5000]` ms) y muestra el porcentaje exacto de subida en el botón de envío.

---

## 6. Protecciones contra envíos automatizados (Anti-bot)

Dado que el formulario ciudadano es público y no exige crear una cuenta, `ReportForm.tsx` incluye defensas ligeras y no intrusivas antes de subir archivos a Storage:

- **Campo *Honeypot* oculto**: Un campo invisible para personas reales (`tabIndex={-1}`, `autoComplete="off"`, fuera de pantalla). Si un bot autocompleta ese campo, el envío se descarta silenciosamente sin consumir almacenamiento ni base de datos.
- **Tiempo mínimo de interacción**: Se registra el instante de apertura del modal (`formOpenedAtRef`) y se rechazan envíos instantáneos realizados en menos de **3 segundos** (`MIN_FILL_MS = 3000`).
- **Bloqueo de concurrencia (`isSubmitting`)**: Inhabilita el botón mientras la subida e inserción están en curso.

---

## 7. Relación con el filtro por defecto y la moderación en `/admin`

1. Todo reporte enviado desde `ReportForm.tsx` ingresa con `estado: 'pendiente'`.
2. En el mapa público (`/mapa`), el filtro de estado predeterminado es **`DEFAULT_STATUSES = ['validado']`** ([`FilterPanel.tsx`](../../src/components/FilterPanel.tsx)), garantizando que la vista inicial exhiba información verificada, aunque cualquier visitante puede activar la casilla *"Pendientes"* en el panel de filtros para consultar también reportes recién llegados.
3. En [`/admin`](../../app/admin/page.tsx), los administradores revisan los reportes pendientes: al aprobarlos pasan a `'validado'`, y al rechazarlos se resguarda su imagen en el bucket privado `reportes-privados` y dejan de aparecer en el mapa público.
