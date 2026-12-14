# Capítulo 06: Supabase y Conexión con la Aplicación

Este documento explica detalladamente el rol que cumple **Supabase** como plataforma de servicios backend (*Backend-as-a-Service*) dentro del proyecto de tesis. Describe cómo la aplicación desarrollada en **Next.js 16** se conecta tanto desde el navegador como desde el servidor (SSR y *Server Actions*) hacia PostgreSQL, Supabase Auth, funciones RPC y Supabase Storage (incluyendo carga resumible TUS).

---

## 1. Objetivo del capítulo

El objetivo de este capítulo es responder con precisión técnica y didáctica a las siguientes preguntas:

- **¿Qué es Supabase y qué servicios utiliza hoy la plataforma?**
- **¿Por qué existen dos clientes de Supabase en el proyecto (navegador y servidor SSR)?**
- **¿Cómo se gestiona la autenticación administrativa mediante cookies HTTP sin exponer claves `service_role`?**
- **¿Qué consultas en paralelo ejecuta el visor público y qué operaciones realizan los formularios y *Server Actions*?**
- **¿Cómo funciona la subida estándar y la subida resumible TUS (`tus-js-client`) hacia Supabase Storage?**

---

## 2. ¿Qué es Supabase?

**Supabase** es una plataforma backend de código abierto construida alrededor de **PostgreSQL** que provee servicios integrados listos para producción:

1. **PostgreSQL + PostgREST**: Motor relacional SQL con API REST autogenerada y soporte para procedimientos almacenados (*RPC*).
2. **Row Level Security (RLS)**: Reglas nativas de seguridad por fila evaluadas directamente por el motor PostgreSQL según el rol y la sesión del usuario.
3. **Supabase Auth (`@supabase/ssr`)**: Gestión de usuarios, tokens JWT y sesiones persistidas de forma segura en cookies HTTP para *Server Components* y *Server Actions*.
4. **Supabase Storage + Protocolo TUS**: Almacenamiento de objetos multimedia en *buckets* públicos y privados, con soporte de subida resumible por fragmentos (*chunks*) para fotografías pesadas.

---

## 3. Dependencias instaladas en `package.json`

En [`package.json`](../../package.json) se utilizan tres librerías complementarias para comunicarse con Supabase:

```json
"dependencies": {
  "@supabase/supabase-js": "^2.105.3",
  "@supabase/ssr": "^0.12.7",
  "tus-js-client": "^4.3.1"
}
```

- **`@supabase/supabase-js`**: Cliente SDK principal para consultas SQL (`.from()`), invocación de RPCs (`.rpc()`) y operaciones de Storage.
- **`@supabase/ssr`**: Adaptador oficial para Next.js App Router que sincroniza la sesión de autenticación mediante cookies entre el navegador, [`proxy.ts`](../../proxy.ts), *Server Components* y *Server Actions*.
- **`tus-js-client`**: Cliente del protocolo abierto de subida resumible TUS, empleado cuando un archivo fotográfico alcanza o supera los **6 MB** (permitiendo subidas estables de hasta **50 MB** en redes móviles inestables).

---

## 4. Variables de entorno y principio de mínimo privilegio

La conexión utiliza las siguientes variables configuradas en `.env.local` (excluido de Git mediante [`.gitignore`](../../.gitignore)):

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-clave-anon-publica

# Opcionales en servidor para conmutar acciones administrativas:
# ADMIN_APROBACION_HABILITADA=true
# ADMIN_RECHAZO_HABILITADO=true
```

> [!IMPORTANT]
> **Diseño sin `service_role` en la aplicación web:**
> Ni el cliente de navegador ni el cliente de servidor utilizan la llave maestra `SUPABASE_SERVICE_ROLE_KEY`. Toda operación administrativa pasa por la clave pública (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) acompañada del JWT de la sesión del administrador en cookies, delegando el control de acceso real a **RLS** y a la función PostgreSQL `private.es_administrador()`.

---

## 5. Arquitectura de doble cliente en el proyecto

Next.js 16 ejecuta código en dos entornos distintos (navegador del usuario y servidor Node.js). Por ello, el repositorio define dos clientes especializados:

### 5.1. Cliente público de navegador: [`src/lib/supabase.ts`](../../src/lib/supabase.ts)

```typescript
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const supabase = createClient(
  supabaseUrl || 'https://missing-env-supabase.invalid',
  supabaseAnonKey || 'missing-anon-key'
)
```

- **Dónde se usa**: Componentes cliente (`"use client"`) como [`MapView.tsx`](../../src/components/MapView.tsx), [`ReportForm.tsx`](../../src/components/ReportForm.tsx) y la subida de archivos en [`ManualForm.tsx`](../../src/components/ManualForm.tsx).
- **Rol en PostgreSQL**: Opera como `anon` para visitantes públicos (o con la sesión activa del navegador si un administrador autenticó su sesión).

### 5.2. Cliente de servidor con cookies SSR: [`src/lib/supabase/server.ts`](../../src/lib/supabase/server.ts)

```typescript
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // En Server Components el refresco de cookies lo realiza proxy.ts
          }
        },
      },
    }
  );
}
```

- **Dónde se usa**: Exclusivamente en el servidor: [`src/lib/admin/auth.ts`](../../src/lib/admin/auth.ts), páginas bajo [`app/admin/`](../../app/admin/) y todas las *Server Actions* (`'use server'`).
- **Complemento con [`proxy.ts`](../../proxy.ts)**: Cada petición a `/admin/*` pasa primero por `proxy.ts`, que refresca el token de sesión en las cookies antes de renderizar la página.

---

## 6. Lectura paralela de datos en el mapa público (`MapView.tsx`)

Al abrir `/mapa`, [`src/components/MapView.tsx`](../../src/components/MapView.tsx) ejecuta **cinco consultas en paralelo** mediante `Promise.all` para minimizar la latencia de carga:

```typescript
const [webRes, whatsappRes, manualReportesRes, datasetRes, noticiasHistRes] = await Promise.all([
  supabase.from('reportes').select('*').neq('estado', 'rechazado').order('creado_en', { ascending: false }),
  supabase.from('reportes_whatsapp').select('*').neq('estado', 'rechazado').order('creado_en', { ascending: false }),
  supabase.from('reportes_manual').select('*').eq('estado', 'validado').order('fecha_evento', { ascending: false }),
  supabase.from('dataset_principal').select('*').order('fecha_publicacion', { ascending: false }),
  supabase.from('noticias_historicas').select('*').order('fecha_publicacion', { ascending: false }),
]);
```

1. **Reportes unificados**: Combina `reportes` (`origen: 'web'`), `reportes_whatsapp` (`origen: 'whatsapp'`) y `reportes_manual` (`origen: 'manual'`, usando `fecha_evento` como fecha principal del suceso), ordenándolos cronológicamente.
2. **Noticias unificadas**: Combina `dataset_principal` y `noticias_historicas`, deduplicando por `id` y descartando registros sin coordenadas válidas.

---

## 7. Escritura, actualización, eliminación y llamadas RPC

El proyecto aprovecha todo el repertorio de operaciones de Supabase según el módulo:

| Operación | Método SDK | Dónde se ejecuta | Descripción |
| :--- | :--- | :--- | :--- |
| **Inserción pública** | `.from('reportes').insert(...)` | [`ReportForm.tsx`](../../src/components/ReportForm.tsx) | Crea un reporte ciudadano web con `estado: 'pendiente'`. |
| **Inserción manual validada** | `.from('reportes_manual').insert(...)` | [`app/admin/carga-manual/actions.ts`](../../app/admin/carga-manual/actions.ts) | Inserta en servidor un reporte verificado con `estado: 'validado'`, `fecha_evento`, `origen_manual` e `idempotencia_token`. |
| **Edición y cambio de estado** | `.from('reportes_manual').update(...)` | [`carga-manual/actions.ts`](../../app/admin/carga-manual/actions.ts), [`manuales/actions.ts`](../../app/admin/manuales/actions.ts) | Edita campos/foto o alterna el estado entre `pendiente`, `validado` y `rechazado`. |
| **Eliminación definitiva** | `.from('reportes_manual').delete()` | [`app/admin/manuales/actions.ts`](../../app/admin/manuales/actions.ts) | Elimina el registro manual y remueve su archivo en Storage (`imagenes/manuales/...`). |
| **Procedimientos RPC** | `.rpc('nombre_funcion', params)` | [`auth.ts`](../../src/lib/admin/auth.ts), `app/admin/**/actions.ts` | Ejecuta funciones SQL `SECURITY DEFINER` (`es_administrador_actual`, `aprobar_reporte`, `rechazar_reporte`, `restaurar_reporte`, `whatsapp_admin_listado`, `noticias_admin_listado`, etc.). |

---

## 8. Gestión de imágenes en Supabase Storage (Estándar y TUS)

Tanto [`ReportForm.tsx`](../../src/components/ReportForm.tsx) (ruta `imagenes/<uuid>.<ext>`) como [`ManualForm.tsx`](../../src/components/ManualForm.tsx) (ruta `imagenes/manuales/<uuid>.<ext>`) implementan una estrategia dual de subida hacia el bucket público `reportes`:

1. **Archivos menores a 6 MB**: Subida directa con `supabase.storage.from('reportes').upload(filePath, file, { upsert: false })`.
2. **Archivos de 6 MB hasta 50 MB**: Subida resumible mediante `tus-js-client` contra el endpoint `/storage/v1/upload/resumable`, fragmentada en bloques de 6 MB con reintentos automáticos (`retryDelays: [0, 1000, 3000, 5000]`) y barra de porcentaje en vivo. Incluir el token de sesión activo (o `anonKey` en el formulario público) garantiza el cumplimiento de las políticas RLS de Storage.
3. **Bucket privado de resguardo (`reportes-privados`)**: Al rechazar un reporte ciudadano web en [`app/admin/review-actions.ts`](../../app/admin/review-actions.ts), el servidor copia los bytes originales al bucket privado `reportes-privados`, comprueba su hash **SHA-256**, retira la copia pública y genera URLs firmadas temporales (`createSignedUrl`) exclusivamente para revisión interna en `/admin`.

---

## 9. Autorización de imágenes remotas en `next.config.ts`

En [`next.config.ts`](../../next.config.ts) está habilitado el dominio del proyecto en Supabase Cloud (`*.supabase.co`) dentro de `images.remotePatterns`, permitiendo renderizar de forma segura las URLs públicas y firmadas de Storage.

---

## 10. Resumen de archivos relacionados con Supabase

| Archivo | Rol en la arquitectura |
| :--- | :--- |
| [`src/lib/supabase.ts`](../../src/lib/supabase.ts) | Cliente de navegador (`@supabase/supabase-js`). |
| [`src/lib/supabase/server.ts`](../../src/lib/supabase/server.ts) | Cliente SSR basado en cookies (`@supabase/ssr`). |
| [`proxy.ts`](../../proxy.ts) | Refresco automático de sesión de Supabase Auth en `/admin/*`. |
| [`src/lib/admin/auth.ts`](../../src/lib/admin/auth.ts) | Verificación de sesión y rol administrador (`requireAdmin` + RPC `es_administrador_actual`). |
| [`src/components/MapView.tsx`](../../src/components/MapView.tsx) | Lectura paralela de las 5 tablas geoespaciales para el mapa público. |
| [`src/components/ReportForm.tsx`](../../src/components/ReportForm.tsx) | Subida pública de fotos (estándar/TUS) e inserción en `reportes`. |
| [`src/components/ManualForm.tsx`](../../src/components/ManualForm.tsx) | Subida autenticada de fotos a `imagenes/manuales/` e invocación de Server Actions. |
| [`app/admin/`](../../app/admin/) | Módulos SSR y Server Actions de moderación y carga manual. |
| [`supabase/`](../../supabase/) | Migraciones y scripts SQL de tablas, políticas RLS, buckets y RPCs. |
