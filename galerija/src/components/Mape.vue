<template>
  <div class="mape" role="list" aria-label="Mape">
    <button
      v-for="m in kartice"
      :key="m.id"
      type="button"
      class="mapa"
      role="listitem"
      :aria-label="`Otvori mapu ${m.n}, ${opis(m)}`"
      @click="$emit('otvori', m.id)"
      @pointerenter="$emit('vidljivo', m.fotke.slice(0, 3).map((f) => f.i))"
    >
      <span class="oblik">
        <span class="jezicak" aria-hidden="true"></span>
        <span class="tijelo" :class="'n' + Math.min(m.fotke.length, 3)">
          <span
            v-for="(f, k) in m.fotke.slice(0, 3)"
            :key="f.i"
            class="slika"
            :class="'s' + k"
            :style="{ backgroundColor: f.c || '#1d1d21' }"
          >
            <img v-if="urlovi[f.i] && urlovi[f.i].t" :src="urlovi[f.i].t" alt="" draggable="false" decoding="async" />
            <span v-if="f.t === 'video'" class="video-znak" aria-hidden="true"><Ikona ime="play" /></span>
          </span>
          <span v-if="!m.fotke.length" class="prazna" aria-hidden="true"><Ikona ime="mapa" /></span>
        </span>
      </span>
      <span class="naziv">{{ m.n }}</span>
      <span class="opis">{{ opis(m) }}</span>
    </button>
  </div>
</template>

<script setup>
import Ikona from './Ikona.vue';

defineProps({
  kartice: { type: Array, required: true },   // [{ id, n, fotke: [...] }]
  urlovi: { type: Object, required: true }
});
defineEmits(['otvori', 'vidljivo']);

const oblik = (n, jedan, dva, pet) => {
  if (n % 10 === 1 && n % 100 !== 11) return jedan;
  if (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) return dva;
  return pet;
};

const opis = (m) => {
  const videa = m.fotke.filter((f) => f.t === 'video').length;
  const fotki = m.fotke.length - videa;
  const dijelovi = [];
  if (fotki || !videa) dijelovi.push(`${fotki} ${oblik(fotki, 'fotografija', 'fotografije', 'fotografija')}`);
  if (videa) dijelovi.push(`${videa} ${videa === 1 ? 'video' : 'videa'}`);
  return dijelovi.join(' · ');
};
</script>

<style scoped>
.mape {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 28px 22px;
  padding: 8px 18px 34px;
}

@media (max-width: 600px) {
  .mape {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 22px 14px;
    padding: 6px 14px 26px;
  }
}

.mapa {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

/* oblik mape: jezičak gore lijevo + tijelo s fotkama */
.oblik {
  position: relative;
  display: block;
  padding-top: 12px;
  margin-bottom: 8px;
  transition: transform 0.25s var(--ease);
}

.jezicak {
  position: absolute;
  top: 0;
  left: 0;
  width: 40%;
  height: 20px;
  border-radius: 10px 14px 0 0;
  background: var(--mapa-boja);
}

.mapa { --mapa-boja: #3d3426; --mapa-svijetla: #4d4231; }

.tijelo {
  position: relative;
  display: grid;
  aspect-ratio: 4 / 3;
  gap: 4px;
  padding: 9px;
  overflow: hidden;
  border-radius: 0 14px 14px 14px;
  background: linear-gradient(180deg, var(--mapa-svijetla), var(--mapa-boja));
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  transition: box-shadow 0.25s var(--ease), background 0.25s;
}

.tijelo.n1 { grid-template: 1fr / 1fr; }
.tijelo.n2 { grid-template: 1fr / 1fr 1fr; }
.tijelo.n3 { grid-template: 1fr 1fr / 2fr 1fr; }
.tijelo.n3 .s0 { grid-row: 1 / 3; }

.slika {
  position: relative;
  display: block;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-radius: 7px;
}

.slika img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.5s var(--ease);
}

.video-znak {
  position: absolute;
  left: 6px;
  bottom: 6px;
  display: flex;
  width: 22px;
  height: 22px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
}

.video-znak svg { width: 12px; height: 12px; fill: currentColor; stroke: none; margin-left: 1px; }

.prazna {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--akcent);
  opacity: 0.6;
}

.prazna svg { width: 40px; height: 40px; }

.naziv {
  font-size: 1rem;
  font-weight: 600;
  color: var(--tekst);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.opis {
  font-size: 0.8rem;
  color: var(--tekst-3);
}

@media (hover: hover) {
  .mapa:hover .oblik { transform: translateY(-3px); }
  .mapa:hover { --mapa-boja: #4a3f2c; --mapa-svijetla: #5c4f39; }
  .mapa:hover .tijelo { box-shadow: 0 16px 36px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.1); }
  .mapa:hover .slika img { transform: scale(1.04); }
}

.mapa:active .oblik { transform: scale(0.98); }

.mapa:focus-visible { outline: none; }
.mapa:focus-visible .tijelo { outline: 2px solid var(--akcent); outline-offset: 3px; }
</style>
