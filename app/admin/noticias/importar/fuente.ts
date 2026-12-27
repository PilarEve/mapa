import 'server-only';

const EXPORT_URL = 'https://scraper-noticias-prueba.vercel.app/api/exportar_dataset';
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ScraperRegistro {
  id: string;
  evento_id: number;
  titulo: string;
  fecha_evento: string;
  fecha_publicacion: string;
  ciudad: string;
  ubicacion_texto: string;
  fuente: string;
  url: string;
  latitud: number;
  longitud: number;
}

export interface ExportPage {
  resultados: ScraperRegistro[];
  siguiente: number | null;
}

export function parseCursor(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value)) throw new Error('Página inválida.');
  const cursor = Number(value);
  if (!Number.isSafeInteger(cursor)) throw new Error('Página inválida.');
  return cursor;
}

export async function cargarScraper(antes: number | null): Promise<ExportPage> {
  const secret = process.env.SCRAPER_EXPORT_TOKEN;
  if (!secret || secret.length < 32) throw new Error('Falta configurar la conexión de solo lectura.');
  const response = await fetch(EXPORT_URL, {
    method: 'POST',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + secret },
    body: JSON.stringify({ antes }),
  });
  if (!response.ok) throw new Error('No se pudo consultar el scraper.');
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object') throw new Error('Respuesta inválida.');
  const { resultados, siguiente } = data as ExportPage;
  if (!Array.isArray(resultados) || resultados.length > 50 ||
      resultados.some(r => !r || typeof r.id !== 'string' || !UUID_RE.test(r.id) ||
        typeof r.titulo !== 'string' || typeof r.ciudad !== 'string' ||
        typeof r.ubicacion_texto !== 'string' || typeof r.fecha_evento !== 'string' ||
        typeof r.fuente !== 'string') ||
      new Set(resultados.map(r => r.id)).size !== resultados.length ||
      (siguiente !== null && (!Number.isSafeInteger(siguiente) || siguiente <= 0))) {
    throw new Error('Respuesta del scraper incompatible.');
  }
  return { resultados, siguiente };
}
