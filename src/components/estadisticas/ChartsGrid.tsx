"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { ArrowUpRight, Info } from 'lucide-react';
import type { PublicStatsData } from '@/lib/stats';
import { REPORT_STATUS_COLORS } from '@/lib/reportStatusStyles';

interface ChartsGridProps {
  stats: PublicStatsData;
}

const VALIDATED_COLOR = REPORT_STATUS_COLORS.validado; // #BE123C
const NEWS_COLOR = '#d97706'; // Ámbar coherente con NewsMarker
const CHANNEL_COLORS = ['#BE123C', '#2563eb', '#475569'];

const TOOLTIP_STYLE = {
  backgroundColor: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  fontSize: '12px',
  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
};

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="h-56 flex items-center justify-center text-xs sm:text-sm text-slate-400 text-center px-4">
      {message}
    </div>
  );
}

function ChartSkeleton({ heightClass }: { heightClass: string }) {
  return (
    <div
      className={`${heightClass} w-full rounded-xl bg-slate-50 border border-slate-100 animate-pulse`}
      aria-hidden="true"
    />
  );
}

export default function ChartsGrid({ stats }: ChartsGridProps) {
  // Evita avisos de dimensiones de ResponsiveContainer durante el SSR inicial.
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const afectacionesHeight = Math.max(220, stats.frecuenciaAfectaciones.length * 36 + 32);
  const municipiosHeight = Math.max(240, stats.noticiasPorMunicipio.length * 34 + 32);

  return (
    <section aria-label="Gráficos estadísticos" className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
      {/* 5. Distribución de reportes validados por canal de recepción */}
      <article className="bg-white rounded-2xl border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-4 sm:p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Reportes validados por canal
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribución según vía de recepción de reportes verificados.
            </p>
          </div>
          <Link
            href="/mapa?vista=reportes"
            className="text-xs font-semibold text-blue-600 hover:text-blue-800 inline-flex items-center gap-0.5 shrink-0 transition-colors"
          >
            Mapa <ArrowUpRight size={13} />
          </Link>
        </div>

        {stats.totalReportesValidados === 0 ? (
          <EmptyChart message="Aún no hay reportes validados registrados." />
        ) : !mounted ? (
          <ChartSkeleton heightClass="h-56" />
        ) : (
          <div className="w-full h-56 min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={stats.reportesPorCanal}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="canal"
                  width={108}
                  tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, _name, item) => {
                    const pct = (item?.payload as { porcentaje?: number } | undefined)?.porcentaje ?? 0;
                    return [`${Number(value).toLocaleString('es-PY')} (${pct} %)`, 'Reportes validados'];
                  }}
                />
                <Bar dataKey="cantidad" radius={[0, 8, 8, 0]} barSize={26}>
                  {stats.reportesPorCanal.map((entry, idx) => (
                    <Cell key={entry.clave} fill={CHANNEL_COLORS[idx % CHANNEL_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </article>

      {/* 6. Frecuencia de afectaciones (solo reportes validados) */}
      <article className="bg-white rounded-2xl border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-4 sm:p-6 flex flex-col gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            Frecuencia de afectaciones
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Categorías de impacto registradas en reportes ciudadanos validados.
          </p>
        </div>

        <div className="bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2 flex items-start gap-2 text-[11px] text-slate-600 leading-relaxed">
          <Info size={14} className="text-slate-400 shrink-0 mt-0.5" />
          <span>
            Calculado únicamente sobre <strong>reportes validados</strong>. Un mismo reporte puede contener varias afectaciones
            {stats.reportesSinAfectaciones > 0
              ? ` (${stats.reportesSinAfectaciones} reportes validados no registran etiquetas).`
              : '.'}
          </span>
        </div>

        {stats.frecuenciaAfectaciones.length === 0 ? (
          <EmptyChart message="No hay afectaciones etiquetadas en reportes validados." />
        ) : !mounted ? (
          <ChartSkeleton heightClass="h-56" />
        ) : (
          <div className="w-full min-w-0" style={{ height: `${afectacionesHeight}px` }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={stats.frecuenciaAfectaciones}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="afectacion"
                  width={138}
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, _name, item) => {
                    const pct =
                      (item?.payload as { porcentajeReportes?: number } | undefined)?.porcentajeReportes ?? 0;
                    return [`${Number(value).toLocaleString('es-PY')} (${pct} % de validados)`, 'Menciones'];
                  }}
                />
                <Bar dataKey="cantidad" fill={VALIDATED_COLOR} radius={[0, 8, 8, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </article>

      {/* 7. Evolución temporal de reportes validados (ancho completo en escritorio) */}
      <article className="bg-white rounded-2xl border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-4 sm:p-6 flex flex-col gap-4 lg:col-span-2">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Evolución temporal de reportes validados
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {stats.agrupacionTemporal === 'mes'
                ? 'Cantidad mensual de reportes validados (hora de Paraguay, UTC-3).'
                : 'Cantidad de reportes validados por jornada con actividad (hora de Paraguay, UTC-3).'}
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-400">
            {stats.evolucionTemporalReportes.length}{' '}
            {stats.agrupacionTemporal === 'mes' ? 'meses con actividad' : 'jornadas con actividad'}
          </span>
        </div>

        {stats.evolucionTemporalReportes.length === 0 ? (
          <EmptyChart message="Aún no existen fechas registradas para reportes validados." />
        ) : !mounted ? (
          <ChartSkeleton heightClass="h-64" />
        ) : (
          <div className="w-full h-64 sm:h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={stats.evolucionTemporalReportes}
                margin={{ top: 8, right: 12, left: -12, bottom: 24 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="etiqueta"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  angle={-30}
                  textAnchor="end"
                  interval="preserveStartEnd"
                  height={44}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={TOOLTIP_STYLE}
                  labelFormatter={(_label, payload) => {
                    const full = (payload?.[0]?.payload as { fechaCompleta?: string } | undefined)
                      ?.fechaCompleta;
                    return full ? `Fecha: ${full}` : String(_label);
                  }}
                  formatter={(value) => [
                    `${Number(value).toLocaleString('es-PY')}`,
                    'Reportes validados',
                  ]}
                />
                <Bar dataKey="cantidad" fill={VALIDATED_COLOR} radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </article>

      {/* 8. Distribución anual de noticias históricas */}
      <article className="bg-white rounded-2xl border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-4 sm:p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Distribución anual de noticias históricas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Artículos georreferenciados visibles por año de publicación.
            </p>
          </div>
          <Link
            href="/mapa?vista=noticias"
            className="text-xs font-semibold text-blue-600 hover:text-blue-800 inline-flex items-center gap-0.5 shrink-0 transition-colors"
          >
            Mapa <ArrowUpRight size={13} />
          </Link>
        </div>

        {stats.noticiasPorAnio.length === 0 ? (
          <EmptyChart message="No hay noticias históricas visibles con fecha registrada." />
        ) : !mounted ? (
          <ChartSkeleton heightClass="h-64" />
        ) : (
          <div className="w-full h-64 sm:h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={stats.noticiasPorAnio}
                margin={{ top: 8, right: 12, left: -14, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="anio"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  interval="preserveStartEnd"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#fffbeb' }}
                  contentStyle={TOOLTIP_STYLE}
                  labelFormatter={(label) => `Año ${label}`}
                  formatter={(value) => [`${Number(value).toLocaleString('es-PY')}`, 'Noticias']}
                />
                <Bar dataKey="cantidad" fill={NEWS_COLOR} radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </article>

      {/* 9. Distribución municipal de noticias históricas */}
      <article className="bg-white rounded-2xl border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-4 sm:p-6 flex flex-col gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            Distribución municipal de noticias históricas
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cantidad de registros hemerográficos visibles por municipio.
          </p>
        </div>

        {stats.noticiasPorMunicipio.length === 0 ? (
          <EmptyChart message="No hay datos municipales disponibles para las noticias." />
        ) : !mounted ? (
          <ChartSkeleton heightClass="h-64" />
        ) : (
          <div className="w-full min-w-0" style={{ height: `${municipiosHeight}px` }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={stats.noticiasPorMunicipio}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="municipio"
                  width={132}
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#fffbeb' }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, _name, item) => {
                    const pct = (item?.payload as { porcentaje?: number } | undefined)?.porcentaje ?? 0;
                    return [`${Number(value).toLocaleString('es-PY')} (${pct} %)`, 'Noticias'];
                  }}
                />
                <Bar dataKey="cantidad" fill={NEWS_COLOR} radius={[0, 8, 8, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </article>
    </section>
  );
}
