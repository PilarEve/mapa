import Link from 'next/link';
import { requireAdmin } from '@/lib/admin/auth';
import AdminNav from '../../AdminNav';
import { importarSeleccion } from './actions';
import { cargarScraper, parseCursor, type ExportPage } from './fuente';

export const metadata = { title: 'Importar noticias - Panel administrativo', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const labels: Record<string, string> = {
  nueva: 'Nueva', ya_importada: 'Ya importada', url_existente: 'URL existente',
  url_rechazada: 'Noticia rechazada previamente', posible_duplicado: 'Posible duplicado', invalida: 'Datos incompatibles',
};

export default async function ImportarNoticias({ searchParams }: {
  searchParams: Promise<{ antes?: string; importadas?: string; omitidas?: string; error?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;
  let antes: number | null = null;
  let page: ExportPage | null = null;
  let estados = new Map<string, string>();
  let fallo = false;
  try {
    antes = parseCursor(params.antes);
    page = await cargarScraper(antes);
    const { data, error } = await supabase.rpc('scraper_importar_previa', { p_registros: page.resultados });
    if (error || !Array.isArray(data) || data.length !== page.resultados.length) throw new Error('Previsualización no disponible.');
    estados = new Map(data.map((r: { id: string; estado: string }) => [r.id, r.estado]));
    if (page.resultados.some(r => !Object.hasOwn(labels, estados.get(r.id) || ''))) throw new Error('Estado inválido.');
  } catch { fallo = true; }
  const novedades = page?.resultados.filter(r => estados.get(r.id) === 'nueva').length ?? 0;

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
            <p className="text-sm text-slate-600">{page.resultados.length} consultadas · {novedades} nuevas</p>
            {page.resultados.length === 0 && <p>No hay registros en esta página.</p>}
            {page.resultados.map(r => {
              const status = estados.get(r.id) || 'invalida';
              return (
                <label key={r.id} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4 items-start">
                  <input type="checkbox" name="seleccion" value={r.id} disabled={status !== 'nueva'} className="mt-1 accent-blue-600" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-slate-900">{r.titulo}</span>
                    <span className="block text-sm text-slate-600">{r.fecha_evento} · {r.ciudad} · {r.ubicacion_texto} · {r.fuente}</span>
                    <span className={status === 'nueva' ? 'text-sm text-green-700' : 'text-sm text-amber-700'}>{labels[status]}</span>
                  </span>
                </label>
              );
            })}
            <button type="submit" disabled={novedades === 0} className="w-full sm:w-auto rounded-lg bg-blue-600 text-white px-4 py-2 font-semibold disabled:opacity-50">Confirmar importación de seleccionadas</button>
          </form>
        )}
        {!fallo && page?.siguiente && <Link href={'/admin/noticias/importar?antes='+page.siguiente} className="block font-semibold text-blue-700">Consultar página anterior</Link>}
      </div>
    </main>
  );
}
