/**
 * Período de tareo: del 21 del mes anterior al 20 del mes (p. ej. octubre = 21-sep → 20-oct).
 * periodo: 'AAAA-MM'
 */
export function rangoPeriodo(periodo) {
  const [a, m] = periodo.split('-').map(Number);
  const desde = new Date(a, m - 2, 21);
  const hasta = new Date(a, m - 1, 20);
  return { desde: iso(desde), hasta: iso(hasta) };
}

/** Período en curso según hoy (a partir del 21 ya es el del mes siguiente). */
export function periodoActual() {
  const h = new Date();
  const d = h.getDate() >= 21 ? new Date(h.getFullYear(), h.getMonth() + 1, 1) : h;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Lista de fechas ISO entre desde y hasta (inclusive). */
export function diasDelRango(desde, hasta) {
  const out = [];
  const d = new Date(`${desde}T00:00:00`);
  const fin = new Date(`${hasta}T00:00:00`);
  while (d <= fin) {
    out.push(iso(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

export const DIAS_SEMANA = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

/** 541 → "9 h 01" */
export const horasMin = (min) => (min ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : '—');
