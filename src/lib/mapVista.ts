/** Categoría visible en el mapa. Única fuente de verdad: el parámetro `vista` de la URL. */
export type MapVista = 'todos' | 'reportes' | 'noticias';

/** Categoría que se muestra al ingresar a /mapa sin una categoría explícita. */
export const DEFAULT_VISTA: MapVista = 'reportes';

export const MAP_VISTAS: { value: MapVista; label: string; href: string }[] = [
  { value: 'todos', label: 'Todos los registros', href: '/mapa?vista=todos' },
  { value: 'reportes', label: 'Reportes ciudadanos', href: '/mapa' },
  { value: 'noticias', label: 'Noticias históricas', href: '/mapa?vista=noticias' },
];

/** Cualquier valor ausente o desconocido equivale a la categoría por defecto. */
export function parseVista(value: string | null | undefined): MapVista {
  return value === 'todos' || value === 'reportes' || value === 'noticias' ? value : DEFAULT_VISTA;
}

/**
 * Filtro temporal predeterminado de cada categoría: los reportes muestran la actividad reciente;
 * las noticias son históricas, así que se muestran completas.
 */
export function getDefaultDateRange(vista: MapVista): string {
  return vista === 'reportes' ? '24h' : 'todo';
}
