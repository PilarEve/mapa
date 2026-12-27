'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin/auth';
import { cargarScraper, parseCursor, UUID_RE } from './fuente';

const RUTA = '/admin/noticias/importar';
type Resultado = { id: string; estado: string };

export async function importarSeleccion(formData: FormData) {
  const { supabase } = await requireAdmin();
  const selected = formData.getAll('seleccion');
  let destino = RUTA + '?error=1';
  try {
    const antes = parseCursor(formData.get('antes'));
    if (selected.length < 1 || selected.length > 50 ||
      selected.some(id => typeof id !== 'string' || !UUID_RE.test(id)) ||
      new Set(selected).size !== selected.length) throw new Error('Selección inválida.');
    // No se aceptan JSON ni datos de eventos enviados por el cliente.
    const page = await cargarScraper(antes);
    const items = page.resultados.filter(r => selected.includes(r.id));
    if (items.length !== selected.length) throw new Error('La lista cambió. Volvé a revisarla.');
    const { data, error } = await supabase.rpc('scraper_importar_confirmados', { p_registros: items });
    if (error || !Array.isArray(data) || data.length !== items.length) throw new Error('Importación no confirmada.');
    const imported = (data as Resultado[]).filter(r => r.estado === 'importada').length;
    revalidatePath('/admin/noticias');
    revalidatePath('/mapa');
    destino = RUTA + '?' + new URLSearchParams({
      importadas: String(imported), omitidas: String(items.length-imported),
      ...(antes === null ? {} : { antes: String(antes) }),
    }).toString();
  } catch {
    // No mostrar credenciales, payloads ni errores internos.
  }
  redirect(destino);
}
