// iPhone widget (Claude aplikacija): backend drži sažetak zarade na tajnoj adresi (garmin widget.py).
import { auth } from './firebase.js';
import { jeVlasnik } from '@/config/admin.js';

const BACKEND_URL = (import.meta.env.VITE_GARMIN_BACKEND_URL || '').replace(/\/+$/, '');

async function pozovi(putanja, metoda = 'GET', timeoutMs = 70000) {
  if (!BACKEND_URL) throw new Error('Backend adresa nije postavljena.');
  if (!auth.currentUser) throw new Error('Nisi prijavljen.');
  const token = await auth.currentUser.getIdToken();
  const kontrola = new AbortController();
  const odbrojavanje = setTimeout(() => kontrola.abort(), timeoutMs);
  try {
    const odgovor = await fetch(`${BACKEND_URL}${putanja}`, {
      method: metoda,
      headers: { Authorization: `Bearer ${token}` },
      signal: kontrola.signal
    });
    const tijelo = await odgovor.json().catch(() => null);
    if (!odgovor.ok) throw new Error(tijelo?.detail || `Greška ${odgovor.status}`);
    return tijelo;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Server predugo odgovara (Render se možda budi). Pokušaj ponovno.');
    throw e;
  } finally {
    clearTimeout(odbrojavanje);
  }
}

export const dohvatiWidget = () => pozovi('/widget/adresa');
export const novaAdresaWidgeta = () => pozovi('/widget/nova-adresa', 'POST');

// Nakon promjene prihoda / Biznis baze: osvježi widget (u pozadini, više promjena zaredom = jedan poziv).
let odgoda = null;
export const javiWidgetu = () => {
  if (!jeVlasnik(auth.currentUser)) return;
  clearTimeout(odgoda);
  odgoda = setTimeout(() => { pozovi('/widget/osvjezi', 'POST', 90000).catch(() => {}); }, 5000);
};

// tekst koji se zalijepi u Claude aplikaciju na iPhoneu (detaljan dizajn, da widget izgleda kao pravi Appleov)
export const tekstZaClaude = (adresa) => `Napravi mi VELIKI iPhone widget (large, 4x4) "Nagy Photos". Želim da izgleda premium, kao Appleovi widgeti (Fitness, Stocks, Weather), ne kao obična lista teksta.

PODACI
Widget svakih 30 minuta pročita ovaj Firestore dokument preko REST API-ja (običan GET, bez prijave i bez ključa):
${adresa}
Odgovor je JSON s poljem "fields"; vrijednosti su u stringValue, integerValue, doubleValue ili nullValue.

Polja:
- Zarada: mjesec, mjesecKljuc, zaradaMjesecTekst, zaradaMjesec, promjenaPosto (broj ili null), neplacenoMjesecTekst
- Biznis baza: biznisZaradenoDoSadaTekst, biznisZaradaMjesecTekst, biznisPosto (0-100)
- Galerije: galerijePreuzimanjaDanas, galerijePreglediDanas, galerijePreuzimanjaTjedan, galerijePreuzimanja7Dana (7 brojeva odvojenih zarezom, zadnji je danas), galerijeSrcaUkupno
- Zdravlje: korakaDanas, korakaPosto (0-100), sanSinoc, bodyBattery
- Kalendar: termin1Kada, termin1Naslov, termin2Kada, termin2Naslov, termin3Kada, termin3Naslov, terminaDanas
- Bilješke: biljeskePrikvacene, biljeskeZadnje, biljeskeAktivne
- Ostalo: azuriranoTekst, linkPrihodi, linkBiznis, linkGalerije, linkZdravlje, linkBiljeske

DIZAJN
Boje: pozadina tamni gradijent odozgo #1C1A17 prema #0E0E0F. Glavni naglasak zlatna #D6B67F. Tekst bijeli #F5F1EA, sporedni tekst #8E8A83. Zelena #7FD69B za rast, crvena #E07A6F za pad.
Font: sistemski SF Pro Rounded za brojke (tabular, veći i podebljani), SF Pro za tekst. Sporedne oznake sitne, VELIKIM slovima, s razmakom slova (kao u Appleovom Fitnessu).
Raspored (razmaci 14-16 pt, zaobljeni kutevi pločica 16 pt, pločice blago svjetlije od pozadine, npr. bijela 6% prozirnosti):

1. ZAGLAVLJE: lijevo mali zlatni krug s "N" i "Nagy Photos"; desno mjesec sitno sivo.

2. HERO (cijela širina): oznaka "ZARAĐENO"; ispod veliki broj zaradaMjesecTekst (oko 34 pt, bijelo); pokraj njega mala kapsula s ▲/▼ promjenaPosto% (zelena ili crvena; sakrij ako je null). Desno u istom redu PRSTEN napretka (kao Fitness ring) za biznisPosto u zlatnoj boji, u sredini prstena "biznisPosto%", ispod prstena sitno "Biznis". Ispod hera sitno sivo: "Neplaćeno neplacenoMjesecTekst".

3. DVIJE PLOČICE JEDNA DO DRUGE:
   - GALERIJE: oznaka "GALERIJE"; veliki broj galerijePreuzimanjaDanas i sitno "preuzimanja danas"; ispod MINI STUPČASTI GRAF od 7 stupića iz galerijePreuzimanja7Dana (zlatni, zaobljeni, zadnji stupić jači); sitno "👁 galerijePreglediDanas · ❤ galerijeSrcaUkupno".
   - KORACI: oznaka "KORACI"; veliki broj korakaDanas (s točkom za tisuće: 8.432); ispod tanka traka napretka korakaPosto (zelena); sitno "😴 sanSinoc · ⚡ bodyBattery".

4. PLOČICA "SLJEDEĆE" (cijela širina): do 3 reda termina; svaki red: lijevo zlatno vrijeme (termin1Kada), desno naslov (jedan redak, skraćen s ...). Ako nema termina: "Slobodan raspored ✨".

5. PODNOŽJE: lijevo "📌 " + biljeskePrikvacene (ako je prazno biljeskeZadnje), jedan redak, skraćeno; desno sitno sivo "azuriranoTekst".

DODIRI: hero otvara linkPrihodi, prsten linkBiznis, pločica Galerije linkGalerije, pločica Koraci linkZdravlje, podnožje linkBiljeske.

SREDNJI WIDGET (medium) napravi također: lijevo hero sa zaradom i kapsulom postotka, desno dvije male stavke jedna ispod druge (preuzimanja danas s mini grafom i koraci s trakom).

PRAVILA
- Prazna polja, null i 0 h ne prikazuj; nikad ne piši "null".
- Ako mjesecKljuc nije tekući mjesec, zaradu prikaži kao 0 €.
- Ako dohvat ne uspije, pokaži zadnje poznate brojke (bez poruke o grešci preko cijelog widgeta).
- Sve neka stane bez preklapanja; dugi tekst skrati s "...".
- Adresa je tajna: nemoj je prikazivati na widgetu, nemoj je spremati u memoriju i nemoj je slati nigdje drugdje.`;
