// Popis neplaćenih evenata po klijentu, za slanje porukom. Namjerno BEZ cijena.

const datumTekst = (iso) => {
  const [g, m, d] = String(iso || '').slice(0, 10).split('-').map(Number);
  return g && m && d ? `${d}.${m}.${g}.` : '';
};

// "3.12.2026." ili raspon "5.12. - 7.12.2026."
export const rasponTekst = (p) => {
  const od = datumTekst(p.datumSnimanja);
  const doDana = datumTekst(p.datumZavrsetak);
  if (!od || !doDana || od === doDana) return od || doDana;
  const istaGodina = String(p.datumSnimanja).slice(0, 4) === String(p.datumZavrsetak).slice(0, 4);
  return `${istaGodina ? od.replace(/\d{4}\.$/, '') : od} - ${doDana}`;
};

const sredi = (ime) => String(ime || '').trim().replace(/\s+/g, ' ');

// [{ ime, eventi: [{ id, naziv, datum, buduci }] }], od najstarijeg eventa; klijenti abecedno
export const neplaceniPoKlijentu = (prihodi, danasIso) => {
  const mapa = new Map();
  prihodi.filter((p) => !p.placeno).forEach((p) => {
    const ime = sredi(p.imeIPrezime) || 'Nepoznato';
    const kljuc = ime.toLocaleLowerCase('hr');
    if (!mapa.has(kljuc)) mapa.set(kljuc, { ime, eventi: [] });
    mapa.get(kljuc).eventi.push({
      id: p.id,
      naziv: sredi(p.nazivEventa) || 'Event',
      datum: rasponTekst(p),
      redoslijed: String(p.datumSnimanja || ''),
      buduci: String(p.datumZavrsetak || p.datumSnimanja || '').slice(0, 10) > danasIso
    });
  });
  const lista = [...mapa.values()];
  lista.forEach((k) => k.eventi.sort((a, b) => a.redoslijed.localeCompare(b.redoslijed)));
  return lista.sort((a, b) => a.ime.localeCompare(b.ime, 'hr'));
};

export const tekstNeplacenih = (eventi) =>
  eventi.length ? ['Još nije plaćeno:', '', ...eventi.map((e) => `• ${[e.datum, e.naziv].filter(Boolean).join(' ')}`)].join('\n') : '';
