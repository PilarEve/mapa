import type { Report } from '@/types/report';

export type ReportStatusKey = Report['status'];

/**
 * Colores principales por estado de validación de reportes ciudadanos.
 * Coordinados con las variables CSS en app/globals.css.
 */
export const REPORT_STATUS_COLORS = {
  validado: '#BE123C',
  pendiente: '#366B65',
  rechazado: '#475569',
} as const;

export const REPORT_STATUS_STYLES: Record<
  ReportStatusKey,
  {
    color: string;
    badge: string;
    icon: string;
    noticeBox: string;
    noticeIcon: string;
    sidebarCard: string;
    popupClass: string;
    filterDot: string;
  }
> = {
  validado: {
    color: REPORT_STATUS_COLORS.validado,
    badge: 'bg-rose-50 text-[#BE123C] border-rose-200',
    icon: 'text-[#BE123C]',
    noticeBox: '',
    noticeIcon: '',
    sidebarCard: 'border-slate-100 hover:border-rose-200',
    popupClass: 'custom-report-popup-verified',
    filterDot: 'bg-[#BE123C]',
  },
  pendiente: {
    color: REPORT_STATUS_COLORS.pendiente,
    badge: 'bg-[#366B65]/10 text-[#366B65] border-[#366B65]/25',
    icon: 'text-[#366B65]',
    noticeBox: 'bg-[#366B65]/10 border-[#366B65]/25 text-[#27504B]',
    noticeIcon: 'text-[#366B65]',
    sidebarCard: 'border-[#366B65]/25 hover:border-[#366B65]/45 bg-gradient-to-b from-[#366B65]/5 to-white',
    popupClass: 'custom-report-popup-pending',
    filterDot: 'bg-[#366B65]',
  },
  rechazado: {
    color: REPORT_STATUS_COLORS.rechazado,
    badge: 'bg-slate-100 text-slate-700 border-slate-300',
    icon: 'text-slate-600',
    noticeBox: '',
    noticeIcon: '',
    sidebarCard: 'border-slate-200',
    popupClass: 'custom-report-popup',
    filterDot: 'bg-slate-600',
  },
};

export function getReportStatusStyle(status: string | null | undefined) {
  if (status === 'validado' || status === 'rechazado' || status === 'pendiente') {
    return REPORT_STATUS_STYLES[status];
  }
  return REPORT_STATUS_STYLES.pendiente;
}
