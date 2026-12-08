<template>
  <div class="pozadina" role="dialog" aria-modal="true" aria-label="Preuzimanje svih fotografija" @mousedown.self="zatvori">
    <div class="kartica">
      <button type="button" class="x" aria-label="Zatvori" @click="zatvori"><Ikona ime="zatvori" /></button>

      <template v-if="faza === 'nepodrzano'">
        <h2 class="naslov">Otvori u Chromeu</h2>
        <p class="tekst">
          Ovaj preglednik ne može preuzeti sve fotografije odjednom. Otvori ovu galeriju u <b>Chromeu</b> ili <b>Edgeu</b>
          i stisni <b>Preuzmi sve</b>: sve fotografije spremit će se u jednu mapu.
        </p>
        <button type="button" class="gumb gumb-glavni" @click="kopirajLink">{{ kopirano ? 'Link je kopiran ✓' : 'Kopiraj link galerije' }}</button>
      </template>

      <template v-else-if="faza === 'greska'">
        <h2 class="naslov">Preuzimanje nije uspjelo</h2>
        <p class="tekst">{{ poruka }}</p>
        <button type="button" class="gumb gumb-glavni" @click="ponovi">Pokušaj ponovno</button>
      </template>

      <template v-else-if="faza === 'gotovo'">
        <div class="kvacica"><Ikona ime="kvacica" /></div>
        <h2 class="naslov">Preuzeto</h2>
        <p class="tekst">
          Datoteka <b>{{ imeZipa }}</b> je u mapi Preuzimanja. Dvoklikni je i dobit ćeš jednu mapu sa svim
          fotografijama ({{ fotke.length }}).
        </p>
        <button type="button" class="gumb gumb-glavni" @click="zatvori">Zatvori</button>
      </template>

      <template v-else>
        <div class="kolo" role="status" aria-label="Preuzimanje"></div>
        <h2 class="naslov">Preuzimam sve</h2>
        <p class="tekst">
          Fotografije se u punoj kvaliteti slažu u jednu datoteku <b>{{ imeZipa }}</b>.
          Ostavi ovu stranicu otvorenom dok ne završi.
        </p>
        <div class="traka" role="progressbar" :aria-valuenow="Math.round(napredak * 100)" aria-valuemin="0" aria-valuemax="100">
          <div class="ispuna" :style="{ width: `${Math.max(4, napredak * 100)}%` }"></div>
        </div>
        <p class="mali">{{ faza === 'priprema' ? 'Pripremam...' : `${gotovo} od ${fotke.length} · ${Math.round(napredak * 100)}%` }}</p>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, onBeforeUnmount } from 'vue';
import Ikona from './Ikona.vue';
import { dohvatiPreuzimanje } from '../api.js';
import { jedinstvenoIme } from '../zip.js';
import { zipTok, trebaZip64 } from '../zipTok.js';

// "Preuzmi sve" za preglednike bez odabira mape (Safari, Firefox na računalu): jedan ZIP koji se slaže u hodu.
// Fotke idu izravno iz pohrane u preglednik; server samo izda link za svaku (isto kao do sada).
// Pomoćnik (public/zip-sw.js) predaje preglednik komadiće kao da skida jednu datoteku, pa memorija ostaje mala.
const props = defineProps({
  token: { type: String, required: true },
  fotke: { type: Array, required: true },
  naziv: { type: String, default: 'galerija' }
});
const emit = defineEmits(['zatvori']);

const nazivMape = (String(props.naziv || 'galerija').replace(/[\\/:*?"<>|\r\n]/g, '_').replace(/[. ]+$/g, '').trim().slice(0, 80)) || 'galerija';
const imeZipa = `${nazivMape}.zip`;
const koristena = new Set();
const zapisi = props.fotke.map((f) => ({ ime: `${nazivMape}/${jedinstvenoIme(f.n || `${f.i}.${f.e || 'jpg'}`, koristena)}` }));
const ukupnoBajtova = props.fotke.reduce((a, f) => a + (f.s || 0), 0) || 1;

const faza = ref('priprema'); // priprema | radi | gotovo | greska | nepodrzano
const poruka = ref('');
const gotovo = ref(0);
const napredak = ref(0);
const kopirano = ref(false);

let zaustavljeno = false;
let port = null;
let okvir = null;

const cekaj = (ms) => new Promise((r) => setTimeout(r, ms));
const sRokom = (obecanje, ms) => Promise.race([obecanje, cekaj(ms).then(() => { throw new Error('rok'); })]);
const noviId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

const pomocnik = async () => {
  if (!('serviceWorker' in navigator) || typeof ReadableStream === 'undefined') return null;
  const reg = await navigator.serviceWorker.register('/zip-sw.js', { scope: '/' });
  if (reg.active) return reg.active;
  const sw = reg.installing || reg.waiting;
  if (!sw) return null;
  await new Promise((r) => {
    const provjeri = () => { if (sw.state === 'activated') r(); };
    sw.addEventListener('statechange', provjeri);
    provjeri();
  });
  return reg.active || sw;
};

const ukloniOkvir = () => { if (okvir) { okvir.remove(); okvir = null; } };
const prekiniTok = (tekst) => { try { port && port.postMessage({ tip: 'greska', poruka: tekst }); } catch { /* */ } };

const pokreni = async () => {
  faza.value = 'priprema';
  poruka.value = '';
  gotovo.value = 0;
  napredak.value = 0;
  zaustavljeno = false;
  ukloniOkvir();

  let sw;
  try {
    sw = await sRokom(pomocnik(), 10000);
  } catch {
    sw = null;
  }
  if (!sw) { faza.value = 'nepodrzano'; return; }

  const kanal = new MessageChannel();
  port = kanal.port1;
  const id = noviId();
  let javiSpreman;
  let javiPocelo;
  const spreman = new Promise((r) => { javiSpreman = r; });
  const pocelo = new Promise((r) => { javiPocelo = r; });

  let skinuto = 0;
  let trenutna = -1;
  const tok = zipTok(zapisi, {
    zip64: trebaZip64(props.fotke),
    zaustavljeno: () => zaustavljeno,
    dohvati: async (i) => {
      trenutna = i;
      const o = await dohvatiPreuzimanje(props.token, props.fotke[i].i);
      return fetch(o.url, { referrerPolicy: 'no-referrer', credentials: 'omit' });
    },
    javi: ({ bajtova }) => {
      skinuto += bajtova;
      napredak.value = Math.min(0.99, skinuto / ukupnoBajtova);
      gotovo.value = Math.max(gotovo.value, trenutna);
    }
  });

  let radi = false;
  port.onmessage = async (e) => {
    const d = e.data || {};
    if (d.tip === 'spreman') javiSpreman();
    else if (d.tip === 'pocelo') javiPocelo();
    else if (d.tip === 'odustao') {
      zaustavljeno = true;
      if (faza.value === 'radi') { faza.value = 'greska'; poruka.value = 'Preuzimanje je prekinuto u pregledniku. Pokušaj ponovno.'; }
    } else if (d.tip === 'daj') {
      if (radi || zaustavljeno) return;
      radi = true;
      try {
        const { value, done } = await tok.next();
        if (zaustavljeno) return;
        if (done) {
          port.postMessage({ tip: 'kraj' });
          gotovo.value = props.fotke.length;
          napredak.value = 1;
          faza.value = 'gotovo';
          return;
        }
        const cijeli = value.byteOffset === 0 && value.byteLength === value.buffer.byteLength;
        const buf = cijeli ? value.buffer : value.slice().buffer;
        port.postMessage({ tip: 'dio', podaci: buf }, [buf]);
      } catch (err) {
        zaustavljeno = true;
        prekiniTok('greska');
        faza.value = 'greska';
        poruka.value = err && err.status === 403
          ? (err.message || 'Preuzimanje nije dopušteno.')
          : 'Veza je pukla tijekom preuzimanja. Provjeri internet i pokušaj ponovno.';
      } finally {
        radi = false;
      }
    }
  };

  try {
    sw.postMessage({ tip: 'zip', id, ime: imeZipa }, [kanal.port2]);
    await sRokom(spreman, 5000);
    okvir = document.createElement('iframe');
    okvir.hidden = true;
    okvir.setAttribute('aria-hidden', 'true');
    okvir.src = `/__zip/${id}/${encodeURIComponent(imeZipa)}`;
    document.body.appendChild(okvir);
    await sRokom(pocelo, 10000);
  } catch {
    zaustavljeno = true;
    ukloniOkvir();
    faza.value = 'nepodrzano';
    return;
  }
  if (!zaustavljeno) faza.value = 'radi';
};

const kopirajLink = async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    kopirano.value = true;
  } catch { /* */ }
};

const ponovi = () => pokreni();

const zatvori = () => {
  if (faza.value === 'radi' || faza.value === 'priprema') {
    zaustavljeno = true;
    prekiniTok('zatvoreno');
  }
  emit('zatvori');
};

onBeforeUnmount(() => {
  if (faza.value !== 'gotovo') { zaustavljeno = true; prekiniTok('zatvoreno'); }
  // okvir se makne malo kasnije, da preglednik stigne zatvoriti datoteku
  const o = okvir;
  okvir = null;
  if (o) setTimeout(() => o.remove(), 30000);
});

pokreni();
</script>

<style scoped>
.pozadina {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(6, 6, 8, 0.72);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  animation: ulaz 0.25s var(--ease);
}

.kartica {
  position: relative;
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 38px 28px 30px;
  text-align: center;
  border: 1px solid var(--linija);
  border-radius: 22px;
  background: var(--bg-2);
}

.x {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--tekst-2);
}

.x svg { width: 20px; height: 20px; }

.naslov {
  margin: 0;
  font-family: var(--font-naslov);
  font-size: 1.9rem;
  font-weight: 500;
}

.tekst { margin: 0; color: var(--tekst-2); font-size: 0.92rem; }
.tekst b { color: var(--tekst); font-weight: 600; word-break: break-word; }
.mali { margin: 0; color: var(--tekst-3); font-size: 0.82rem; font-variant-numeric: tabular-nums; }

.traka { width: 100%; height: 6px; overflow: hidden; border-radius: 999px; background: var(--bg-3); }
.ispuna { height: 100%; border-radius: 999px; background: var(--akcent); transition: width 0.4s var(--ease); }

.kolo {
  width: 34px;
  height: 34px;
  border: 2px solid var(--linija);
  border-top-color: var(--akcent);
  border-radius: 50%;
  animation: vrti 0.9s linear infinite;
}

.kvacica {
  width: 52px;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--akcent-tamni);
  color: var(--akcent);
}

.kvacica svg { width: 28px; height: 28px; }

@keyframes ulaz { from { opacity: 0; } }
@keyframes vrti { to { transform: rotate(360deg); } }
</style>
