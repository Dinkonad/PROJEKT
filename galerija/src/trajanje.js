// 42.4 -> "0:42", 3725 -> "1:02:05"
export const trajanjeTekst = (v) => {
  const s = Math.round(Number(v) || 0);
  if (!s) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const dv = (x) => String(x).padStart(2, '0');
  return h ? `${h}:${dv(m)}:${dv(s % 60)}` : `${m}:${dv(s % 60)}`;
};
