// ZIP koji se slaže "u hodu": fotke se jedna po jedna skidaju i odmah šalju dalje (prema disku),
// pa u memoriji nikad nije više od jednog komadića. Bez kompresije (fotke su već komprimirane).
// Za velike galerije (> ~3.5 GB) koristi se ZIP64, koji macOS i Windows otvaraju dvoklikom.
import { crcDodaj } from './zip.js';

const ZIP64_PRAG = 3.5 * 1024 * 1024 * 1024;
const MAX32 = 0xffffffff;

const dosVrijeme = (d) => ({
  vrijeme: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
  datum: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
});

// 64-bitni broj bez BigInta (radi i na starijem Safariju)
const set64 = (dv, pos, n) => {
  dv.setUint32(pos, n % 0x100000000, true);
  dv.setUint32(pos + 4, Math.floor(n / 0x100000000), true);
};

export const trebaZip64 = (fotke) =>
  fotke.length > 65000 || fotke.some((f) => !f.s) || fotke.reduce((a, f) => a + (f.s || 0), 0) > ZIP64_PRAG;

/**
 * zapisi: [{ ime }]
 * dohvati(i): Promise<Response> s tijelom datoteke (zove se ponovno pri novom pokušaju)
 * javi({ bajtova }) se zove za svaki komadić (za traku napretka)
 * Vraća async generator Uint8Array komadića cijelog ZIP-a.
 */
export async function* zipTok(zapisi, { dohvati, zip64 = false, pokusaja = 3, javi = () => {}, zaustavljeno = () => false, sada = new Date() }) {
  const enc = new TextEncoder();
  const { vrijeme, datum } = dosVrijeme(sada);
  const verzija = zip64 ? 45 : 20;
  const sredisnji = [];
  let pomak = 0;

  for (let i = 0; i < zapisi.length; i++) {
    if (zaustavljeno()) return;
    const ime = enc.encode(zapisi[i].ime);
    const pocetak = pomak;

    const extraLok = zip64 ? 20 : 0;
    const lok = new DataView(new ArrayBuffer(30 + ime.length + extraLok));
    lok.setUint32(0, 0x04034b50, true);
    lok.setUint16(4, verzija, true);
    lok.setUint16(6, 0x0808, true); // bit 3: veličine i CRC su iza podataka; bit 11: UTF-8 imena
    lok.setUint16(8, 0, true);
    lok.setUint16(10, vrijeme, true);
    lok.setUint16(12, datum, true);
    lok.setUint32(14, 0, true);
    lok.setUint32(18, zip64 ? MAX32 : 0, true);
    lok.setUint32(22, zip64 ? MAX32 : 0, true);
    lok.setUint16(26, ime.length, true);
    lok.setUint16(28, extraLok, true);
    new Uint8Array(lok.buffer).set(ime, 30);
    if (zip64) {
      lok.setUint16(30 + ime.length, 0x0001, true);
      lok.setUint16(32 + ime.length, 16, true); // 2 x 8 bajtova, nule (prave vrijednosti su u opisniku)
    }
    pomak += lok.byteLength; // prije yielda: primatelj smije preuzeti (odvojiti) međuspremnik
    yield new Uint8Array(lok.buffer);

    // podaci: ako veza pukne usred datoteke, skine se ponovno i preskoči ono što je već poslano
    let crc = 0;
    let poslano = 0;
    for (let pokusaj = 1; ; pokusaj++) {
      if (zaustavljeno()) return;
      let procitano = 0;
      try {
        const odgovor = await dohvati(i);
        if (!odgovor.ok || !odgovor.body) throw new Error('dohvat');
        const citac = odgovor.body.getReader();
        for (;;) {
          if (zaustavljeno()) { citac.cancel().catch(() => {}); return; }
          const { done, value } = await citac.read();
          if (done) break;
          let dio = value;
          if (procitano + dio.length <= poslano) { procitano += dio.length; continue; }
          if (procitano < poslano) dio = dio.subarray(poslano - procitano);
          procitano += value.length;
          crc = crcDodaj(crc, dio);
          poslano += dio.length;
          javi({ bajtova: dio.length });
          yield dio;
        }
        if (procitano < poslano) throw new Error('kraća datoteka');
        break;
      } catch (e) {
        if ((e && e.status === 403) || pokusaj >= pokusaja) throw e;
        await new Promise((r) => setTimeout(r, 1000 * pokusaj));
      }
    }
    pomak += poslano;

    const opis = new DataView(new ArrayBuffer(zip64 ? 24 : 16));
    opis.setUint32(0, 0x08074b50, true);
    opis.setUint32(4, crc, true);
    if (zip64) { set64(opis, 8, poslano); set64(opis, 16, poslano); } else { opis.setUint32(8, poslano, true); opis.setUint32(12, poslano, true); }
    pomak += opis.byteLength;
    yield new Uint8Array(opis.buffer);

    if (!zip64 && pomak > MAX32) throw new Error('Galerija je prevelika za obični ZIP.');
    sredisnji.push({ ime, crc, velicina: poslano, pocetak });
  }

  // središnji popis
  const pocetakPopisa = pomak;
  for (const z of sredisnji) {
    const extra = zip64 ? 28 : 0;
    const sr = new DataView(new ArrayBuffer(46 + z.ime.length + extra));
    sr.setUint32(0, 0x02014b50, true);
    sr.setUint16(4, verzija, true);
    sr.setUint16(6, verzija, true);
    sr.setUint16(8, 0x0808, true);
    sr.setUint16(10, 0, true);
    sr.setUint16(12, vrijeme, true);
    sr.setUint16(14, datum, true);
    sr.setUint32(16, z.crc, true);
    sr.setUint32(20, zip64 ? MAX32 : z.velicina, true);
    sr.setUint32(24, zip64 ? MAX32 : z.velicina, true);
    sr.setUint16(28, z.ime.length, true);
    sr.setUint16(30, extra, true);
    sr.setUint32(42, zip64 ? MAX32 : z.pocetak, true);
    new Uint8Array(sr.buffer).set(z.ime, 46);
    if (zip64) {
      const p = 46 + z.ime.length;
      sr.setUint16(p, 0x0001, true);
      sr.setUint16(p + 2, 24, true);
      set64(sr, p + 4, z.velicina);
      set64(sr, p + 12, z.velicina);
      set64(sr, p + 20, z.pocetak);
    }
    pomak += sr.byteLength;
    yield new Uint8Array(sr.buffer);
  }
  const velicinaPopisa = pomak - pocetakPopisa;

  if (zip64) {
    const z64 = new DataView(new ArrayBuffer(56 + 20));
    z64.setUint32(0, 0x06064b50, true);
    set64(z64, 4, 44);
    z64.setUint16(12, 45, true);
    z64.setUint16(14, 45, true);
    set64(z64, 24, sredisnji.length);
    set64(z64, 32, sredisnji.length);
    set64(z64, 40, velicinaPopisa);
    set64(z64, 48, pocetakPopisa);
    z64.setUint32(56, 0x07064b50, true);
    set64(z64, 64, pomak);
    z64.setUint32(72, 1, true);
    yield new Uint8Array(z64.buffer);
  }

  const kraj = new DataView(new ArrayBuffer(22));
  kraj.setUint32(0, 0x06054b50, true);
  kraj.setUint16(8, zip64 ? 0xffff : sredisnji.length, true);
  kraj.setUint16(10, zip64 ? 0xffff : sredisnji.length, true);
  kraj.setUint32(12, zip64 ? MAX32 : velicinaPopisa, true);
  kraj.setUint32(16, zip64 ? MAX32 : pocetakPopisa, true);
  yield new Uint8Array(kraj.buffer);
}
