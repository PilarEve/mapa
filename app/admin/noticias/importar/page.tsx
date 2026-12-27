import Link from 'next/link';
import { requireAdmin } from '@/lib/admin/auth';
import AdminNav from '../../AdminNav';
import { importarSeleccion } from './actions';
import { cargarScraper, parseCursor, type ExportPage } from './fuente';

export const metadata = { title: 'Importar noticias - Panel administrativo', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const labels: Record<string, string> = {
  nueva: 'Nueva', ya_importada: 'Ya importada', url_existente: 'Ya existe una noticia con esta URL',
  url_rechazada: 'Noticia rechazada previamente', posible_duplicado: 'Posible duplicado', invalida: 'Datos incompatibles',
};

const FILTROS = [
  { key: 'nuevas', label: 'Nuevas' },
  { key: 'existentes', label: 'Ya existentes' },
  { key: 'revision', label: 'Requieren revisión' },
  { key: 'todas', label: 'Todas' },
] as const;
type Filtro = typeof FILTROS[number]['key'];

function grupo(estado: string): Exclude<Filtro, 'todas'> {
  if (estado === 'nueva') return 'nuevas';
  if (estado === 'ya_importada' || estado === 'url_existente') return 'existentes';
  return 'revision';
}

function ruta(filtro: Filtro, antes: number | null) {
  return '/admin/noticias/importar?' + new URLSearchParams({
    filtro,
    ...(antes === null ? {} : { antes: String(antes) }),
  }).toString();
}

export default async function ImportarNoticias({ searchParams }: {
  searchParams: Promise<{ antes?: string; filtro?: string; importadas?: string; omitidas?: string; error?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;
  const filtro = FILTROS.find(f => f.key === params.filtro)?.key ?? 'nuevas';
  let antes: number | null = null;
  let page: ExportPage | null = null;
  let estados = new Map<string, string>();
  const origenes = new Map<string, Set<string>>();
  let fallo = false;
  try {
    antes = parseCursor(params.antes);
    page = await cargarScraper(antes);
    const { data, error } = await supabase.rpc('scraper_importar_previa', { p_registros: page.resultados });
    if (error || !Array.isArray(data) || data.length !== page.resultados.length) throw new Error('Previsualización no disponible.');
    estados = new Map(data.map((r: { id: string; estado: string }) => [r.id, r.estado]));
    if (page.resultados.some(r => !Object.hasOwn(labels, estados.get(r.id) || ''))) throw new Error('Estado inválido.');
  } catch { fallo = true; }
  // La RPC ya comprobó las URLs de forma conservadora. Solo mostramos el
  // origen si podemos verificar una coincidencia exacta visible en la tabla;
  // no lo inferimos de la URL ni de una noticia parecida.
  if (!fallo && page) {
    const urls = [...new Set(page.resultados
      .filter(r => estados.get(r.id) === 'url_existente' && typeof r.url === 'string')
      .map(r => r.url))];
    if (urls.length) {
      try {
        const { data, error } = await supabase.from('dataset_principal')
          .select('url,origen').in('url', urls);
        if (!error && Array.isArray(data)) {
          for (const r of data) {
            if (typeof r.url !== 'string' || !['scraper_local', 'scraper_web'].includes(r.origen)) continue;
            if (!origenes.has(r.url)) origenes.set(r.url, new Set());
            origenes.get(r.url)!.add(r.origen);
          }
        }
      } catch { /* La etiqueta de origen es opcional; no bloquea la consulta. */ }
    }
  }
  const registros = page?.resultados ?? [];
  const conteos = { nuevas: 0, existentes: 0, revision: 0, todas: registros.length };
  for (const r of registros) conteos[grupo(estados.get(r.id) || 'invalida')]++;
  const visibles = registros.filter(r => filtro === 'todas' || grupo(estados.get(r.id) || 'invalida') === filtro);
  const seleccionables = visibles.some(r => estados.get(r.id) === 'nueva');

  return (
    <main className="flex-1 overflow-y-auto">
      <div className="max-w-6xl mx-auto p-3 sm:p-6 space-y-4">
        <header>
          <h1 className="text-xl font-bold text-slate-800">Importar noticias validadas</h1>
          <p className="text-sm text-slate-600">Seleccioná los eventos nuevos. Los posibles duplicados no se publican automáticamente.</p>
        </header>
        <AdminNav activa="noticias" />
        <Link href="/admin/noticias" className="text-sm font-semibold text-blue-700">Volver a Noticias históricas</Link>
        {params.error && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3">No se confirmó la importación. Revisá la lista actual antes de reintentar.</p>}
        {typeof params.importadas === 'string' && /^\d{1,2}$/.test(params.importadas) && typeof params.omitidas === 'string' && /^\d{1,2}$/.test(params.omitidas) && (
          <p role="status" className="rounded-lg border border-blue-200 bg-blue-50 p-3">{params.importadas} importadas · {params.omitidas} omitidas.</p>
        )}
        {fallo ? <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3">La conexión de importación aún no está disponible. No se modificó el dataset.</p> : page && (
          <form action={importarSeleccion} className="space-y-3">
            {antes !== null && <input type="hidden" name="antes" value={antes} />}
            <p className="text-sm text-slate-600">{registros.length} consultadas en esta página · {conteos.nuevas} nuevas</p>
            <nav aria-label="Filtrar noticias" className="flex flex-wrap gap-2">
              {FILTROS.map(f => (
                <Link key={f.key} href={ruta(f.key, antes)} aria-current={filtro === f.key ? 'page' : undefined}
                  className={filtro === f.key
                    ? 'rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white'
                    : 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50'}>
                  {f.label} ({conteos[f.key]})
                </Link>
              ))}
            </nav>
            {visibles.length === 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600" role="status">
                {registros.length === 0 ? 'No hay noticias guardadas en esta página.'
                  : filtro === 'nuevas' ? 'No hay noticias nuevas para importar en esta página. Podés consultar las ya existentes o las que requieren revisión.'
                  : 'No hay noticias con este estado en esta página.'}
              </div>
            )}
            {visibles.map(r => {
              const status = estados.get(r.id) || 'invalida';
              const origenesExactos = origenes.get(r.url);
              const origen = status === 'ya_importada' ? 'scraper_web'
                : origenesExactos?.size === 1 ? [...origenesExactos][0] : null;
              const existente = grupo(status) === 'existentes';
              return (
                <label key={r.id} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4 items-start">
                  <input type="checkbox" name="seleccion" value={r.id} disabled={status !== 'nueva'} className="mt-1 accent-blue-600" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-slate-900">{r.titulo}</span>
                    <span className="block text-sm text-slate-600">{r.fecha_evento} · {r.ciudad} · {r.ubicacion_texto} · {r.fuente}</span>
                    <span className="mt-2 flex flex-wrap items-center gap-2">
                      <span className={status === 'nueva' || existente
                        ? 'rounded-full bg-green-50 px-2 py-1 text-xs font-medium text-green-800'
                        : 'rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800'}>
                        {labels[status]}
                      </span>
                      {existente && origen && (
                        <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                          {origen === 'scraper_local' ? 'Scraper local' : 'Scraper web'}
                        </span>
                      )}
                    </span>
                    {status === 'url_existente' && (
                      <span className="mt-1 block text-xs text-slate-600">No se importará automáticamente. Si la noticia describe otra ubicación, requiere revisión.</span>
                    )}
                  </span>
                </label>
              );
            })}
            {seleccionables && (
              <button type="submit" className="w-full sm:w-auto rounded-lg bg-blue-600 text-white px-4 py-2 font-semibold">Confirmar importación de seleccionadas</button>
            )}
          </form>
        )}
        {!fallo && page?.siguiente && <Link href={ruta(filtro, page.siguiente)} className="block font-semibold text-blue-700">Consultar página anterior</Link>}
      </div>
    </main>
  );
}
