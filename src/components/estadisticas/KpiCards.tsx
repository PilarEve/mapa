"use client";

import { CheckCircle2, CalendarClock, Newspaper, AlertTriangle } from 'lucide-react';
import type { PublicStatsData } from '@/lib/stats';
import { REPORT_STATUS_COLORS } from '@/lib/reportStatusStyles';

interface KpiCardsProps {
  stats: PublicStatsData;
}

export default function KpiCards({ stats }: KpiCardsProps) {
  const rangoNoticias = stats.rangoAniosNoticias
    ? `Período ${stats.rangoAniosNoticias.inicio}–${stats.rangoAniosNoticias.fin}`
    : 'Hemeroteca georreferenciada';

  const topAfectacion = stats.afectacionMasFrecuente;

  return (
    <section
      aria-label="Indicadores principales"
      className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
    >
      {/* 1. Total de reportes validados */}
      <article className="bg-white rounded-2xl border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-4 sm:p-5 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
            Reportes validados
          </span>
          <div
            className="w-8 h-8 rounded-xl bg-rose-50 flex items-center justify-center shrink-0"
            style={{ color: REPORT_STATUS_COLORS.validado }}
          >
            <CheckCircle2 size={17} />
          </div>
        </div>
        <div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {stats.totalReportesValidados.toLocaleString('es-PY')}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
            Web, WhatsApp y carga manual
          </p>
        </div>
      </article>

      {/* 2. Reportes validados durante los últimos 30 días */}
      <article className="bg-white rounded-2xl border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-4 sm:p-5 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
            Últimos 30 días
          </span>
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <CalendarClock size={17} />
          </div>
        </div>
        <div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {stats.reportesValidadosUltimos30Dias.toLocaleString('es-PY')}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
            Reportes validados recientes
          </p>
        </div>
      </article>

      {/* 3. Total de noticias históricas visibles */}
      <article className="bg-white rounded-2xl border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-4 sm:p-5 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
            Noticias históricas
          </span>
          <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Newspaper size={17} />
          </div>
        </div>
        <div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {stats.totalNoticiasVisibles.toLocaleString('es-PY')}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
            {rangoNoticias}
          </p>
        </div>
      </article>

      {/* 4. Afectación más frecuente */}
      <article className="bg-white rounded-2xl border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-4 sm:p-5 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
            Afectación frecuente
          </span>
          <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <AlertTriangle size={17} />
          </div>
        </div>
        <div>
          <p className="text-lg sm:text-xl font-black text-slate-900 tracking-tight leading-snug break-words">
            {topAfectacion ? topAfectacion.nombre : 'Sin registros'}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
            {topAfectacion
              ? `${topAfectacion.cantidad.toLocaleString('es-PY')} menciones (${topAfectacion.porcentajeReportes} %)`
              : 'En reportes validados'}
          </p>
        </div>
      </article>
    </section>
  );
}
