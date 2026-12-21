"use client";

import Link from 'next/link';
import { BarChart3, Clock, Map, AlertCircle } from 'lucide-react';
import type { PublicStatsData } from '@/lib/stats';
import KpiCards from './KpiCards';
import ChartsGrid from './ChartsGrid';

interface EstadisticasDashboardProps {
  stats: PublicStatsData;
}

function formatParaguayTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-PY', {
      timeZone: 'America/Asuncion',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function EstadisticasDashboard({ stats }: EstadisticasDashboardProps) {
  const updatedLabel = formatParaguayTimestamp(stats.actualizadoEn);

  return (
    <main className="flex-1 w-full bg-slate-50 font-sans text-slate-800 py-4 sm:py-8 px-3 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6">
        {/* Cabecera */}
        <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 sm:gap-4 border-b border-slate-200/70 pb-4 sm:pb-6">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-blue-600 text-xs font-bold uppercase tracking-wider">
              <BarChart3 size={14} />
              <span>Indicadores públicos</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Estadísticas
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-medium max-w-2xl">
              Resumen agregado de reportes ciudadanos validados y noticias históricas de inundaciones en el Área Metropolitana de Asunción.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 md:flex-col md:items-end md:gap-1.5 shrink-0">
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 font-medium">
              <Clock size={14} className="text-slate-400 shrink-0" />
              <span>
                Actualizado: <strong className="text-slate-700">{updatedLabel}</strong> (UTC-3)
              </span>
            </div>
            <Link
              href="/mapa"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors self-start sm:self-auto md:self-end"
            >
              <Map size={14} />
              Explorar registros en el mapa
            </Link>
          </div>
        </header>

        {stats.huboErrorParcial && (
          <div
            role="alert"
            className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 text-xs text-amber-800 flex items-center gap-2"
          >
            <AlertCircle size={15} className="shrink-0 text-amber-600" />
            <span>
              Algunas fuentes no pudieron consultarse en este momento; los indicadores mostrados pueden ser parciales.
            </span>
          </div>
        )}

        <KpiCards stats={stats} />
        <ChartsGrid stats={stats} />
      </div>
    </main>
  );
}
