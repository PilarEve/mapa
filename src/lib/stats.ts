import { unstable_cache } from 'next/cache';
import { supabase } from '@/lib/supabase';

/** Tiempo de caché en segundos (10 minutos). */
export const STATS_REVALIDATE_SECONDS = 600;

export interface CanalStat {
  clave: 'web' | 'whatsapp' | 'manual';
  canal: string;
  cantidad: number;
  porcentaje: number;
}

export interface AfectacionStat {
  afectacion: string;
  cantidad: number;
  porcentajeReportes: number;
}

export interface EvolucionTemporalStat {
  clave: string;
  etiqueta: string;
  fechaCompleta: string;
  cantidad: number;
}

export interface NoticiasAnioStat {
  anio: string;
  cantidad: number;
}

export interface NoticiasMunicipioStat {
  municipio: string;
  cantidad: number;
  porcentaje: number;
}

export interface PublicStatsData {
  actualizadoEn: string;
  huboErrorParcial: boolean;
  totalReportesValidados: number;
  reportesValidadosUltimos30Dias: number;
  totalNoticiasVisibles: number;
  rangoAniosNoticias: { inicio: number; fin: number } | null;
  afectacionMasFrecuente: {
    nombre: string;
    cantidad: number;
    porcentajeReportes: number;
  } | null;
  reportesConAfectaciones: number;
  reportesSinAfectaciones: number;
  totalMencionesAfectaciones: number;
  reportesPorCanal: CanalStat[];
  frecuenciaAfectaciones: AfectacionStat[];
  agrupacionTemporal: 'dia' | 'mes';
  evolucionTemporalReportes: EvolucionTemporalStat[];
  noticiasPorAnio: NoticiasAnioStat[];
  noticiasPorMunicipio: NoticiasMunicipioStat[];
}

interface ReporteRow {
  estado?: string | null;
  afectaciones?: string[] | null;
  creado_en?: string | null;
  fecha_evento?: string | null;
}

interface NoticiaRow {
  fecha_publicacion?: string | null;
  ciudad?: string | null;
}

const PY_TIMEZONE = 'America/Asuncion';

const pyDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: PY_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const MONTH_SHORT_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

/**
 * Lee todas las filas de una consulta de solo lectura en páginas de 1000.
 * Con el volumen actual (<1000 filas por tabla), ejecuta exactamente 1 petición por tabla.
 */
async function fetchAllPages<T>(
  queryPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<{ rows: T[]; error: string | null }> {
  const rows: T[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await queryPage(from, to);
    if (error) {
      return { rows, error: error.message };
    }
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) {
      break;
    }
  }
  return { rows, error: null };
}

function toParaguayDayKey(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return pyDateFormatter.format(parsed); // YYYY-MM-DD en huso America/Asuncion
}

function formatDayShort(dayKey: string): string {
  const [, mm, dd] = dayKey.split('-');
  const monthIdx = Number(mm) - 1;
  return `${Number(dd)} ${MONTH_SHORT_ES[monthIdx] ?? mm}`;
}

function formatDayFull(dayKey: string): string {
  const [yyyy, mm, dd] = dayKey.split('-');
  return `${dd}/${mm}/${yyyy}`;
}

function formatMonthLabel(monthKey: string): string {
  const [yyyy, mm] = monthKey.split('-');
  const monthIdx = Number(mm) - 1;
  return `${MONTH_SHORT_ES[monthIdx] ?? mm} ${yyyy.slice(2)}`;
}

function formatMonthFull(monthKey: string): string {
  const [yyyy, mm] = monthKey.split('-');
  const monthIdx = Number(mm) - 1;
  const monthName = MONTH_SHORT_ES[monthIdx] ?? mm;
  return `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)} ${yyyy}`;
}

function roundPct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

async function computePublicStats(): Promise<PublicStatsData> {
  const now = new Date();
  const thirtyDaysAgoMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;

  const [webRes, whatsappRes, manualRes, noticiasRes] = await Promise.all([
    fetchAllPages<ReporteRow>((from, to) =>
      supabase
        .from('reportes')
        .select('estado, afectaciones, creado_en')
        .eq('estado', 'validado')
        .range(from, to)
    ),
    fetchAllPages<ReporteRow>((from, to) =>
      supabase
        .from('reportes_whatsapp')
        .select('estado, afectaciones, creado_en')
        .in('estado', ['validado', 'aprobado'])
        .range(from, to)
    ),
    fetchAllPages<ReporteRow>((from, to) =>
      supabase
        .from('reportes_manual')
        .select('estado, afectaciones, fecha_evento, creado_en')
        .eq('estado', 'validado')
        .range(from, to)
    ),
    fetchAllPages<NoticiaRow>((from, to) =>
      supabase
        .from('dataset_principal')
        .select('fecha_publicacion, ciudad')
        .range(from, to)
    ),
  ]);

  const huboErrorParcial = Boolean(
    webRes.error || whatsappRes.error || manualRes.error || noticiasRes.error
  );

  if (webRes.error) console.error('[estadisticas] Error en reportes:', webRes.error);
  if (whatsappRes.error) console.error('[estadisticas] Error en reportes_whatsapp:', whatsappRes.error);
  if (manualRes.error) console.error('[estadisticas] Error en reportes_manual:', manualRes.error);
  if (noticiasRes.error) console.error('[estadisticas] Error en dataset_principal:', noticiasRes.error);

  const webRows = webRes.rows;
  const whatsappRows = whatsappRes.rows;
  const manualRows = manualRes.rows;
  const noticiasRows = noticiasRes.rows;

  const totalReportesValidados = webRows.length + whatsappRows.length + manualRows.length;

  // 5. Distribución de reportes validados por canal de recepción
  const reportesPorCanal: CanalStat[] = [
    {
      clave: 'web',
      canal: 'Formulario web',
      cantidad: webRows.length,
      porcentaje: roundPct(webRows.length, totalReportesValidados),
    },
    {
      clave: 'whatsapp',
      canal: 'WhatsApp',
      cantidad: whatsappRows.length,
      porcentaje: roundPct(whatsappRows.length, totalReportesValidados),
    },
    {
      clave: 'manual',
      canal: 'Carga manual',
      cantidad: manualRows.length,
      porcentaje: roundPct(manualRows.length, totalReportesValidados),
    },
  ];

  // Unificar fechas y afectaciones únicamente sobre reportes validados
  const unifiedReports: { rawDate: string | null; afectaciones: string[] }[] = [
    ...webRows.map((r) => ({
      rawDate: r.creado_en ?? null,
      afectaciones: Array.isArray(r.afectaciones) ? r.afectaciones : [],
    })),
    ...whatsappRows.map((r) => ({
      rawDate: r.creado_en ?? null,
      afectaciones: Array.isArray(r.afectaciones) ? r.afectaciones : [],
    })),
    ...manualRows.map((r) => ({
      rawDate: r.fecha_evento || r.creado_en || null,
      afectaciones: Array.isArray(r.afectaciones) ? r.afectaciones : [],
    })),
  ];

  let reportesValidadosUltimos30Dias = 0;
  let reportesConAfectaciones = 0;
  let reportesSinAfectaciones = 0;
  let totalMencionesAfectaciones = 0;

  const afectacionCounts = new Map<string, number>();
  const dayCounts = new Map<string, number>();
  const monthCounts = new Map<string, number>();

  for (const rep of unifiedReports) {
    if (rep.rawDate) {
      const parsed = new Date(rep.rawDate);
      if (!Number.isNaN(parsed.getTime()) && parsed.getTime() >= thirtyDaysAgoMs) {
        reportesValidadosUltimos30Dias++;
      }
      const dayKey = toParaguayDayKey(rep.rawDate);
      if (dayKey) {
        dayCounts.set(dayKey, (dayCounts.get(dayKey) ?? 0) + 1);
        const monthKey = dayKey.slice(0, 7);
        monthCounts.set(monthKey, (monthCounts.get(monthKey) ?? 0) + 1);
      }
    }

    // Evitar duplicar la misma etiqueta dentro de un mismo reporte
    const cleanedTags = Array.from(
      new Set(
        rep.afectaciones
          .map((tag) => (typeof tag === 'string' ? tag.trim() : ''))
          .filter(Boolean)
      )
    );

    if (cleanedTags.length === 0) {
      reportesSinAfectaciones++;
    } else {
      reportesConAfectaciones++;
      for (const tag of cleanedTags) {
        afectacionCounts.set(tag, (afectacionCounts.get(tag) ?? 0) + 1);
        totalMencionesAfectaciones++;
      }
    }
  }

  // 6. Frecuencia de afectaciones (ordenadas de mayor a menor)
  const frecuenciaAfectaciones: AfectacionStat[] = Array.from(afectacionCounts.entries())
    .map(([afectacion, cantidad]) => ({
      afectacion,
      cantidad,
      porcentajeReportes: roundPct(cantidad, totalReportesValidados),
    }))
    .sort((a, b) => b.cantidad - a.cantidad || a.afectacion.localeCompare(b.afectacion, 'es'));

  // 4. Afectación más frecuente
  const topAfectacion = frecuenciaAfectaciones[0];
  const afectacionMasFrecuente = topAfectacion
    ? {
        nombre: topAfectacion.afectacion,
        cantidad: topAfectacion.cantidad,
        porcentajeReportes: topAfectacion.porcentajeReportes,
      }
    : null;

  // 7. Evolución temporal de reportes (diaria hasta 40 jornadas activas; mensual si crece)
  const sortedDays = Array.from(dayCounts.keys()).sort();
  const useMonthly = sortedDays.length > 40;
  const agrupacionTemporal: 'dia' | 'mes' = useMonthly ? 'mes' : 'dia';

  const evolucionTemporalReportes: EvolucionTemporalStat[] = useMonthly
    ? Array.from(monthCounts.keys())
        .sort()
        .map((monthKey) => ({
          clave: monthKey,
          etiqueta: formatMonthLabel(monthKey),
          fechaCompleta: formatMonthFull(monthKey),
          cantidad: monthCounts.get(monthKey) ?? 0,
        }))
    : sortedDays.map((dayKey) => ({
        clave: dayKey,
        etiqueta: formatDayShort(dayKey),
        fechaCompleta: formatDayFull(dayKey),
        cantidad: dayCounts.get(dayKey) ?? 0,
      }));

  // 8 y 9. Noticias históricas visibles: distribución anual y municipal
  const yearCounts = new Map<number, number>();
  const cityCounts = new Map<string, number>();

  for (const item of noticiasRows) {
    if (item.fecha_publicacion) {
      const yearMatch = String(item.fecha_publicacion).match(/^(\d{4})/);
      if (yearMatch) {
        const yearNum = Number(yearMatch[1]);
        if (yearNum >= 1990 && yearNum <= 2100) {
          yearCounts.set(yearNum, (yearCounts.get(yearNum) ?? 0) + 1);
        }
      }
    }

    const cityName = item.ciudad?.trim() || 'Sin municipio especificado';
    cityCounts.set(cityName, (cityCounts.get(cityName) ?? 0) + 1);
  }

  const yearsPresent = Array.from(yearCounts.keys()).sort((a, b) => a - b);
  let rangoAniosNoticias: { inicio: number; fin: number } | null = null;
  const noticiasPorAnio: NoticiasAnioStat[] = [];

  if (yearsPresent.length > 0) {
    const minYear = yearsPresent[0];
    const maxYear = yearsPresent[yearsPresent.length - 1];
    rangoAniosNoticias = { inicio: minYear, fin: maxYear };
    for (let y = minYear; y <= maxYear; y++) {
      noticiasPorAnio.push({
        anio: String(y),
        cantidad: yearCounts.get(y) ?? 0,
      });
    }
  }

  const totalNoticiasVisibles = noticiasRows.length;

  const noticiasPorMunicipio: NoticiasMunicipioStat[] = Array.from(cityCounts.entries())
    .map(([municipio, cantidad]) => ({
      municipio,
      cantidad,
      porcentaje: roundPct(cantidad, totalNoticiasVisibles),
    }))
    .sort((a, b) => b.cantidad - a.cantidad || a.municipio.localeCompare(b.municipio, 'es'));

  return {
    actualizadoEn: now.toISOString(),
    huboErrorParcial,
    totalReportesValidados,
    reportesValidadosUltimos30Dias,
    totalNoticiasVisibles,
    rangoAniosNoticias,
    afectacionMasFrecuente,
    reportesConAfectaciones,
    reportesSinAfectaciones,
    totalMencionesAfectaciones,
    reportesPorCanal,
    frecuenciaAfectaciones,
    agrupacionTemporal,
    evolucionTemporalReportes,
    noticiasPorAnio,
    noticiasPorMunicipio,
  };
}

/**
 * Obtiene estadísticas públicas agregadas desde Supabase (rol anon, respetando RLS),
 * con caché del servidor de 10 minutos para evitar consultas innecesarias.
 */
export const getPublicStats = unstable_cache(
  computePublicStats,
  ['estadisticas-publicas-v1'],
  { revalidate: STATS_REVALIDATE_SECONDS }
);
