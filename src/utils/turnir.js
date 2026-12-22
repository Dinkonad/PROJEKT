// Pomoćne funkcije za stranicu Turnir (ATurnir.vue).

// Sati između dolaska i odlaska ("15:00" -> "23:00" = 8). Ako je odlazak prije dolaska, rad je prešao ponoć.
export function satiIzmedu(dolazak, odlazak) {
  const uMin = (t) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ''));
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const a = uMin(dolazak);
  const b = uMin(odlazak);
  if (a === null || b === null) return 0;
  let razlika = b - a;
  if (razlika <= 0) razlika += 24 * 60;
  return razlika / 60;
}

// 8 -> "8 h", 7.5 -> "7 h 30 min"
export function formatSati(sati) {
  const ukupnoMin = Math.round((Number(sati) || 0) * 60);
  const h = Math.floor(ukupnoMin / 60);
  const m = ukupnoMin % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

// usporedba imena ekipa: bez obzira na velika/mala slova, razmake i kvačice (č, ć, š, ž, đ)
export const normalizirajNaziv = (t) => String(t || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
  .trim().replace(/\s+/g, ' ').toLowerCase();

// "Veterani · Grupa B" -> "Veterani"
export const osnovnaKategorija = (k) => String(k || '').split('·')[0].trim();

// Igra li ova narudžba (ekipa koja je naručila fotkanje) u ovoj utakmici?
// Ako je u narudžbi odabrana kategorija, mora se poklapati (ista imena ekipa postoje u više kategorija).
export function narudzbaUUtakmici(n, u) {
  const ime = normalizirajNaziv(n.ekipa);
  if (!ime) return false;
  if (ime !== normalizirajNaziv(u.ekipaA) && ime !== normalizirajNaziv(u.ekipaB)) return false;
  return !n.kategorija || normalizirajNaziv(osnovnaKategorija(u.kategorija)) === normalizirajNaziv(n.kategorija);
}

// Prvo ekipe koje još treba fotkati (po idućem otvorenom terminu), pa napravljene.
// termini(n) -> [{ polje: 'napravljeno1', datum, vrijeme }, ...]
export function poredajNarudzbe(lista, termini) {
  const gotova = (n) => termini(n).every((t) => !!n[t.polje]);
  const iduci = (n) => {
    const otvoreni = termini(n).filter((t) => !n[t.polje] && t.datum).map((t) => `${t.datum} ${t.vrijeme || ''}`).sort();
    return otvoreni[0] || '9999';
  };
  return [...lista].sort((a, b) =>
    Number(gotova(a)) - Number(gotova(b)) || iduci(a).localeCompare(iduci(b)) || (a.ekipa || '').localeCompare(b.ekipa || '', 'hr'));
}
