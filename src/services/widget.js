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

// tekst koji se zalijepi u Claude aplikaciju na iPhoneu
export const tekstZaClaude = (adresa) => `Napravi mi VELIKI iPhone widget (large) "Nagy Photos" koji pokazuje sve moje brojke na jednom mjestu.

Podaci: widget svakih 30 minuta pročita ovaj Firestore dokument preko REST API-ja (običan GET, bez prijave i bez ključa):
${adresa}

Odgovor je JSON s poljem "fields"; svaka vrijednost je u stringValue, integerValue, doubleValue ili nullValue. Polja:

Zarada: mjesec, mjesecKljuc (npr. "2026-12"), zaradaMjesecTekst, promjenaPosto (broj ili null), neplacenoMjesecTekst
Biznis baza: biznisZaradenoDoSadaTekst, biznisZaradaMjesecTekst, biznisSatiDoSada
Galerije: galerijePreuzimanjaDanas, galerijePreglediDanas, galerijePreuzimanjaUkupno, galerijeSrcaUkupno, galerijeAktivne, galerijaDanasNajvise (naziv ili prazno)
Zdravlje (Garmin): korakaDanas, sanSinoc (npr. "7 h 30 min" ili prazno), sanOcjena, bodyBattery
Kalendar: sljedeciTermin, sljedeciTerminKada (npr. "Sutra 14:00"), terminaTjedan
Bilješke: biljeskeAktivne, biljeskePrikvacene (naslovi odvojeni s " · " ili prazno), biljeskeZadnje (zadnja 3 naslova), biljeskeOtvorenihStavki
Ostalo: azuriranoTekst, linkPrihodi, linkBiznis, linkGalerije, linkZdravlje, linkBiljeske

Izgled (tamna pozadina #121212, zlatni naglasak #D6B67F, bijeli tekst, sitne sive oznake):
1. gore: "Nagy Photos" lijevo, mjesec desno
2. veliko: zaradaMjesecTekst ("Zarađeno"), uz to ▲/▼ promjenaPosto % (sakrij ako je null); sitno "Neplaćeno: neplacenoMjesecTekst"
3. red "Biznis baza: biznisZaradenoDoSadaTekst od biznisZaradaMjesecTekst"
4. četiri male pločice s ikonama (mreža 2x2):
   - Galerije: "⬇ galerijePreuzimanjaDanas danas · 👁 galerijePreglediDanas" (+ ❤ galerijeSrcaUkupno)
   - Koraci: korakaDanas (+ san i Body Battery sitno ispod)
   - Sljedeći termin: sljedeciTerminKada + sljedeciTermin
   - Bilješke: "📌" + biljeskePrikvacene (ako je prazno, biljeskeZadnje) i sitno "biljeskeAktivne aktivnih"
5. dolje sitno "Ažurirano azuriranoTekst"
Dodiri: zarada otvara linkPrihodi, Biznis baza linkBiznis, pločica Galerije linkGalerije, pločica Koraci linkZdravlje, pločica Bilješke linkBiljeske.

Pravila:
- ako mjesecKljuc nije tekući mjesec, zaradu prikaži kao 0 €
- prazna polja i null ne prikazuj (ne piši "null" ni "0 h")
- ako dohvat ne uspije, pokaži zadnje poznate brojke
- napravi i srednju verziju (medium) samo sa zaradom, galerijama danas i koracima

Adresa je tajna: nemoj je prikazivati na widgetu, nemoj je spremati u memoriju i nemoj je slati nigdje drugdje.`;
