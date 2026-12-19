<template>
  <Teleport to="body">
  <div class="pozadina" @mousedown.self="$emit('zatvori')">
    <div class="prozor" role="dialog" aria-modal="true" aria-label="iPhone widget">
      <div class="zaglavlje">
        <h2><span class="material-icons" aria-hidden="true">widgets</span> iPhone widget</h2>
        <button type="button" class="ikona-gumb" aria-label="Zatvori" @click="$emit('zatvori')">
          <span class="material-icons">close</span>
        </button>
      </div>

      <p v-if="ucitava" class="mali">Pripremam widget (server se možda budi, do minute)...</p>
      <p v-else-if="greska" class="mali greska">{{ greska }} <button type="button" class="gumb-sekundarni" @click="ucitaj">Pokušaj ponovno</button></p>

      <template v-else-if="podaci">
        <div class="pregled">
          <small>Widget će pokazivati ({{ podaci.sazetak.mjesec }})</small>
          <strong>{{ podaci.sazetak.zaradaMjesecTekst }}</strong>
          <span v-if="podaci.sazetak.promjenaPosto !== null">
            {{ podaci.sazetak.promjenaPosto >= 0 ? '▲' : '▼' }} {{ Math.abs(podaci.sazetak.promjenaPosto) }}% u odnosu na prošli mjesec
          </span>
          <span>Biznis baza: {{ podaci.sazetak.biznisZaradenoDoSadaTekst }} od {{ podaci.sazetak.biznisZaradaMjesecTekst }}</span>
          <span>Neplaćeno: {{ podaci.sazetak.neplacenoMjesecTekst }}</span>
          <div class="plocice">
            <span>⬇ {{ podaci.sazetak.galerijePreuzimanjaDanas ?? 0 }} preuzimanja danas · 👁 {{ podaci.sazetak.galerijePreglediDanas ?? 0 }}</span>
            <span>👟 {{ (podaci.sazetak.korakaDanas || 0).toLocaleString('hr-HR') }} koraka<template v-if="podaci.sazetak.sanSinoc"> · 😴 {{ podaci.sazetak.sanSinoc }}</template></span>
            <span v-if="podaci.sazetak.biljeskeAktivne">📌 {{ podaci.sazetak.biljeskePrikvacene || podaci.sazetak.biljeskeZadnje }} ({{ podaci.sazetak.biljeskeAktivne }} aktivnih)</span>
            <span v-if="podaci.sazetak.sljedeciTermin">📅 {{ podaci.sazetak.sljedeciTerminKada }} · {{ podaci.sazetak.sljedeciTermin }}</span>
          </div>
        </div>

        <ol class="koraci">
          <li>Kopiraj tekst ispod i zalijepi ga u <strong>Claude aplikaciju na iPhoneu</strong> (novi chat).</li>
          <li>Claude napravi widget. Dodaj ga na početni zaslon: dugi pritisak → <strong>+</strong> → Claude.</li>
          <li>Brojke se osvježavaju same: odmah kad nešto promijeniš u Prihodima ili Biznis bazi, i svaki sat (galerije, koraci, kalendar, bilješke).</li>
        </ol>

        <button type="button" class="gumb-dodaj" @click="kopiraj('tekst', tekstZaClaude(podaci.adresa))">
          <span class="material-icons" aria-hidden="true">content_copy</span>{{ kopirano === 'tekst' ? 'Kopirano ✓' : 'Kopiraj tekst za Claude' }}
        </button>

        <div class="sigurnost">
          <p class="mali">
            🔒 U tekstu je tajna adresa. S njom se vide <strong>samo ove brojke</strong> (i nazivi idućeg termina i bilješki; bez kontakata, linkova galerija i sadržaja bilješki),
            a bez nje se ne može ništa pogoditi ni izlistati. Ne šalji je nikome osim Claudeu za widget.
          </p>
          <template v-if="!potvrdaNove">
            <button type="button" class="gumb-sekundarni" @click="potvrdaNove = true">Napravi novu adresu</button>
          </template>
          <div v-else class="potvrda">
            <p class="mali">Stara adresa odmah prestaje raditi i postojeći widget će prestati pokazivati brojke. Nastaviti?</p>
            <button type="button" class="gumb-sekundarni" :disabled="radi" @click="potvrdaNove = false">Odustani</button>
            <button type="button" class="gumb-opasno" :disabled="radi" @click="nova">{{ radi ? 'Radim...' : 'Da, nova adresa' }}</button>
          </div>
        </div>
      </template>
    </div>
  </div>
  </Teleport>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { dohvatiWidget, novaAdresaWidgeta, tekstZaClaude } from '@/services/widget.js';

defineEmits(['zatvori']);

const ucitava = ref(true);
const greska = ref('');
const podaci = ref(null);
const kopirano = ref('');
const potvrdaNove = ref(false);
const radi = ref(false);

const ucitaj = async () => {
  ucitava.value = true;
  greska.value = '';
  try {
    podaci.value = await dohvatiWidget();
  } catch (e) {
    greska.value = e.message || 'Widget se nije mogao pripremiti.';
  } finally {
    ucitava.value = false;
  }
};

const nova = async () => {
  radi.value = true;
  try {
    podaci.value = await novaAdresaWidgeta();
    potvrdaNove.value = false;
    kopirano.value = '';
  } catch (e) {
    greska.value = e.message || 'Nova adresa se nije mogla napraviti.';
  } finally {
    radi.value = false;
  }
};

const kopiraj = async (sto, tekst) => {
  try {
    await navigator.clipboard.writeText(tekst);
    kopirano.value = sto;
    setTimeout(() => { if (kopirano.value === sto) kopirano.value = ''; }, 2500);
  } catch {
    greska.value = 'Kopiranje nije uspjelo.';
  }
};

onMounted(ucitaj);
</script>

<style scoped>
.pozadina {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-4, 16px);
  background: rgba(0, 0, 0, 0.6);
}

.prozor {
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
  border: 1px solid var(--border-color);
  border-radius: 16px;
  background: var(--bg-card);
}

.zaglavlje { display: flex; align-items: center; justify-content: space-between; }
.zaglavlje h2 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 1.15rem; }
.ikona-gumb { border: none; background: none; color: inherit; cursor: pointer; padding: 4px; }

.pregled {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  border-radius: 14px;
  background: #121212;
  border: 1px solid rgba(214, 182, 127, 0.3);
}
.pregled small { color: var(--text-muted); }
.pregled strong { font-size: 1.8rem; color: var(--accent); font-variant-numeric: tabular-nums; }
.pregled span { font-size: 0.88rem; color: var(--text-body); }
.plocice { display: flex; flex-direction: column; gap: 3px; margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--border-color); }

.koraci { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; font-size: 0.9rem; }

.gumb-dodaj { justify-content: center; }

.sigurnost { display: flex; flex-direction: column; gap: 8px; padding-top: 6px; border-top: 1px solid var(--border-color); }
.potvrda { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.potvrda .mali { flex-basis: 100%; }

.mali { margin: 0; font-size: 0.85rem; color: var(--text-muted); }
.greska { color: var(--danger); display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }

.gumb-opasno {
  padding: 8px 14px;
  border: none;
  border-radius: 10px;
  background: var(--danger);
  color: var(--on-danger);
  cursor: pointer;
}
</style>
