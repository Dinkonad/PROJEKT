<template>
  <section class="ocjena" aria-labelledby="ocjena-naslov">
    <template v-if="!poslano || uredivanje">
      <h2 id="ocjena-naslov" class="ocjena-naslov">Kako ste zadovoljni fotografijama?</h2>
      <p class="ocjena-podnaslov">Vaša ocjena i par riječi puno mi znače.</p>

      <div class="zvjezdice" role="radiogroup" aria-label="Ocjena od 1 do 5" @mouseleave="lebdi = 0">
        <button
          v-for="n in 5"
          :key="n"
          type="button"
          role="radio"
          class="zvjezdica"
          :class="{ puna: n <= (lebdi || zvjezdice) }"
          :aria-checked="zvjezdice === n"
          :aria-label="`${n} od 5`"
          @mouseenter="lebdi = n"
          @click="zvjezdice = n"
        >
          <Ikona :ime="n <= (lebdi || zvjezdice) ? 'zvijezda-puna' : 'zvijezda'" />
        </button>
      </div>
      <p class="opis-ocjene" aria-live="polite">{{ opisi[(lebdi || zvjezdice)] || '\u00a0' }}</p>

      <Transition name="otvori">
        <div v-if="zvjezdice" class="polja">
          <textarea v-model="komentar" class="polje" rows="3" maxlength="1000" placeholder="Komentar (nije obavezno)" aria-label="Komentar"></textarea>
          <input v-model="ime" class="polje" type="text" maxlength="60" placeholder="Ime (nije obavezno)" aria-label="Ime" autocomplete="given-name" />
          <p v-if="greska" class="greska" role="alert">{{ greska }}</p>
          <button type="button" class="gumb gumb-glavni posalji" :disabled="salje" @click="posalji">
            {{ salje ? 'Šaljem…' : uredivanje ? 'Spremi promjenu' : 'Pošalji ocjenu' }}
          </button>
        </div>
      </Transition>
    </template>

    <div v-else class="hvala" role="status">
      <div class="zvjezdice male" aria-hidden="true">
        <Ikona v-for="n in 5" :key="n" :ime="n <= zvjezdice ? 'zvijezda-puna' : 'zvijezda'" class="zvjezdica-mala" :class="{ puna: n <= zvjezdice }" />
      </div>
      <h2 class="ocjena-naslov">Hvala na ocjeni!</h2>
      <p class="ocjena-podnaslov">{{ komentar ? 'Vaš komentar je zaprimljen.' : 'Drago mi je da ste pogledali galeriju.' }}</p>
      <button type="button" class="promijeni" @click="uredivanje = true">Promijeni ocjenu</button>
    </div>
  </section>
</template>

<script setup>
// Ocjena cijele galerije (1–5 zvjezdica) s komentarom i imenom po želji. Jedan uređaj = jedna ocjena (može se promijeniti).
import { ref } from 'vue';
import Ikona from './Ikona.vue';
import { posaljiOcjenu } from '../api.js';

const props = defineProps({ token: { type: String, required: true } });

const opisi = ['', 'Loše', 'Može bolje', 'Dobro', 'Jako dobro', 'Odlično!'];
const kljuc = `g-ocjena-${props.token}`;

const uredaj = (() => {
  try {
    let u = localStorage.getItem('g-uredaj');
    if (!u) {
      const b = new Uint8Array(16);
      crypto.getRandomValues(b);
      u = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
      localStorage.setItem('g-uredaj', u);
    }
    return u;
  } catch {
    return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  }
})();

const spremljeno = (() => { try { return JSON.parse(localStorage.getItem(kljuc) || 'null'); } catch { return null; } })();

const zvjezdice = ref(spremljeno?.zvjezdice || 0);
const komentar = ref(spremljeno?.komentar || '');
const ime = ref(spremljeno?.ime || '');
const poslano = ref(!!spremljeno);
const uredivanje = ref(false);
const lebdi = ref(0);
const salje = ref(false);
const greska = ref('');

async function posalji() {
  if (!zvjezdice.value || salje.value) return;
  salje.value = true;
  greska.value = '';
  const ocjena = { zvjezdice: zvjezdice.value, komentar: komentar.value.trim(), ime: ime.value.trim() };
  try {
    await posaljiOcjenu(props.token, { ...ocjena, uredaj });
    try { localStorage.setItem(kljuc, JSON.stringify(ocjena)); } catch { /* privatni prozor */ }
    poslano.value = true;
    uredivanje.value = false;
  } catch (e) {
    greska.value = e.status === 429 ? 'Previše pokušaja. Pokušajte ponovno za nekoliko minuta.' : (e.message || 'Slanje nije uspjelo. Pokušajte ponovno.');
  } finally {
    salje.value = false;
  }
}
</script>

<style scoped>
.ocjena {
  max-width: 520px;
  margin: 24px auto 0;
  padding: 40px 24px 48px;
  text-align: center;
  border-top: 1px solid var(--linija);
}

.ocjena-naslov {
  margin: 0;
  font-family: var(--font-naslov);
  font-size: 1.7rem;
  font-weight: 500;
  line-height: 1.2;
}

.ocjena-podnaslov {
  margin: 8px 0 0;
  color: var(--tekst-2);
  font-size: 0.95rem;
}

.zvjezdice {
  display: inline-flex;
  gap: 4px;
  margin-top: 22px;
}

.zvjezdica {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--tekst-3);
  cursor: pointer;
  transition: transform 0.15s var(--ease), color 0.15s var(--ease);
}

.zvjezdica svg {
  width: 36px;
  height: 36px;
}

.zvjezdica.puna {
  color: var(--akcent);
}

.zvjezdica:hover {
  transform: scale(1.12);
}

.zvjezdica:focus-visible {
  outline: 2px solid var(--akcent);
  outline-offset: 2px;
  border-radius: 8px;
}

.opis-ocjene {
  margin: 4px 0 0;
  min-height: 1.5em;
  color: var(--akcent);
  font-size: 0.9rem;
  letter-spacing: 0.02em;
}

.polja {
  display: grid;
  gap: 10px;
  margin-top: 18px;
  text-align: left;
}

.polje {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--linija);
  border-radius: 12px;
  background: var(--bg-2);
  color: var(--tekst);
  font: inherit;
  font-size: 16px;
  resize: vertical;
}

.polje:focus {
  outline: none;
  border-color: var(--akcent);
}

.polje::placeholder {
  color: var(--tekst-3);
}

.posalji {
  justify-self: center;
  margin-top: 6px;
  min-width: 200px;
}

.greska {
  margin: 0;
  color: var(--greska);
  font-size: 0.9rem;
  text-align: center;
}

.hvala .zvjezdice {
  margin: 0 0 14px;
}

.zvjezdica-mala {
  width: 26px;
  height: 26px;
  color: var(--tekst-3);
}

.zvjezdica-mala.puna {
  color: var(--akcent);
}

.promijeni {
  margin-top: 14px;
  padding: 6px 10px;
  border: 0;
  background: none;
  color: var(--tekst-2);
  font: inherit;
  font-size: 0.9rem;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.promijeni:hover {
  color: var(--tekst);
}

.otvori-enter-active {
  transition: opacity 0.25s var(--ease), transform 0.25s var(--ease);
}

.otvori-enter-from {
  opacity: 0;
  transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
  .zvjezdica,
  .otvori-enter-active {
    transition: none;
  }
}
</style>
