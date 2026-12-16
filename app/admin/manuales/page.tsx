import Link from 'next/link';
import { LogOut, MapPin, Calendar, Plus } from 'lucide-react';
import { requireAdmin } from '@/lib/admin/auth';
import { logout } from '../actions';
import AdminNav from '../AdminNav';
import { REPORT_STATUS_STYLES } from '@/lib/reportStatusStyles';
import ManualReportActions from './ManualReportActions';

export const metadata = {
  title: 'Reportes manuales - Panel administrativo',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

type Estado = 'pendiente' | 'validado' | 'rechazado';

interface ReporteManualRow {
  id: string;
  descripcion: string | null;
  latitud: number | string;
  longitud: number | string;
  imagen_url: string;
  archivo_tipo: string;
  estado: Estado;
  afectaciones: string[] | null;
  fecha_evento: string;
  origen_manual: string;
  creado_en: string;
}

const ESTADOS: { key: Estado | 'todos'; label: string }[] = [
  { key: 'todos', label: 'Todos' },
  { key: 'pendiente', label: 'Pendientes' },
  { key: 'validado', label: 'Validados' },
  { key: 'rechazado', label: 'Rechazados' },
];

const BADGE: Record<Estado, string> = {
  pendiente: REPORT_STATUS_STYLES.pendiente.badge,
  validado: REPORT_STATUS_STYLES.validado.badge,
  rechazado: REPORT_STATUS_STYLES.rechazado.badge,
};

const ORIGEN_LABEL: Record<string, string> = {
  whatsapp_manual: 'WhatsApp manual',
  redes_sociales: 'Redes sociales',
  observacion_campo: 'Observación de campo',
  otro: 'Otro',
};

function formatDate(iso: string | null) {
  if (!iso) return 'Sin fecha';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-PY', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Asuncion',
  }).format(d);
}

export default async function ManualesPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const { supabase, user } = await requireAdmin();
  const { estado } = await searchParams;
  const filtro = ESTADOS.find((e) => e.key === estado)?.key ?? 'todos';

  const { data: allRows, error } = await supabase
    .from('reportes_manual')
    .select(
      'id, descripcion, latitud, longitud, imagen_url, archivo_tipo, estado, afectaciones, fecha_evento, origen_manual, creado_en'
    )
    .order('fecha_evento', { ascending: false })
    .limit(200);

  const todos = ((allRows ?? []) as unknown) as ReporteManualRow[];

  const conteo: Record<Estado | 'todos', number> = {
    todos: todos.length,
    pendiente: todos.filter((r) => r.estado === 'pendiente').length,
    validado: todos.filter((r) => r.estado === 'validado').length,
    rechazado: todos.filter((r) => r.estado === 'rechazado').length,
  };

  const reportes = filtro === 'todos' ? todos : todos.filter((r) => r.estado === filtro);

  return (
    <main className="flex-1 overflow-y-auto">
      <div className="max-w-6xl mx-auto p-3 sm:p-6 space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Panel administrativo</h1>
            <p className="text-xs text-slate-500 break-all">Sesión: {user.email}</p>
          </div>
          <form action={logout}>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <LogOut size={16} /> Cerrar sesión
            </button>
          </form>
        </header>

        <AdminNav activa="manuales" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap gap-2" aria-label="Filtrar por estado">
            {ESTADOS.map((e) => (
              <a
                key={e.key}
                href={e.key === 'todos' ? '/admin/manuales' : `/admin/manuales?estado=${e.key}`}
                aria-current={filtro === e.key ? 'page' : undefined}
                className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
                  filtro === e.key
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {e.label} ({conteo[e.key]})
              </a>
            ))}
          </nav>

          <Link
            href="/admin/carga-manual"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-sm font-semibold text-white transition-colors"
          >
            <Plus size={16} /> Nuevo reporte manual
          </Link>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            No se pudieron cargar los reportes manuales: {error.message}
          </p>
        )}

        {!error && reportes.length === 0 && (
          <p className="text-sm text-slate-500">No hay reportes manuales para este filtro.</p>
        )}

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reportes.map((r) => {
            const est: Estado = (r.estado ?? 'pendiente') as Estado;
            return (
              <li
                key={r.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm flex flex-col"
              >
                <div className="aspect-video bg-slate-100 flex items-center justify-center">
                  {r.imagen_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={r.imagen_url}
                      alt="Fotografía del reporte manual"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xs text-slate-400">Sin fotografía</span>
                  )}
                </div>

                <div className="p-4 space-y-2 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full border ${
                        BADGE[est] ?? BADGE.pendiente
                      }`}
                    >
                      {est.charAt(0).toUpperCase() + est.slice(1)}
                    </span>
                    <span className="text-[11px] bg-blue-50 text-blue-700 border border-blue-100 rounded-full px-2 py-0.5 font-medium">
                      {ORIGEN_LABEL[r.origen_manual] ?? r.origen_manual}
                    </span>
                  </div>

                  <p className="text-sm text-slate-700 break-words">
                    {r.descripcion || 'Sin descripción'}
                  </p>

                  <div className="flex flex-wrap gap-1">
                    {(r.afectaciones ?? []).length > 0 ? (
                      r.afectaciones!.map((a) => (
                        <span
                          key={a}
                          className="text-[11px] bg-slate-100 text-slate-600 rounded-full px-2 py-0.5"
                        >
                          {a}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-400">Sin afectaciones</span>
                    )}
                  </div>

                  <div className="text-xs text-slate-500 space-y-1 pt-1">
                    <p className="flex items-center gap-1.5">
                      <MapPin size={13} className="shrink-0" />
                      <a
                        className="hover:text-blue-600 underline"
                        target="_blank"
                        rel="noopener noreferrer"
                        href={`https://www.openstreetmap.org/?mlat=${Number(r.latitud)}&mlon=${Number(r.longitud)}#map=17/${Number(r.latitud)}/${Number(r.longitud)}`}
                      >
                        {Number(r.latitud).toFixed(5)}, {Number(r.longitud).toFixed(5)}
                      </a>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Calendar size={13} className="shrink-0" /> Evento: {formatDate(r.fecha_evento)}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Registrado: {formatDate(r.creado_en)}
                    </p>
                  </div>

                  <ManualReportActions id={String(r.id)} estado={est} />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
