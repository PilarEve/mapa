import { getPublicStats } from '@/lib/stats';
import EstadisticasDashboard from '@/components/estadisticas/EstadisticasDashboard';

export const revalidate = 600;

export const metadata = {
  title: 'Estadísticas - Monitoreo de Inundaciones Asunción',
  description:
    'Indicadores públicos agregados de reportes ciudadanos validados y noticias históricas de inundaciones en el Área Metropolitana de Asunción.',
};

export default async function EstadisticasPage() {
  const stats = await getPublicStats();

  return <EstadisticasDashboard stats={stats} />;
}
