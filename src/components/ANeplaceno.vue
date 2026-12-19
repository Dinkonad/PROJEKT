<template>
  <Teleport to="body">
    <div class="pozadina" @mousedown.self="$emit('zatvori')">
      <div class="prozor" role="dialog" aria-modal="true" aria-label="Popis neplaćenih">
        <div class="zaglavlje">
          <h2>Popis neplaćenih</h2>
          <button type="button" class="ikona-gumb" aria-label="Zatvori" @click="$emit('zatvori')">
            <span class="material-icons">close</span>
          </button>
        </div>

        <p v-if="!klijenti.length" class="mali">Sve je plaćeno, nema se što poslati.</p>

        <template v-else>
          <label class="oznaka" for="neplaceno-klijent">Klijent</label>
          <select id="neplaceno-klijent" v-model="odabraniKlijent" class="odabir">
            <option v-for="k in klijenti" :key="k.ime" :value="k.ime">{{ k.ime }} ({{ k.eventi.length }})</option>
          </select>

          <ul class="popis">
            <li v-for="e in eventi" :key="e.id">
              <label>
                <input v-model="oznaceni" type="checkbox" :value="e.id" />
                <span class="naziv">{{ e.naziv }}</span>
                <span class="datum">{{ e.datum }}<template v-if="e.buduci"> · tek dolazi</template></span>
              </label>
            </li>
          </ul>

          <label class="oznaka" for="neplaceno-tekst">Poruka (možeš je doraditi, cijene se ne ispisuju)</label>
          <textarea id="neplaceno-tekst" v-model="tekst" class="poruka" rows="8"></textarea>

          <p v-if="greska" class="mali greska" role="alert">{{ greska }}</p>
          <div class="gumbi">
            <button type="button" class="gumb-dodaj" :disabled="!tekst.trim()" @click="kopiraj">
              <span class="material-icons" aria-hidden="true">content_copy</span>{{ kopirano ? 'Kopirano ✓' : 'Kopiraj' }}
            </button>
            <button v-if="mozeDijeliti" type="button" class="gumb-sekundarni" :disabled="!tekst.trim()" @click="posalji">
              <span class="material-icons" aria-hidden="true">send</span>Pošalji
            </button>
          </div>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount, onMounted } from 'vue';
import { neplaceniPoKlijentu, tekstNeplacenih } from '@/utils/neplaceno.js';

const props = defineProps({
  prihodi: { type: Array, required: true },
  klijent: { type: String, default: '' }   // unaprijed odabran (gumb na kartici osobe)
});
const emit = defineEmits(['zatvori']);

const d = new Date();
const danas = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const klijenti = computed(() => neplaceniPoKlijentu(props.prihodi, danas));
const malo = (t) => t.trim().replace(/\s+/g, ' ').toLocaleLowerCase('hr');
const pocetni = klijenti.value.find((k) => malo(k.ime) === malo(props.klijent)) || klijenti.value[0];

const odabraniKlijent = ref(pocetni ? pocetni.ime : '');
const oznaceni = ref([]);
const tekst = ref('');
const kopirano = ref(false);
const greska = ref('');

const eventi = computed(() => klijenti.value.find((k) => k.ime === odabraniKlijent.value)?.eventi || []);

// snimanja koja tek dolaze nisu označena: za njih se naplata obično još ne traži
watch(odabraniKlijent, () => {
  oznaceni.value = eventi.value.filter((e) => !e.buduci).map((e) => e.id);
}, { immediate: true });
watch(oznaceni, () => {
  tekst.value = tekstNeplacenih(eventi.value.filter((e) => oznaceni.value.includes(e.id)));
}, { immediate: true });

const kopiraj = async () => {
  greska.value = '';
  try {
    await navigator.clipboard.writeText(tekst.value);
    kopirano.value = true;
    setTimeout(() => { kopirano.value = false; }, 2500);
  } catch {
    greska.value = 'Kopiranje nije uspjelo. Označi tekst i kopiraj ga ručno.';
  }
};

const mozeDijeliti = typeof navigator.share === 'function';
const posalji = async () => {
  greska.value = '';
  try {
    await navigator.share({ text: tekst.value });
  } catch (e) {
    if (e.name !== 'AbortError') greska.value = 'Slanje nije uspjelo. Kopiraj tekst.';
  }
};

const naTipku = (e) => { if (e.key === 'Escape') emit('zatvori'); };
onMounted(() => window.addEventListener('keydown', naTipku));
onBeforeUnmount(() => window.removeEventListener('keydown', naTipku));
</script>

<style scoped>
.pozadina {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(3, 3, 3, 0.7);
}

.prozor {
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  max-height: 90dvh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-card);
  background: var(--bg-card);
  color: var(--text-body);
}

.zaglavlje { display: flex; align-items: center; justify-content: space-between; }
.zaglavlje h2 { margin: 0; font-size: 1.15rem; color: var(--text-heading); }
.ikona-gumb { min-width: 44px; min-height: 44px; border: none; background: none; color: inherit; cursor: pointer; }

.oznaka { font-size: 0.85rem; color: var(--text-muted); }

.odabir, .poruka {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-small);
  background: var(--bg-card-muted);
  color: var(--text-body);
  font: inherit;
  font-size: 16px; /* manje od 16 px bi iPhone zumirao */
}
.poruka { resize: vertical; line-height: 1.5; }

.popis { flex-shrink: 0; max-height: 220px; margin: 0; padding: 0; overflow-y: auto; list-style: none; }
.popis label { display: flex; align-items: center; gap: 10px; min-height: 44px; cursor: pointer; }
.popis input { flex: none; width: 18px; height: 18px; accent-color: var(--accent); }
.naziv { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.datum { flex: none; font-size: 0.82rem; color: var(--text-muted); }

.gumbi { display: flex; flex-wrap: wrap; gap: 10px; }
.mali { margin: 0; font-size: 0.88rem; color: var(--text-muted); }
.greska { color: var(--danger); }
</style>
