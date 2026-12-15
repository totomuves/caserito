// Horario de atención de un local (opcional). Formato: { "0": [["10:00","15:00"]], ... } 0 = domingo.
export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const min = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + (m || 0); };

// ¿Está abierto ahora? → { abierto, texto } o null si el local no tiene horario
export function estadoHorario(horario, ahora = new Date()) {
  if (!horario || typeof horario !== 'object' || !Object.keys(horario).length) return null;
  const dia = ahora.getDay();
  const m = ahora.getHours() * 60 + ahora.getMinutes();
  const tramos = (d) => (horario[String(d)] || []).filter((x) => x && x[0] && x[1]);
  // tramos de hoy, y los de ayer que pasan la medianoche
  for (const [a, c] of tramos(dia)) {
    const A = min(a), Z = min(c);
    if (Z > A ? m >= A && m < Z : m >= A) return { abierto: true, texto: `Abierto · cierra ${c}`, pronto: (Z > A ? Z - m : Z + 1440 - m) <= 30 };
  }
  for (const [a, c] of tramos((dia + 6) % 7)) {
    const A = min(a), Z = min(c);
    if (Z < A && m < Z) return { abierto: true, texto: `Abierto · cierra ${c}`, pronto: Z - m <= 30 };
  }
  // cerrado: cuándo abre
  const hoy = tramos(dia).map(([a]) => a).filter((a) => min(a) > m).sort((x, y) => min(x) - min(y))[0];
  if (hoy) return { abierto: false, texto: `Cerrado · abre hoy ${hoy}` };
  for (let k = 1; k <= 7; k++) {
    const d = (dia + k) % 7;
    const t = tramos(d).map(([a]) => a).sort((x, y) => min(x) - min(y))[0];
    if (t) return { abierto: false, texto: `Cerrado · abre ${k === 1 ? 'mañana' : DIAS[d].toLowerCase()} ${t}` };
  }
  return { abierto: false, texto: 'Cerrado' };
}

// Lista de la semana empezando por el lunes: [{ dia, texto }]
export function semana(horario) {
  if (!horario) return [];
  return [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const t = (horario[String(d)] || []).filter((x) => x && x[0] && x[1]);
    return { d, dia: DIAS[d], texto: t.length ? t.map(([a, c]) => `${a} – ${c}`).join(', ') : 'Cerrado' };
  });
}
