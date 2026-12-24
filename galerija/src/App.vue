<template>
  <Skeleton v-if="stanje === 'ucitava'" />

  <Zaslon v-else-if="stanje === 'nema'" naslov="Galerija nije dostupna" tekst="Provjeri je li link potpun ili se javi fotografu." />

  <Zaslon v-else-if="stanje === 'greska'" naslov="Nešto nije u redu" :tekst="greskaTekst">
    <button type="button" class="gumb gumb-glavni" @click="pokreni">Pokušaj ponovno</button>
  </Zaslon>

  <PinZaslon v-else-if="stanje === 'pin'" :naziv="meta.naziv" :klijent="meta.klijent" :greska="pinGreska" :zauzet="pinZauzet" @posalji="provjeriPin" />

  <div v-else class="app">
    <!-- natpis na vrhu: oznaka na Instagramu -->
    <aside v-if="meta.instagram || meta.poruka" class="ig-traka">
      <Ikona ime="instagram" class="ig-ikona" />
      <p class="ig-tekst">
        {{ meta.poruka || zadanaPoruka }}
        <a v-if="meta.instagram" class="ig-veza" :href="`https://www.instagram.com/${meta.instagram}/`" target="_blank" rel="noopener noreferrer">@{{ meta.instagram }}</a>
      </p>
    </aside>

    <Hero
      :naslov="meta.naziv"
      :gornja="meta.klijent"
      :meta="heroMeta"
      :slika="meta.naslovnaUrl || ''"
      :boja="naslovnaBoja"
      :zakljucano="zakljucano"
      :preuzmi-tekst="`Preuzmi sve (${meta.brojFotki})`"
      @pogledaj="idiNaFotke"
      @preuzmi="preuzmiSve"
    />

    <p v-if="zakljucano" class="zakljucano-traka" role="status">
      <Ikona ime="lokot" />
      Preuzimanje će biti omogućeno nakon uplate. Fotografije možeš već sada pregledavati.
    </p>

    <main id="fotke" ref="fotkeOdjeljak" class="fotke">
      <div class="alatna" :class="{ zalijepljena }">
        <div class="alatna-unutra">
          <div v-if="trenutnaMapa" class="put" role="navigation" aria-label="Mapa">
            <button type="button" class="filtar natrag" @click="natragNaMape"><Ikona ime="lijevo" class="mala-ikona" />Sve mape</button>
            <span class="put-naziv"><Ikona ime="mapa" class="mala-ikona put-ikona" /><span class="put-tekst">{{ trenutnaMapa.n }}</span> <span class="broj">{{ prikazane.length }}</span></span>
          </div>
          <div v-else class="filtri" role="group" aria-label="Prikaz">
            <button type="button" class="filtar" :class="{ aktivan: !samoOmiljene && aktivnaMapa === 'sve' }" :aria-pressed="!samoOmiljene && aktivnaMapa === 'sve'" @click="odaberiMapu('sve')">
              <template v-if="uMapama"><Ikona ime="mapa" class="mala-ikona" />Mape <span class="broj">{{ mape.length }}</span></template>
              <template v-else>Sve <span class="broj">{{ meta.fotke.length }}</span></template>
            </button>
            <button
              v-if="brojVidea && brojVidea < meta.fotke.length"
              type="button"
              class="filtar"
              :class="{ aktivan: !samoOmiljene && aktivnaMapa === VIDEI }"
              :aria-pressed="!samoOmiljene && aktivnaMapa === VIDEI"
              @click="odaberiMapu(VIDEI)"
            ><Ikona ime="play" class="mala-ikona ikona-puna" />Videi <span class="broj">{{ brojVidea }}</span></button>
            <button type="button" class="filtar" :class="{ aktivan: samoOmiljene }" :aria-pressed="samoOmiljene" :disabled="!omiljene.size" @click="prikaziOmiljene">
              <Ikona ime="srce" class="mala-ikona" />Omiljene <span class="broj">{{ omiljene.size }}</span>
            </button>
          </div>
          <span class="razmak"></span>
          <button v-if="(trenutnaMapa || aktivnaMapa === VIDEI) && !samoOmiljene && prikazane.length" type="button" class="filtar filtar-preuzmi" @click="preuzmiMapu">
            <Ikona :ime="zakljucano ? 'lokot' : 'preuzmi'" class="mala-ikona" />Preuzmi<span class="samo-sirok">&nbsp;{{ aktivnaMapa === VIDEI ? 'videe' : 'mapu' }}</span>
          </button>
          <template v-else>
            <span class="savjet-odabira savjet-dodir">Drži fotografiju za odabir</span>
            <span class="savjet-odabira savjet-mis">Kvačica u kutu fotografije za odabir</span>
          </template>
        </div>
      </div>

      <Mape v-if="naPocetnoj" :kartice="karticeMapa" :urlovi="urlovi" @otvori="odaberiMapu" @vidljivo="zatraziThumbove" />
      <h2 v-if="naPocetnoj && slobodne.length" class="ostale-naslov">Ostale fotografije <span class="broj">{{ slobodne.length }}</span></h2>

      <Mreza
        v-if="!naPocetnoj || slobodne.length"
        :stavke="stavkeMreze"
        :urlovi="urlovi"
        :odabrane="odabrane"
        :omiljene="omiljene"
        :nacin-odabira="nacinOdabira"
        @otvori="otvoriSvjetlosnik"
        @odaberi="prebaciOdabranu"
        @srce="prebaciSrce"
        @vidljivo="zatraziThumbove"
        @greska-slike="(id) => osvjeziUrl(id, 't')"
      />
    </main>

    <Ocjena :token="token" />

    <footer class="podnozje">
      <p class="marka">{{ marka }}</p>
      <p class="mala-napomena">
        Fotografije su privatne i namijenjene tebi.
        <template v-if="meta.instagram"> Ako ih objavljuješ, označi <a :href="`https://www.instagram.com/${meta.instagram}/`" target="_blank" rel="noopener noreferrer">@{{ meta.instagram }}</a>.</template>
      </p>
    </footer>

    <!-- traka odabira -->
    <Transition name="traka">
      <div v-if="nacinOdabira" class="odabir-traka" role="region" aria-label="Odabrane fotografije">
        <button type="button" class="odabir-x" aria-label="Poništi odabir" @click="ocistiOdabir"><Ikona ime="zatvori" /></button>
        <span class="odabir-broj">{{ odabrane.size }} odabrano</span>
        <button type="button" class="gumb odabir-gumb" @click="odaberiSve">Sve</button>
        <button type="button" class="gumb gumb-glavni odabir-gumb" @click="preuzmiOdabrane">
          <Ikona :ime="zakljucano ? 'lokot' : 'preuzmi'" />Preuzmi<span class="samo-sirok">&nbsp;odabrane</span>
        </button>
      </div>
    </Transition>

    <Svjetlosnik
      v-if="otvoreniIndex !== null"
      :stavke="prikazane"
      :pocetni-index="otvoreniIndex"
      :urlovi="urlovi"
      :omiljene="omiljene"
      :zakljucano="zakljucano"
      :dohvati-video="(id) => dohvatiVideo(token, id).then((o) => o.url)"
      @zatvori="otvoreniIndex = null"
      @srce="prebaciSrce"
      @preuzmi="preuzmiIzSvjetlosnika"
      @pogled="naPogled"
      @treba-m="(ids) => zatraziSlike(ids, 'm')"
      @greska-slike="(id, v) => osvjeziUrl(id, v)"
    />

    <SpremiZip v-if="zipFotke" :token="token" :fotke="zipFotke" :naziv="meta.naziv" @zatvori="zipFotke = null" />
    <SpremiUMapu v-if="mapa" :token="token" :fotke="mapa.fotke" :dir="mapa.dir" :naziv="meta.naziv" @zatvori="mapa = null" />
    <SpremiUGaleriju v-if="spremanje" :token="token" :fotke="spremanje.fotke" @zatvori="spremanje = null" @kao-zip="prebaciNaPojedinacno" />

    <Transition name="poruka">
      <div v-if="poruka" class="poruka" role="status">{{ poruka }}</div>
    </Transition>
  </div>
</template>

<script setup>
// Klijentska galerija: otvara se preko osobnog linka /g/<token>. Ništa drugo na ovoj stranici ne postoji.
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue';
import Zaslon from './components/Zaslon.vue';
import Skeleton from './components/Skeleton.vue';
import PinZaslon from './components/PinZaslon.vue';
import Hero from './components/Hero.vue';
import Mreza from './components/Mreza.vue';
import Svjetlosnik from './components/Svjetlosnik.vue';
import SpremiUGaleriju from './components/SpremiUGaleriju.vue';
import Mape from './components/Mape.vue';
import SpremiUMapu from './components/SpremiUMapu.vue';
import SpremiZip from './components/SpremiZip.vue';
import { jeZaGaleriju, mozeSpremitiUGaleriju } from './mobilno.js';
import Ikona from './components/Ikona.vue';
import Ocjena from './components/Ocjena.vue';
import { ucitajGaleriju, posaljiPin, dohvatiSlike, dohvatiPreuzimanje, dohvatiVideo, zabiljeziPogled, zabiljeziSrce, spremiPristup } from './api.js';

const marka = import.meta.env.VITE_MARKA || 'Nagy Photos';
const zadanaPoruka = 'Ako objavljujete fotografije, molim vas da me označite na Instagramu. Puno ljudi će ih vidjeti, a ne znaju od koga su.';

const token = (location.pathname.match(/^\/g\/([A-Za-z0-9_-]{16,64})\/?$/) || [])[1] || '';
const oznakaLinka = new URLSearchParams(location.search).get('k') || '';
const mapaIzLinka = new URLSearchParams(location.search).get('mapa') || '';   // link na točno jednu mapu (npr. "Dan 2")

const stanje = ref(token ? 'ucitava' : 'nema'); // ucitava | nema | greska | pin | spremno
const greskaTekst = ref('');
const meta = ref(null);
const urlovi = reactive({});
const pinGreska = ref('');
const pinZauzet = ref(false);

const samoOmiljene = ref(false);
const aktivnaMapa = ref('sve'); // 'sve' | id mape
const odabrane = ref(new Set());
const nacinOdabira = computed(() => odabrane.value.size > 0); // odabir traje dok je išta označeno
const omiljene = ref(new Set());
const otvoreniIndex = ref(null);
const spremanje = ref(null);
const poruka = ref('');
const zalijepljena = ref(false);
const fotkeOdjeljak = ref(null);

let porukaTimer = null;
const javi = (tekst) => {
  poruka.value = tekst;
  clearTimeout(porukaTimer);
  porukaTimer = setTimeout(() => { poruka.value = ''; }, 4200);
};

// ---------- učitavanje
const pokreni = async () => {
  if (!token) { stanje.value = 'nema'; return; }
  stanje.value = 'ucitava';
  try {
    const o = await ucitajGaleriju(token, oznakaLinka);
    meta.value = o;
    if (o.trebaPin) { stanje.value = 'pin'; return; }
    prihvati(o);
  } catch (e) {
    if (e.status === 404) stanje.value = 'nema';
    else { stanje.value = 'greska'; greskaTekst.value = e.status === 0 ? 'Nema veze sa serverom. Provjeri internet i pokušaj ponovno.' : e.message; }
  }
};

const prihvati = (o) => {
  meta.value = o;
  Object.entries(o.urlovi || {}).forEach(([id, u]) => { urlovi[id] = { ...(urlovi[id] || {}), t: u }; });
  citajOmiljene();
  stanje.value = 'spremno';
  const izLinka = (o.mape || []).some((m) => m.id === mapaIzLinka);
  if (izLinka) aktivnaMapa.value = mapaIzLinka;
  postaviAdresu();   // ?k=ime se ne kopira dalje, ?mapa= ostaje
  // osvježavanje stranice: vrati na mjesto gdje je bio; inače link na mapu ide odmah na fotke
  // (bez glatkog pomicanja, koje prekine slaganje mreže)
  if (!vratiPomak() && izLinka) setTimeout(() => fotkeOdjeljak.value?.scrollIntoView({ block: 'start' }), 300);
  document.title = `${o.naziv} · ${marka}`;
  zatraziNaslovniceMapa();
};

// ---------- mjesto na stranici kod osvježavanja (preglednik ga sam ne vrati jer se galerija učitava naknadno)
const kljucPomaka = () => `g-pomak:${location.pathname}${location.search}`;
let pomakOkvir = 0;
const zapamtiPomak = () => {
  if (pomakOkvir) return;
  pomakOkvir = requestAnimationFrame(() => {
    pomakOkvir = 0;
    if (stanje.value !== 'spremno') return;
    try { sessionStorage.setItem(kljucPomaka(), String(Math.round(window.scrollY))); } catch { /* ništa */ }
  });
};
const vratiPomak = () => {
  let cilj = 0;
  try { cilj = Number(sessionStorage.getItem(kljucPomaka())) || 0; } catch { /* ništa */ }
  if (cilj < 50) return false;
  let pokusaja = 0;
  // mreža se slaže tek nakon učitavanja: čekaj da stranica bude dovoljno duga
  const probaj = () => {
    pokusaja += 1;
    const dovoljno = document.documentElement.scrollHeight >= cilj + window.innerHeight - 4;
    if (dovoljno || pokusaja >= 20) window.scrollTo({ top: cilj, behavior: 'instant' });
    else setTimeout(probaj, 100);
  };
  setTimeout(probaj, 60);
  return true;
};

const provjeriPin = async (pin) => {
  pinZauzet.value = true;
  pinGreska.value = '';
  try {
    const o = await posaljiPin(token, pin);
    if (o.pristup) spremiPristup(token, o.pristup);
    await pokreni();
  } catch (e) {
    pinGreska.value = e.status === 429 ? 'Previše pokušaja. Pričekaj nekoliko minuta.' : (e.status === 401 ? 'Neispravan PIN.' : e.message);
  } finally {
    pinZauzet.value = false;
  }
};

// ---------- linkovi slika (traže se u paketima dok se skrola)
const trazeno = new Set();
let red = { t: new Set(), m: new Set() };
let odgoda = null;

const zatraziSlike = (ids, v = 't') => {
  ids.forEach((id) => {
    const kljuc = `${v}:${id}`;
    if (!(urlovi[id] && urlovi[id][v]) && !trazeno.has(kljuc)) { trazeno.add(kljuc); red[v].add(id); }
  });
  if (!odgoda) odgoda = setTimeout(isprazniRed, 60);
};
const zatraziThumbove = (ids) => zatraziSlike(ids, 't');

const isprazniRed = async () => {
  odgoda = null;
  const trenutni = red;
  red = { t: new Set(), m: new Set() };
  for (const v of ['t', 'm']) {
    const sve = [...trenutni[v]];
    for (let i = 0; i < sve.length; i += 60) {
      const paket = sve.slice(i, i + 60);
      try {
        const o = await dohvatiSlike(token, paket, v);
        Object.entries(o.urlovi || {}).forEach(([id, u]) => { urlovi[id] = { ...(urlovi[id] || {}), [v]: u }; });
      } catch (e) {
        if (e.status === 401) { await pokreni(); return; }   // dozvola je istekla: ponovno PIN
        paket.forEach((id) => trazeno.delete(`${v}:${id}`));
      }
    }
  }
};

const osvjeziUrl = (id, v) => {
  trazeno.delete(`${v}:${id}`);
  if (urlovi[id]) urlovi[id] = { ...urlovi[id], [v]: undefined };
  zatraziSlike([id], v);
};

// ---------- prikaz
const heroMeta = computed(() => {
  const dijelovi = [];
  if (meta.value.datum) {
    const d = new Date(`${meta.value.datum.slice(0, 10)}T12:00:00`);
    if (!Number.isNaN(d.getTime())) dijelovi.push(d.toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' }));
  }
  const videa = brojVidea.value;
  const fotki = meta.value.brojFotki - videa;
  if (fotki) dijelovi.push(`${fotki} fotografija`);
  if (videa) dijelovi.push(`${videa} ${videa === 1 ? 'video' : 'videa'}`);
  return dijelovi.join('  ·  ');
});
const naslovnaBoja = computed(() => (meta.value.fotke.find((f) => f.i === meta.value.naslovnaId) || {}).c || '');
const zakljucano = computed(() => meta.value?.preuzimanje === 'zakljucano');
// ---------- mape ("Dan 1", "Finale"...)
const mape = computed(() => meta.value?.mape || []);
const VIDEI = '_video';   // posebni filtar "Videi" (nije prava mapa)
const brojVidea = computed(() => (meta.value?.fotke || []).filter((f) => f.t === 'video').length);
const trenutnaMapa = computed(() => mape.value.find((m) => m.id === aktivnaMapa.value) || null);
const brojPoMapi = computed(() => {
  const b = {};
  meta.value.fotke.forEach((f) => { if (f.a) b[f.a] = (b[f.a] || 0) + 1; });
  return b;
});
// Mape se prikazuju kao mape na računalu: na početku ikone mapa (+ fotke bez mape), klik ulazi u mapu.
const uMapama = computed(() => mape.value.length > 0);
const naPocetnoj = computed(() => uMapama.value && aktivnaMapa.value === 'sve' && !samoOmiljene.value);
const karticeMapa = computed(() => mape.value.map((m) => ({ id: m.id, n: m.n, fotke: meta.value.fotke.filter((f) => f.a === m.id) })));
const slobodne = computed(() => {
  const poznate = new Set(mape.value.map((m) => m.id));
  return meta.value.fotke.filter((f) => !poznate.has(f.a));
});
const prikazane = computed(() => {
  if (samoOmiljene.value) return meta.value.fotke.filter((f) => omiljene.value.has(f.i));
  if (trenutnaMapa.value) return meta.value.fotke.filter((f) => f.a === trenutnaMapa.value.id);
  if (aktivnaMapa.value === VIDEI) return meta.value.fotke.filter((f) => f.t === 'video');
  return uMapama.value ? slobodne.value : meta.value.fotke;
});
const stavkeMreze = computed(() => prikazane.value);

// naslovnice mapa (prve 3 sličice svake mape) traže se odmah
const zatraziNaslovniceMapa = () => {
  const ids = karticeMapa.value.flatMap((k) => k.fotke.slice(0, 3).map((f) => f.i));
  if (ids.length) zatraziSlike(ids, 't');
};

const postaviAdresu = () => {
  const upit = trenutnaMapa.value ? `?mapa=${encodeURIComponent(trenutnaMapa.value.id)}` : '';
  try { history.replaceState(null, '', location.pathname + upit); } catch { /* ništa */ }
};

const odaberiMapu = (id) => {
  const ulaz = aktivnaMapa.value === 'sve' && mape.value.some((m) => m.id === id);
  samoOmiljene.value = false;
  aktivnaMapa.value = id;
  ocistiOdabir();
  if (ulaz) {
    // ulazak u mapu ide u povijest preglednika: tipka/gesta "natrag" na mobitelu vraća na mape
    try { history.pushState({ mapaUlaz: true }, '', `${location.pathname}?mapa=${encodeURIComponent(id)}`); } catch { postaviAdresu(); }
    setTimeout(() => fotkeOdjeljak.value?.scrollIntoView({ block: 'start' }), 30);
  } else {
    postaviAdresu();
    if (zalijepljena.value) idiNaFotke();
  }
};

const natragNaMape = () => {
  if (history.state && history.state.mapaUlaz) { history.back(); return; }
  odaberiMapu('sve');
  setTimeout(() => fotkeOdjeljak.value?.scrollIntoView({ block: 'start' }), 30);
};

const naPovijest = () => {
  const id = new URLSearchParams(location.search).get('mapa') || '';
  aktivnaMapa.value = mape.value.some((m) => m.id === id) ? id : 'sve';
  samoOmiljene.value = false;
  otvoreniIndex.value = null;
  ocistiOdabir();
  setTimeout(() => fotkeOdjeljak.value?.scrollIntoView({ block: 'start' }), 30);
};

const prikaziOmiljene = () => {
  aktivnaMapa.value = 'sve';
  samoOmiljene.value = true;
  ocistiOdabir();
  postaviAdresu();
};

const idiNaFotke = () => fotkeOdjeljak.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });

// ---------- omiljene (pamte se samo na ovom uređaju)
const kljucOmiljenih = `g-omiljene-${token}`;
const citajOmiljene = () => {
  try {
    const sacuvano = JSON.parse(localStorage.getItem(kljucOmiljenih) || '[]');
    const postojece = new Set(meta.value.fotke.map((f) => f.i));
    omiljene.value = new Set(sacuvano.filter((i) => postojece.has(i)));
  } catch { omiljene.value = new Set(); }
  posaljiNeprijavljenaSrca();
};

// Srca se javljaju fotografu (samo broj po fotki, bez imena). Pamti se što je već javljeno,
// pa se i srca stavljena prije ove mogućnosti jednom pošalju.
const kljucJavljenih = () => `${kljucOmiljenih}:javljeno`;
const citajJavljena = () => { try { return new Set(JSON.parse(localStorage.getItem(kljucJavljenih()) || '[]')); } catch { return new Set(); } };
const spremiJavljena = (s) => { try { localStorage.setItem(kljucJavljenih(), JSON.stringify([...s])); } catch { /* ništa */ } };
const javiSrce = async (id, srce) => {
  try {
    await zabiljeziSrce(token, id, srce);
    const j = citajJavljena();
    if (srce) j.add(id); else j.delete(id);
    spremiJavljena(j);
  } catch { /* nije bitno za klijenta */ }
};
const posaljiNeprijavljenaSrca = () => {
  const j = citajJavljena();
  [...omiljene.value].filter((id) => !j.has(id)).slice(0, 100).forEach((id) => javiSrce(id, true));
};
const prebaciSrce = (id) => {
  const novi = new Set(omiljene.value);
  if (!novi.delete(id)) novi.add(id);
  omiljene.value = novi;
  if (!novi.size) samoOmiljene.value = false;
  try { localStorage.setItem(kljucOmiljenih, JSON.stringify([...novi])); } catch { /* ništa */ }
  javiSrce(id, novi.has(id));
};

// ---------- odabir
let sidroOdabira = null; // zadnja označena fotka: od nje počinje Shift+klik raspon
const prebaciOdabranu = (id, raspon = false) => {
  const novi = new Set(odabrane.value);
  const lista = prikazane.value;
  if (raspon && sidroOdabira && sidroOdabira !== id) {
    const a = lista.findIndex((f) => f.i === sidroOdabira);
    const b = lista.findIndex((f) => f.i === id);
    if (a >= 0 && b >= 0) {
      for (let k = Math.min(a, b); k <= Math.max(a, b); k++) novi.add(lista[k].i);
      odabrane.value = novi;
      sidroOdabira = id;
      return;
    }
  }
  if (novi.delete(id)) { if (!novi.size) sidroOdabira = null; } else { novi.add(id); sidroOdabira = id; }
  odabrane.value = novi;
};
const ocistiOdabir = () => { odabrane.value = new Set(); sidroOdabira = null; };
const odaberiSve = () => { odabrane.value = new Set(prikazane.value.map((f) => f.i)); };

// Esc poništava odabir, Ctrl/Cmd+A označava sve (samo dok je odabir započet i ništa drugo nije otvoreno)
const tipkaOdabira = (e) => {
  if (!nacinOdabira.value || otvoreniIndex.value !== null || mapa.value || zipFotke.value || spremanje.value) return;
  if (e.key === 'Escape') { ocistiOdabir(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); odaberiSve(); }
};

// ---------- svjetlosnik
const otvoriSvjetlosnik = (id) => {
  const i = prikazane.value.findIndex((f) => f.i === id);
  if (i >= 0) otvoreniIndex.value = i;
};

// ---------- pregledi fotki (svaka se šalje jednom po posjetu; greške se ignoriraju)
const poslaniPogledi = new Set();
const naPogled = (id) => {
  if (poslaniPogledi.has(id)) return;
  poslaniPogledi.add(id);
  zabiljeziPogled(token, id).catch(() => {});
};

// ---------- preuzimanje
const provjeriDozvoluPreuzimanja = () => {
  if (zakljucano.value) { javi('Preuzimanje će biti omogućeno nakon uplate.'); return false; }
  return true;
};

const preuzmiJednu = async (id) => {
  if (!provjeriDozvoluPreuzimanja()) return;
  try {
    const o = await dohvatiPreuzimanje(token, id);
    const a = document.createElement('a');
    a.href = o.url;
    a.download = '';
    document.body.appendChild(a);
    a.click();
    a.remove();
    javi('Preuzimanje je počelo.');
  } catch (e) {
    javi(e.status === 403 ? 'Preuzimanje će biti omogućeno nakon uplate.' : (e.message || 'Preuzimanje nije uspjelo.'));
  }
};

// Otvorena fotka: na mobitelu ide u galeriju (Fotografije) kao i kod odabira, na računalu kao datoteka
const preuzmiIzSvjetlosnika = (id) => {
  if (!provjeriDozvoluPreuzimanja()) return;
  const f = meta.value.fotke.find((x) => x.i === id);
  if (f && zaGaleriju([f])) { spremanje.value = { fotke: [f] }; return; }
  preuzmiJednu(id);
};

// Mobitel: obične slike (do 350 odjednom) idu izravno u galeriju preko izbornika za dijeljenje
const MAX_U_GALERIJU = 350;
const zaGaleriju = (fotke) => (
  fotke.length > 0 && fotke.length <= MAX_U_GALERIJU && fotke.every(jeZaGaleriju) && mozeSpremitiUGaleriju()
);

// Nigdje se više ne slaže ZIP: ni na serveru ni u pregledniku. Fotke idu u galeriju mobitela, u odabranu mapu
// (Chrome/Edge) ili kao obične datoteke jedna po jedna.
const prebaciNaPojedinacno = () => {
  const fotke = spremanje.value ? spremanje.value.fotke : [];
  spremanje.value = null;
  preuzmiNekoliko(fotke);
};

// Računalo: "Preuzmi sve" pita za mapu i upisuje fotke izravno u nju (Chrome/Edge),
// a manji odabir (do 30 fotki) se samo preuzme kao obične datoteke.
const jeDodirni = () => { try { return window.matchMedia('(pointer: coarse)').matches; } catch { return false; } };
const mozeUMapu = () => !jeDodirni() && typeof window.showDirectoryPicker === 'function';
const MAX_POJEDINACNO = 30;       // do toliko odabranih fotki preuzima se pojedinačno (bez pitanja za mapu)
const MAX_POJEDINACNO_SVE = 350;  // preglednici bez odabira mape: do toliko fotki jednu po jednu

const mapa = ref(null);
// Safari/Firefox na računalu: sve u jedan ZIP koji se slaže u hodu (vidi SpremiZip.vue)
const zipFotke = ref(null);
const mozeZip = () => !jeDodirni() && 'serviceWorker' in navigator && window.isSecureContext;

// birač mape mora se otvoriti izravno iz klika, zato se zove prije bilo čega asinkronog
const spremiUMapu = async (fotke) => {
  let dir;
  try {
    dir = await window.showDirectoryPicker({ id: 'galerija-preuzimanje', mode: 'readwrite', startIn: 'downloads' });
  } catch (e) {
    if (!(e && e.name === 'AbortError')) javi('Preglednik nije dopustio odabir mape. Pokušaj ponovno.');
    return;
  }
  mapa.value = { fotke, dir };
};

let preuzimaNekoliko = false;
const spavaj = (ms) => new Promise((r) => setTimeout(r, ms));
const preuzmiNekoliko = async (fotke) => {
  if (preuzimaNekoliko) return;
  preuzimaNekoliko = true;
  let n = 0;
  try {
    for (const f of fotke) {
      const o = await dohvatiPreuzimanje(token, f.i);
      const a = document.createElement('a');
      a.href = o.url;
      a.download = '';
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      n += 1;
      javi(`Preuzimam ${n} od ${fotke.length}...`);
      await spavaj(450);
    }
    javi(`Preuzimanje je počelo (${n} fotografija). Fotografije su u mapi Preuzimanja.`);
  } catch (e) {
    javi(e.status === 403 ? 'Preuzimanje će biti omogućeno nakon uplate.' : `Preuzimanje je prekinuto nakon ${n} fotografija. Pokušaj ponovno.`);
  } finally {
    preuzimaNekoliko = false;
  }
};

const preuzmiSve = (fotke = meta.value.fotke) => {
  if (!provjeriDozvoluPreuzimanja()) return;
  if (zaGaleriju(fotke)) { spremanje.value = { fotke }; return; }
  if (mozeUMapu()) { spremiUMapu(fotke); return; }
  if (mozeZip()) { zipFotke.value = fotke; return; }
  // RAW na mobitelu i preglednici bez ičega od navedenog: fotke se skidaju jedna po jedna
  if (fotke.length <= MAX_POJEDINACNO_SVE) { preuzmiNekoliko(fotke); return; }
  javi(`Odjednom se može preuzeti najviše ${MAX_POJEDINACNO_SVE} fotografija. Odaberi manje fotografija.`);
};

const preuzmiMapu = () => preuzmiSve(prikazane.value);

const preuzmiOdabrane = () => {
  if (!provjeriDozvoluPreuzimanja()) return;
  const fotke = meta.value.fotke.filter((f) => odabrane.value.has(f.i));
  if (zaGaleriju(fotke)) { spremanje.value = { fotke }; return; }
  // jedna fotka: izravno u originalnoj kvaliteti
  if (fotke.length === 1) { preuzmiJednu(fotke[0].i); return; }
  if (!jeDodirni() && fotke.length <= MAX_POJEDINACNO) { preuzmiNekoliko(fotke); return; }
  if (mozeUMapu()) { spremiUMapu(fotke); return; }
  if (mozeZip()) { zipFotke.value = fotke; return; }
  if (fotke.length <= MAX_POJEDINACNO_SVE) { preuzmiNekoliko(fotke); return; }
  javi(`Odjednom se može preuzeti najviše ${MAX_POJEDINACNO_SVE} fotografija. Odaberi manje fotografija.`);
};

// ---------- ljepljiva alatna traka
let promatracAlatne = null;
const postaviPromatraca = () => {
  const el = document.querySelector('.alatna');
  if (!el || !('IntersectionObserver' in window)) return;
  promatracAlatne = new IntersectionObserver(([u]) => { zalijepljena.value = u.intersectionRatio < 1; }, { threshold: [1], rootMargin: '-1px 0px 0px 0px' });
  promatracAlatne.observe(el);
};

onMounted(async () => {
  window.addEventListener('keydown', tipkaOdabira);
  window.addEventListener('popstate', naPovijest);
  window.addEventListener('scroll', zapamtiPomak, { passive: true });
  try { history.scrollRestoration = 'manual'; } catch { /* ništa */ }
  await pokreni();
  setTimeout(postaviPromatraca, 50);
  // jednom na dodirnom uređaju: kratka uputa kako se odabire više fotografija
  try {
    if (stanje.value === 'spremno' && jeDodirni() && !localStorage.getItem('g-savjet-odabir')) {
      localStorage.setItem('g-savjet-odabir', '1');
      setTimeout(() => javi('Drži prst na fotografiji za odabir više fotografija.'), 2500);
    }
  } catch { /* ništa */ }
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', tipkaOdabira);
  window.removeEventListener('popstate', naPovijest);
  window.removeEventListener('scroll', zapamtiPomak);
  promatracAlatne?.disconnect();
  clearTimeout(porukaTimer);
  clearTimeout(odgoda);
});
</script>

<style scoped>
.app {
  min-height: 100vh;
  background: var(--bg);
}

.ig-traka {
  position: relative;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: calc(11px + env(safe-area-inset-top, 0px)) 18px 11px;
  background: linear-gradient(90deg, #1c1810, #251e12 50%, #1c1810);
  border-bottom: 1px solid rgba(214, 182, 127, 0.25);
  text-align: left;
}

.ig-ikona {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  color: var(--akcent);
}

.ig-tekst {
  margin: 0;
  max-width: 760px;
  color: #e9dfcb;
  font-size: 0.86rem;
  line-height: 1.45;
}

.ig-veza {
  margin-left: 6px;
  color: var(--akcent);
  font-weight: 500;
  white-space: nowrap;
  text-decoration: none;
  border-bottom: 1px solid rgba(214, 182, 127, 0.5);
}

.zakljucano-traka {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin: 0;
  padding: 14px 18px;
  background: var(--bg-2);
  border-bottom: 1px solid var(--linija);
  color: var(--tekst-2);
  font-size: 0.9rem;
  text-align: center;
}

.zakljucano-traka svg {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  color: var(--akcent);
}

.fotke {
  max-width: 1800px;
  margin: 0 auto;
  padding: 0 0 40px;
  scroll-margin-top: 0;
}

.alatna {
  position: sticky;
  top: -1px;
  z-index: 20;
  padding: 0 10px;
  transition: background-color 0.25s, border-color 0.25s, backdrop-filter 0.25s;
  border-bottom: 1px solid transparent;
}

.alatna.zalijepljena {
  background: rgba(12, 12, 14, 0.82);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  backdrop-filter: blur(16px) saturate(140%);
  border-bottom-color: var(--linija);
}

.alatna-unutra {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 1800px;
  margin: 0 auto;
  padding: 14px 8px;
}

.razmak {
  flex: 1;
}

.filtri {
  display: flex;
  gap: 8px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}

.filtri::-webkit-scrollbar {
  display: none;
}

.filtar {
  flex: none;
  white-space: nowrap;
}

.filtar-preuzmi {
  border-color: rgba(214, 182, 127, 0.45);
  color: var(--akcent);
}

.filtar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 16px;
  border: 1px solid var(--linija);
  border-radius: 999px;
  background: transparent;
  color: var(--tekst-2);
  font-size: 0.85rem;
  font-weight: 500;
  transition: background-color 0.2s, color 0.2s, border-color 0.2s;
}

.filtar:hover:not(:disabled) {
  border-color: rgba(255, 255, 255, 0.3);
  color: var(--tekst);
}

.filtar:disabled {
  opacity: 0.4;
  cursor: default;
}

.filtar.aktivan,
.filtar.aktivan:hover:not(:disabled) {
  background: var(--tekst);
  border-color: var(--tekst);
  color: #111;
}

.filtar .broj {
  opacity: 0.6;
  font-variant-numeric: tabular-nums;
}

.mala-ikona {
  width: 16px;
  height: 16px;
}

.podnozje {
  padding: 40px 24px calc(60px + env(safe-area-inset-bottom, 0px));
  text-align: center;
  border-top: 1px solid var(--linija);
}

.marka {
  margin: 0;
  font-family: var(--font-naslov);
  font-size: 1.6rem;
  font-weight: 500;
  letter-spacing: 0.04em;
}

.mala-napomena {
  margin: 8px auto 0;
  max-width: 460px;
  color: var(--tekst-3);
  font-size: 0.84rem;
}

.mala-napomena a {
  color: var(--akcent);
}

.odabir-traka {
  position: fixed;
  left: 50%;
  bottom: calc(18px + env(safe-area-inset-bottom, 0px));
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 8px 8px 8px;
  border: 1px solid var(--linija);
  border-radius: 999px;
  background: rgba(24, 24, 28, 0.9);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
  transform: translateX(-50%);
  white-space: nowrap;
}

.odabir-x {
  flex: none;
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  color: var(--tekst);
}

.odabir-x svg {
  width: 20px;
  height: 20px;
}

.odabir-broj {
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
}

.odabir-gumb {
  min-height: 42px;
  padding: 0 18px;
}

.savjet-odabira {
  color: var(--tekst-3);
  font-size: 0.82rem;
  white-space: nowrap;
}

/* miš: kvačica u kutu; dodir: dugi pritisak */
.savjet-dodir {
  display: none;
}

@media (hover: none) {
  .savjet-mis {
    display: none;
  }

  .savjet-dodir {
    display: inline;
  }
}

@media (max-width: 520px) {
  .savjet-odabira {
    display: none !important;
  }
}

.poruka {
  position: fixed;
  left: 50%;
  bottom: calc(24px + env(safe-area-inset-bottom, 0px));
  z-index: 200;
  max-width: calc(100vw - 32px);
  padding: 12px 20px;
  border: 1px solid var(--linija);
  border-radius: 999px;
  background: rgba(30, 30, 34, 0.95);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  font-size: 0.9rem;
  text-align: center;
  transform: translateX(-50%);
}

.traka-enter-active,
.traka-leave-active,
.poruka-enter-active,
.poruka-leave-active {
  transition: opacity 0.25s, transform 0.3s var(--ease);
}

.traka-enter-from,
.traka-leave-to,
.poruka-enter-from,
.poruka-leave-to {
  opacity: 0;
  transform: translate(-50%, 14px);
}

@media (max-width: 600px) {
  .ig-traka {
    align-items: flex-start;
    padding-left: 16px;
    padding-right: 16px;
  }

  .ig-ikona {
    margin-top: 2px;
  }

  .alatna {
    padding: 0 4px;
  }

  .filtar {
    padding: 0 13px;
  }

  .odabir-traka {
    box-sizing: border-box;
    width: calc(100vw - 24px);
    max-width: 420px;
    justify-content: space-between;
    gap: 6px;
    padding: 6px;
  }

  .odabir-broj {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 0.85rem;
  }

  .odabir-gumb {
    flex: 0 0 auto;
    min-height: 44px;
    padding: 0 14px;
    font-size: 0.88rem;
  }

  .samo-sirok {
    display: none;
  }
}

.ikona-puna { fill: currentColor; stroke: none; }

.put {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.natrag { flex: none; padding-left: 10px; }

.put-naziv {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--tekst);
}

.put-ikona { flex: none; color: var(--akcent); }
.put-tekst { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.put-naziv .broj, .ostale-naslov .broj { opacity: 0.5; font-weight: 500; font-size: 0.85rem; font-variant-numeric: tabular-nums; }

.ostale-naslov {
  margin: 4px 0 0;
  padding: 0 18px 10px;
  font-family: var(--font-naslov);
  font-size: 1.5rem;
  font-weight: 500;
  color: var(--tekst);
}
</style>
