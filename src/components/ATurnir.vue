<template>
  <div class="turnir stranica">
    <AZaglavljeStranice naslov="Turnir" novac>
      <template v-if="dio !== 'raspored' && !ucitava && prihodiTurnira">
        <template v-if="prebaceno">
          <span class="oznaka-prebaceno" :class="{ neplaceno: prihodiTurnira.some((p) => !p.placeno) }">
            <span class="material-icons">{{ prihodiTurnira.some((p) => !p.placeno) ? 'pending' : 'check_circle' }}</span>
            U Prihodima · {{ prihodiTurnira.some((p) => !p.placeno) ? 'Neplaćeno' : 'Plaćeno' }}
          </span>
          <button v-if="neplaceniPrihodDijela" class="gumb-sekundarni" :disabled="prebacuje" @click="oznaciPlacenim">
            <span class="material-icons">payments</span> {{ dio === 'sati' ? 'Sati su plaćeni' : 'Sve ekipe platile' }}
          </button>
        </template>
        <span v-else-if="danas() < KRAJ_TURNIRA" class="prebaci-zakljucano">
          <span class="material-icons">lock</span> Prebacivanje u Prihode od {{ formatDatum(KRAJ_TURNIRA) }}
        </span>
        <button v-else class="gumb-sekundarni" :disabled="!stavkeZaPrihode.length" @click="potvrdaPrihoda = true">
          <span class="material-icons">arrow_forward</span> Prebaci u Prihodi
        </button>
      </template>
      <button v-if="dio === 'sati'" class="gumb-dodaj" @click="otvoriSmjenu()">
        <span class="material-icons">add</span> Dodaj dan
      </button>
      <button v-else-if="dio === 'raspored'" class="gumb-dodaj" @click="otvoriUtakmicu()">
        <span class="material-icons">add</span> Dodaj utakmicu
      </button>
      <button v-else class="gumb-dodaj" @click="otvoriNarudzbu()">
        <span class="material-icons">add</span> Dodaj ekipu
      </button>
    </AZaglavljeStranice>

    <div class="tabovi" role="tablist">
      <button v-for="t in tabovi" :key="t.id" class="tab" :class="{ aktivan: dio === t.id }" role="tab"
              :aria-selected="dio === t.id" @click="promijeniDio(t.id)">
        <span class="material-icons">{{ t.ikona }}</span> {{ t.naziv }}
      </button>
    </div>

    <div v-if="ucitava" class="loading-container">
      <span class="material-icons spinning">sync</span>
      <p>Učitavanje...</p>
    </div>

    <!-- ==================== 1. RADNI SATI ==================== -->
    <template v-else-if="dio === 'sati'">
      <div class="kartice">
        <div class="kartica">
          <div class="ikona"><span class="material-icons">schedule</span></div>
          <div class="podaci">
            <h3>Ukupno sati</h3>
            <p class="iznos">{{ formatSati(ukupnoSati) }}</p>
          </div>
        </div>
        <div class="kartica">
          <div class="ikona"><span class="material-icons">payments</span></div>
          <div class="podaci">
            <h3>Zarada</h3>
            <p class="iznos">{{ formatNovac(ukupnoZarada) }}</p>
          </div>
        </div>
        <div class="kartica">
          <div class="ikona"><span class="material-icons">sell</span></div>
          <div class="podaci">
            <h3>Cijena po satu</h3>
            <div v-if="uredujeSatnicu" class="satnica-uredi">
              <input v-model.number="novaSatnica" type="number" min="0" step="0.5" aria-label="Cijena po satu"
                     @keyup.enter="spremiSatnicu" @keyup.esc="uredujeSatnicu = false">
              <button class="gumb-ikona" aria-label="Spremi" @click="spremiSatnicu"><span class="material-icons">check</span></button>
            </div>
            <button v-else class="iznos iznos-gumb" @click="urediSatnicu">
              {{ formatNovac(satnica) }} <span class="material-icons">edit</span>
            </button>
          </div>
        </div>
      </div>

      <div class="sekcija">
        <p v-if="!smjene.length" class="prazno">Još nema upisanih dana. Klikni <strong>Dodaj dan</strong> i upiši kad si došao i otišao.</p>
        <ul v-else class="popis">
          <li v-for="s in smjeneSortirane" :key="s.id" class="redak">
            <div class="redak-glavno">
              <strong>{{ formatDatum(s.datum) }}</strong>
              <span class="mutno">{{ s.dolazak }} – {{ s.odlazak }}</span>
              <span v-if="s.napomena" class="mutno napomena">{{ s.napomena }}</span>
            </div>
            <div class="redak-desno">
              <span class="znacka">{{ formatSati(satiSmjene(s)) }}</span>
              <span class="iznos-mali">{{ formatNovac(zaradaSmjene(s)) }}</span>
              <button class="gumb-ikona" aria-label="Uredi" @click="otvoriSmjenu(s)"><span class="material-icons">edit</span></button>
              <button class="gumb-ikona obrisi" aria-label="Obriši" @click="pitajBrisanje('turnir-sati', s.id, 'ovaj dan')"><span class="material-icons">delete</span></button>
            </div>
          </li>
        </ul>
      </div>
    </template>

    <!-- ==================== 2. EKIPE I RASPORED ==================== -->
    <template v-else-if="dio === 'raspored'">
      <details class="sekcija pregled-ekipa" :open="!timovi.length">
        <summary class="sekcija-zaglavlje">
          <h2>
            <span class="material-icons strelica">chevron_right</span>
            Službeno fotkanje: ekipe <span class="mutno">{{ timoviFotkani }} / {{ timovi.length }} fotkano</span>
          </h2>
          <label v-if="timovi.length" class="oznaka-kvacica malo-oznaka" @click.stop>
            <input v-model="samoNefotkane" type="checkbox"> Samo nefotkane
          </label>
        </summary>
        <p v-if="!timovi.length" class="prazno">Ekipe se pojave same kad uvezeš raspored. U utakmici koju fotkaš dodirni ekipu koju si fotkao.</p>
        <div v-else class="kategorije-ekipa">
          <div v-for="g in timoviPoKategorijama" :key="g.kategorija" class="kategorija-ekipa">
            <h3 class="dan-naslov">{{ g.kategorija || 'Bez kategorije' }} <span class="mutno">{{ g.fotkano }} / {{ g.ukupno }}</span></h3>
            <div class="ekipe">
              <button v-for="t in g.timovi" :key="t.kljuc" type="button" class="ekipa ekipa-klik" :class="{ gotovo: t.fotkano }"
                      :aria-pressed="t.fotkano"
                      :title="t.fotke.length ? `Fotkano: ${t.fotke.map((f) => `${formatDatumKratko(f.datum)} ${f.vrijeme}`).join(', ')}` : (t.fotkano ? 'Označeno ručno' : 'Još nije fotkana')"
                      @click="prebaciTim(t)">
                <span class="material-icons kvacica-ikona">{{ t.fotkano ? 'check_circle' : 'radio_button_unchecked' }}</span>
                <span class="ekipa-naziv">{{ t.ime }}</span>
                <span v-if="t.fotke.length" class="ekipa-datum">{{ formatDatumKratko(t.fotke[0].datum) }}</span>
              </button>
            </div>
            <p v-if="!g.timovi.length" class="prazno sitno-prazno">Sve ekipe u ovoj kategoriji su fotkane.</p>
          </div>
        </div>
      </details>

      <div class="sekcija">
        <div class="sekcija-zaglavlje">
          <h2>Raspored <span class="mutno">{{ utakmiceFotkam }} za fotkati</span></h2>
          <button class="gumb-sekundarni" @click="otvoriUvoz">
            <span class="material-icons">cloud_download</span> Uvezi raspored
          </button>
        </div>
        <p v-if="!utakmice.length" class="prazno">Još nema utakmica. Klikni <strong>Uvezi raspored</strong> (sa stranice turnira) ili <strong>Dodaj utakmicu</strong>.</p>
        <template v-else>
          <div class="kalendar" role="group" aria-label="Odabir dana">
            <span v-for="d in ['pon', 'uto', 'sri', 'čet', 'pet', 'sub', 'ned']" :key="d" class="kal-ime" aria-hidden="true">{{ d }}</span>
            <template v-for="c in kalendar" :key="c.datum">
              <button v-if="c.ukupno" type="button" class="kal-dan"
                      :class="{ odabran: aktivniDan === c.datum, danas: c.datum === danas(), prosao: c.datum < danas() }"
                      :aria-pressed="aktivniDan === c.datum" :aria-label="`${formatDatumDug(c.datum)}, utakmica: ${c.ukupno}, za fotkati: ${c.fotkam}`"
                      @click="odabraniDan = c.datum">
                <strong>{{ c.broj }}</strong>
                <span class="kal-utakmica">{{ c.ukupno }} utk.</span>
                <span class="kal-fotkam"><template v-if="c.fotkam"><span class="material-icons">photo_camera</span>{{ c.fotkam }}</template></span>
              </button>
              <span v-else class="kal-dan prazan" :class="{ danas: c.datum === danas() }"><strong>{{ c.broj }}</strong></span>
            </template>
          </div>
          <div class="kal-ispod">
            <span class="mutno sitno"><span class="material-icons">photo_camera</span> utakmice koje fotkaš</span>
            <button v-if="utakmicePoDanima.some((d) => !d.datum)" type="button" class="filter" :class="{ aktivan: aktivniDan === '' }" @click="odabraniDan = ''">Bez datuma</button>
            <button type="button" class="filter" :class="{ aktivan: aktivniDan === 'svi' }" :aria-pressed="aktivniDan === 'svi'" @click="odabraniDan = aktivniDan === 'svi' ? null : 'svi'">Svi dani</button>
          </div>
          <div v-for="dan in prikazaniDani" :key="dan.datum" class="dan">
            <div class="dan-zaglavlje">
              <h3 class="dan-naslov">{{ formatDatumDug(dan.datum) }}</h3>
              <span class="dan-statistika">
                {{ dan.ekipa }} {{ [2, 3, 4].includes(dan.ekipa % 10) && ![12, 13, 14].includes(dan.ekipa % 100) ? 'ekipe' : 'ekipa' }} fotkano
              </span>
              <label class="fotki-dan" :class="{ dosta: fotkiDana(dan.datum) >= 30 }">
                Fotki
                <input type="number" min="0" inputmode="numeric" :value="fotkiDana(dan.datum) || ''" placeholder="0"
                       aria-label="Broj predanih fotki taj dan" @change="spremiFotkiDana(dan.datum, $event.target.value)">
                <span class="mutno">/ 30–40</span>
              </label>
            </div>
            <ul class="popis">
              <li v-for="u in dan.utakmice" :key="u.id" class="redak"
                  :class="{ iskljuceno: !u.fotkam && !u.fotkanaA && !u.fotkanaB && !narudzbeUtakmice(u).length, naruceno: narudzbeUtakmice(u).length }">
                <div class="redak-glavno">
                  <strong>{{ u.vrijeme || '--:--' }} · {{ u.ekipaA || '?' }} – {{ u.ekipaB || '?' }}</strong>
                  <span v-if="u.kategorija || u.teren" class="mutno">{{ [u.kategorija, u.teren].filter(Boolean).join(' · ') }}</span>
                  <div v-if="u.fotkam || u.fotkanaA || u.fotkanaB" class="ekipe-utakmice">
                    <button v-for="str in ['A', 'B']" :key="str" class="ekipa-gumb" :class="{ gotovo: u[`fotkana${str}`] }"
                            :aria-pressed="!!u[`fotkana${str}`]" :aria-label="`Fotkao sam ${u[`ekipa${str}`]}`"
                            @click="prebaci('turnir-utakmice', u, `fotkana${str}`)">
                      <span class="material-icons">{{ u[`fotkana${str}`] ? 'check_circle' : 'radio_button_unchecked' }}</span>
                      {{ u[`ekipa${str}`] || '?' }}
                    </button>
                  </div>
                  <span v-for="n in narudzbeUtakmice(u)" :key="n.id" class="naruceno-oznaka" :class="n.placeno ? 'uspjeh' : 'opasnost'">
                    <span class="material-icons">photo_camera</span>
                    {{ n.ekipa }} naručila fotkanje · {{ n.placeno ? 'plaćeno' : 'nije plaćeno' }}
                  </span>
                </div>
                <div class="redak-desno">
                  <span v-if="dan.prijedlog[u.id] && !u.fotkanaA && !u.fotkanaB" class="prijedlog-pol" title="Prijedlog: 2. poluvrijeme jedne pa 1. poluvrijeme iduće utakmice">
                    {{ dan.prijedlog[u.id] }}. pol.
                  </span>
                  <button class="prekidac" :class="{ ukljuceno: u.fotkam }" :aria-label="u.fotkam ? 'Ne fotkam' : 'Fotkam'"
                          @click="prebaci('turnir-utakmice', u, 'fotkam')">
                    <span class="material-icons">{{ u.fotkam ? 'photo_camera' : 'no_photography' }}</span>
                    <span class="prekidac-tekst">{{ u.fotkam ? 'Fotkam' : 'Ne fotkam' }}</span>
                  </button>
                  <button class="gumb-ikona" aria-label="Uredi" @click="otvoriUtakmicu(u)"><span class="material-icons">edit</span></button>
                  <button class="gumb-ikona obrisi" aria-label="Obriši" @click="pitajBrisanje('turnir-utakmice', u.id, 'ovu utakmicu')"><span class="material-icons">delete</span></button>
                </div>
              </li>
            </ul>
          </div>
        </template>
      </div>
    </template>

    <!-- ==================== 3. FOTKANJE EKIPA (narudžbe) ==================== -->
    <template v-else>
      <div class="kartice">
        <div class="kartica">
          <div class="ikona"><span class="material-icons">groups</span></div>
          <div class="podaci"><h3>Ekipa</h3><p class="iznos">{{ narudzbe.length }}</p></div>
        </div>
        <div class="kartica">
          <div class="ikona"><span class="material-icons">task_alt</span></div>
          <div class="podaci"><h3>Napravljeno</h3><p class="iznos">{{ narudzbeGotove }} / {{ narudzbe.length }}</p></div>
        </div>
        <div class="kartica">
          <div class="ikona"><span class="material-icons">payments</span></div>
          <div class="podaci"><h3>Zarađeno (plaćeno)</h3><p class="iznos">{{ formatNovac(zaradaPlaceno) }}</p></div>
        </div>
        <div class="kartica">
          <div class="ikona"><span class="material-icons">money_off</span></div>
          <div class="podaci">
            <h3>Čeka uplatu</h3>
            <p class="iznos">{{ formatNovac(zaradaNeplaceno) }}</p>
            <span class="podnaslov">{{ narudzbeNeplacene }} {{ [2, 3, 4].includes(narudzbeNeplacene % 10) && ![12, 13, 14].includes(narudzbeNeplacene % 100) ? 'ekipe' : 'ekipa' }}</span>
          </div>
        </div>
        <div class="kartica">
          <div class="ikona"><span class="material-icons">sell</span></div>
          <div class="podaci">
            <h3>Cijena fotkanja</h3>
            <div v-if="uredujeCijenu" class="satnica-uredi">
              <input v-model.number="novaCijena" type="number" min="0" step="0.5" aria-label="Cijena fotkanja"
                     @keyup.enter="spremiCijenu" @keyup.esc="uredujeCijenu = false">
              <button class="gumb-ikona" aria-label="Spremi" @click="spremiCijenu"><span class="material-icons">check</span></button>
            </div>
            <button v-else class="iznos iznos-gumb" @click="urediCijenu">
              {{ formatNovac(cijenaFotkanja) }} <span class="material-icons">edit</span>
            </button>
          </div>
        </div>
      </div>

      <div class="filteri">
        <button v-for="f in filteriNarudzbi" :key="f.id" class="filter" :class="{ aktivan: filterNarudzbi === f.id }" @click="filterNarudzbi = f.id">
          {{ f.naziv }}
        </button>
      </div>

      <div class="sekcija">
        <p v-if="!narudzbe.length" class="prazno">Kad ti se javi ekipa, klikni <strong>Dodaj ekipu</strong>.</p>
        <p v-else-if="!narudzbeFiltrirane.length" class="prazno">Ništa za ovaj filter.</p>
        <ul v-else class="popis">
          <li v-for="n in narudzbeFiltrirane" :key="n.id" class="narudzba">
            <div class="narudzba-vrh">
              <strong class="narudzba-naziv">{{ n.ekipa }}</strong>
              <button class="znacka-gumb" :class="n.placeno ? 'uspjeh' : 'opasnost'" @click="prebaci('turnir-narudzbe', n, 'placeno')">
                <span class="material-icons">{{ n.placeno ? 'paid' : 'money_off' }}</span>
                {{ formatNovac(cijenaNarudzbe(n)) }} · {{ n.placeno ? 'plaćeno' : 'nije plaćeno' }}
              </button>
            </div>

            <div class="termini">
              <button v-for="t in terminiNarudzbe(n)" :key="t.polje" class="termin" :class="{ gotovo: n[t.polje] }"
                      :title="t.izRasporeda ? 'Datum iz rasporeda' : ''" @click="prebaci('turnir-narudzbe', n, t.polje, { terminiOd: terminiOd(n) })">
                <span class="material-icons">{{ n[t.polje] ? 'check_circle' : 'radio_button_unchecked' }}</span>
                {{ t.datum ? formatDatum(t.datum) : 'Bez datuma' }}<template v-if="t.vrijeme"> · {{ t.vrijeme }}</template>
                <span v-if="t.izRasporeda" class="iz-rasporeda">raspored</span>
              </button>
            </div>

            <div v-if="!jeGotova(n) && utakmiceNarudzbe(n).length" class="u-rasporedu">
              <span class="material-icons">event</span>
              <span>U rasporedu:
                <template v-for="(u, i) in utakmiceNarudzbe(n)" :key="u.id">{{ i ? ', ' : ' ' }}<strong>{{ formatDatumKratko(u.datum) }} {{ u.vrijeme }}</strong> protiv {{ protivnik(n, u) }}</template>
              </span>
            </div>

            <div class="narudzba-dno">
              <span v-if="n.kontaktIme" class="kontakt"><span class="material-icons">person</span>{{ n.kontaktIme }}</span>
              <a v-if="n.kontaktMob" class="kontakt link" :href="`tel:${telefonZaLink(n.kontaktMob)}`">
                <span class="material-icons">call</span>{{ n.kontaktMob }}
              </a>
              <span v-if="n.napomena" class="mutno napomena">{{ n.napomena }}</span>
              <span class="razmak"></span>
              <button class="gumb-ikona" aria-label="Uredi" @click="otvoriNarudzbu(n)"><span class="material-icons">edit</span></button>
              <button class="gumb-ikona obrisi" aria-label="Obriši" @click="pitajBrisanje('turnir-narudzbe', n.id, `ekipu ${n.ekipa}`)"><span class="material-icons">delete</span></button>
            </div>
          </li>
        </ul>
      </div>
    </template>

    <!-- ==================== PROZOR: DAN (sati) ==================== -->
    <div v-if="formaSmjene" class="prekrivka-modala" @click="formaSmjene = null">
      <div class="modal" role="dialog" aria-modal="true" @click.stop>
        <div class="zaglavlje-modala">
          <h3>{{ formaSmjene.id ? 'Uredi dan' : 'Dodaj dan' }}</h3>
          <button aria-label="Zatvori" class="gumb-zatvaranja" @click="formaSmjene = null">&times;</button>
        </div>
        <form class="forma" @submit.prevent="spremiSmjenu">
          <div class="grupa-polja">
            <label for="tur-datum">Datum</label>
            <input id="tur-datum" v-model="formaSmjene.datum" type="date" required>
          </div>
          <div class="grupa-polja grupa-vrijeme">
            <div>
              <label for="tur-dolazak">Došao u</label>
              <input id="tur-dolazak" v-model="formaSmjene.dolazak" type="time" required>
            </div>
            <div>
              <label for="tur-odlazak">Otišao u</label>
              <input id="tur-odlazak" v-model="formaSmjene.odlazak" type="time" required>
            </div>
          </div>
          <div v-if="formaSmjene.dolazak && formaSmjene.odlazak" class="pregled-izracuna">
            <span>{{ formatSati(satiSmjene(formaSmjene)) }}</span>
            <small>{{ formatNovac(satiSmjene(formaSmjene) * satnica) }} po {{ formatNovac(satnica) }}/h</small>
          </div>
          <div class="grupa-polja">
            <label for="tur-napomena">Napomena</label>
            <input id="tur-napomena" v-model="formaSmjene.napomena" type="text" autocomplete="off" placeholder="Npr. finale, polufinale...">
          </div>
          <div class="akcije-forme">
            <button type="button" class="gumb-odustati" @click="formaSmjene = null">Odustani</button>
            <button type="submit" class="gumb-spremiti" :disabled="sprema">{{ formaSmjene.id ? 'Spremi' : 'Dodaj' }}</button>
          </div>
        </form>
      </div>
    </div>

    <!-- ==================== PROZOR: UTAKMICA ==================== -->
    <div v-if="formaUtakmice" class="prekrivka-modala" @click="formaUtakmice = null">
      <div class="modal" role="dialog" aria-modal="true" @click.stop>
        <div class="zaglavlje-modala">
          <h3>{{ formaUtakmice.id ? 'Uredi utakmicu' : 'Dodaj utakmicu' }}</h3>
          <button aria-label="Zatvori" class="gumb-zatvaranja" @click="formaUtakmice = null">&times;</button>
        </div>
        <form class="forma" @submit.prevent="spremiUtakmicu">
          <div class="grupa-polja grupa-vrijeme">
            <div>
              <label for="tur-u-datum">Datum</label>
              <input id="tur-u-datum" v-model="formaUtakmice.datum" type="date" required>
            </div>
            <div>
              <label for="tur-u-vrijeme">Vrijeme</label>
              <input id="tur-u-vrijeme" v-model="formaUtakmice.vrijeme" type="time">
            </div>
          </div>
          <datalist id="tur-popis-ekipa">
            <option v-for="ime in svaImenaEkipa" :key="ime" :value="ime" />
          </datalist>
          <div class="grupa-polja grupa-vrijeme">
            <div>
              <label for="tur-u-a">Ekipa 1</label>
              <input id="tur-u-a" v-model="formaUtakmice.ekipaA" type="text" list="tur-popis-ekipa" autocomplete="off" required>
            </div>
            <div>
              <label for="tur-u-b">Ekipa 2</label>
              <input id="tur-u-b" v-model="formaUtakmice.ekipaB" type="text" list="tur-popis-ekipa" autocomplete="off" required>
            </div>
          </div>
          <div class="grupa-polja">
            <label for="tur-u-teren">Teren / dvorana</label>
            <input id="tur-u-teren" v-model="formaUtakmice.teren" type="text" autocomplete="off" placeholder="Nije obavezno">
          </div>
          <label class="oznaka-kvacica">
            <input v-model="formaUtakmice.fotkam" type="checkbox"> Fotkam ovu utakmicu
          </label>
          <div class="akcije-forme">
            <button type="button" class="gumb-odustati" @click="formaUtakmice = null">Odustani</button>
            <button type="submit" class="gumb-spremiti" :disabled="sprema">{{ formaUtakmice.id ? 'Spremi' : 'Dodaj' }}</button>
          </div>
        </form>
      </div>
    </div>

    <!-- ==================== PROZOR: NARUDŽBA EKIPE ==================== -->
    <div v-if="formaNarudzbe" class="prekrivka-modala" @click="formaNarudzbe = null">
      <div class="modal" role="dialog" aria-modal="true" @click.stop>
        <div class="zaglavlje-modala">
          <h3>{{ formaNarudzbe.id ? 'Uredi ekipu' : 'Dodaj ekipu' }}</h3>
          <button aria-label="Zatvori" class="gumb-zatvaranja" @click="formaNarudzbe = null">&times;</button>
        </div>
        <form class="forma" @submit.prevent="spremiNarudzbu">
          <div class="grupa-polja">
            <label for="tur-n-ekipa">Ime ekipe</label>
            <input id="tur-n-ekipa" v-model="formaNarudzbe.ekipa" type="text" list="tur-popis-ekipa-n" autocomplete="off" required
                   placeholder="Počni pisati pa odaberi s popisa" @input="odaberiEkipuIzPopisa">
            <datalist id="tur-popis-ekipa-n">
              <option v-for="o in ekipeIzRasporeda" :key="o.oznaka" :value="o.oznaka" />
            </datalist>
          </div>
          <div v-if="kategorije.length" class="grupa-polja">
            <label for="tur-n-kat">Kategorija</label>
            <select id="tur-n-kat" v-model="formaNarudzbe.kategorija">
              <option value="">Bilo koja</option>
              <option v-for="k in kategorije" :key="k" :value="k">{{ k }}</option>
            </select>
          </div>

          <div class="grupa-polja">
            <span id="tur-n-broj" class="naslov-polja">Koliko utakmica fotkaš</span>
            <div class="broj-utakmica" role="group" aria-labelledby="tur-n-broj">
              <button v-for="b in NAJVISE_UTAKMICA" :key="b" type="button" class="filter" :class="{ aktivan: formaNarudzbe.brojUtakmica === b }"
                      :aria-pressed="formaNarudzbe.brojUtakmica === b" @click="formaNarudzbe.brojUtakmica = b">{{ b }}</button>
            </div>
          </div>

          <div v-if="formaNarudzbe.ekipa.trim()" class="iz-rasporeda-okvir">
            <template v-if="utakmiceNarudzbe(formaNarudzbe).length">
              <strong><span class="material-icons">event</span> Naredne utakmice</strong>
              <ul>
                <li v-for="u in utakmiceNarudzbe(formaNarudzbe)" :key="u.id">
                  {{ formatDatumKratko(u.datum) }} {{ u.vrijeme }} · protiv {{ protivnik(formaNarudzbe, u) }}
                  <span class="mutno">({{ osnovnaKategorija(u.kategorija) }})</span>
                </li>
              </ul>
              <small v-if="!formaNarudzbe.kategorija && kategorijeEkipe(formaNarudzbe).length > 1" class="upozorenje-tekst">
                Ekipa s tim imenom igra u više kategorija ({{ kategorijeEkipe(formaNarudzbe).length }}). Odaberi kategoriju gore.
              </small>
              <small v-else-if="terminiNarudzbe(formaNarudzbe).some((t) => !t.datum)" class="mutno">
                U rasporedu ih zasad nema toliko. Ostale se pojave same kad uvezeš noviji raspored.
              </small>
              <small v-else class="mutno">Datumi se uzimaju sami iz rasporeda, ne moraš ih upisivati.</small>
            </template>
            <span v-else-if="kategorijeEkipe(formaNarudzbe).length" class="mutno">Ova ekipa nema više utakmica u rasporedu. Kad se upiše nova, pojavit će se sama, ili upiši datum ručno.</span>
            <span v-else class="mutno">Ova ekipa nije u rasporedu. Upiši datum ručno.</span>
          </div>

          <button v-if="!rucniDatum" type="button" class="link-gumb rucno" @click="rucniDatum = true">
            Upiši datum ručno
          </button>
          <template v-if="rucniDatum">
            <div class="grupa-polja grupa-vrijeme">
              <div>
                <label for="tur-n-d1">Datum</label>
                <input id="tur-n-d1" v-model="formaNarudzbe.datum1" type="date">
              </div>
              <div>
                <label for="tur-n-v1">Vrijeme</label>
                <input id="tur-n-v1" v-model="formaNarudzbe.vrijeme1" type="time">
              </div>
            </div>
            <div v-if="formaNarudzbe.brojUtakmica > 1" class="grupa-polja grupa-vrijeme">
              <div>
                <label for="tur-n-d2">2. datum (nije obavezno)</label>
                <input id="tur-n-d2" v-model="formaNarudzbe.datum2" type="date">
              </div>
              <div>
                <label for="tur-n-v2">Vrijeme</label>
                <input id="tur-n-v2" v-model="formaNarudzbe.vrijeme2" type="time">
              </div>
            </div>
            <p class="mutno sitno">Ručni datum ima prednost pred rasporedom. Ostavi prazno da se uzme iz rasporeda.</p>
          </template>
          <div class="grupa-polja grupa-vrijeme">
            <div>
              <label for="tur-n-ime">Kontakt: ime i prezime</label>
              <input id="tur-n-ime" v-model="formaNarudzbe.kontaktIme" type="text" autocomplete="off">
            </div>
            <div>
              <label for="tur-n-mob">Mobitel</label>
              <input id="tur-n-mob" v-model="formaNarudzbe.kontaktMob" type="tel" autocomplete="off" placeholder="091 ...">
            </div>
          </div>
          <div class="grupa-polja">
            <label for="tur-n-cijena">Cijena (€)</label>
            <input id="tur-n-cijena" v-model="formaNarudzbe.cijena" type="number" min="0" step="0.5" :placeholder="String(cijenaFotkanja)">
          </div>
          <div class="grupa-polja">
            <label for="tur-n-nap">Napomena</label>
            <input id="tur-n-nap" v-model="formaNarudzbe.napomena" type="text" autocomplete="off">
          </div>
          <div class="kvacice-forme">
            <label v-for="t in terminiNarudzbe(formaNarudzbe)" :key="t.polje" class="oznaka-kvacica">
              <input v-model="formaNarudzbe[t.polje]" type="checkbox">
              Napravljeno{{ t.datum ? ` (${formatDatumKratko(t.datum)}${t.vrijeme ? ` ${t.vrijeme}` : ''})` : '' }}
            </label>
            <label class="oznaka-kvacica"><input v-model="formaNarudzbe.placeno" type="checkbox"> Plaćeno</label>
          </div>
          <div class="akcije-forme">
            <button type="button" class="gumb-odustati" @click="formaNarudzbe = null">Odustani</button>
            <button type="submit" class="gumb-spremiti" :disabled="sprema">{{ formaNarudzbe.id ? 'Spremi' : 'Dodaj' }}</button>
          </div>
        </form>
      </div>
    </div>

    <!-- ==================== PROZOR: UVOZ RASPOREDA ==================== -->
    <div v-if="uvoz" class="prekrivka-modala" @click="zatvoriUvoz">
      <div class="modal" role="dialog" aria-modal="true" @click.stop>
        <div class="zaglavlje-modala">
          <h3>Uvezi raspored</h3>
          <button aria-label="Zatvori" class="gumb-zatvaranja" @click="zatvoriUvoz">&times;</button>
        </div>
        <div class="forma">
          <p class="mutno sitno uvod">Utakmice se preuzimaju sa stranice turnira (mnklapovci.hr). Ponovni uvoz osvježi promijenjene termine, a tvoje oznake ostaju.</p>
          <div v-if="uvoz.ucitava" class="loading-container malo"><span class="material-icons spinning">sync</span><p>{{ uvoz.poruka }}</p></div>
          <template v-else>
            <p v-if="uvoz.greska" class="greska">{{ uvoz.greska }}</p>
            <template v-if="uvoz.dani.length">
              <label class="oznaka-kvacica sve">
                <input type="checkbox" :checked="uvoz.odabrani.length === uvoz.dani.length" @change="odaberiSveDane($event.target.checked)"> Svi dani
              </label>
              <div class="dani-uvoz">
                <label v-for="d in uvoz.dani" :key="d" class="oznaka-kvacica">
                  <input v-model="uvoz.odabrani" type="checkbox" :value="d"> {{ formatDatumDug(d) }}
                </label>
              </div>
            </template>
            <p v-if="uvoz.rezultat" class="uspjeh-poruka">{{ uvoz.rezultat }}</p>
            <ul v-if="uvoz.promjene?.length" class="promjene-rasporeda">
              <li v-for="x in uvoz.promjene" :key="x.id">
                <strong>{{ x.naziv }}</strong><span v-if="x.fotkam" class="promjena-fotkam">Fotkam</span>
                <span class="mutno sitno">{{ x.opis }}</span>
              </li>
            </ul>
          </template>
          <div class="akcije-forme">
            <button type="button" class="gumb-odustati" @click="zatvoriUvoz">{{ uvoz.rezultat ? 'Zatvori' : 'Odustani' }}</button>
            <button type="button" class="gumb-spremiti" :disabled="uvoz.ucitava || !uvoz.odabrani.length" @click="pokreniUvoz">
              Uvezi {{ uvoz.odabrani.length === 1 ? '1 dan' : `${uvoz.odabrani.length} dana` }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== PROZOR: PREBACI U PRIHODE ==================== -->
    <div v-if="potvrdaPrihoda" class="prekrivka-modala" @click="potvrdaPrihoda = false">
      <div class="modal" role="dialog" aria-modal="true" @click.stop>
        <div class="zaglavlje-modala">
          <h3>Prebaci u Prihodi</h3>
          <button aria-label="Zatvori" class="gumb-zatvaranja" @click="potvrdaPrihoda = false">&times;</button>
        </div>
        <div class="forma">
          <ul class="stavke-prihoda">
            <li v-for="x in stavkeZaPrihode" :key="x.id">
              <span>{{ x.opis }}<span class="mutno sitno">{{ x.placeno ? 'plaćeno' : 'nije plaćeno' }}</span></span>
              <strong>{{ formatNovac(x.cijena) }}</strong>
            </li>
            <li class="ukupno"><span>Ukupno</span><strong>{{ formatNovac(stavkeZaPrihode.reduce((z, x) => z + x.cijena, 0)) }}</strong></li>
          </ul>
          <p v-if="ukupnoSati && !satnica" class="greska">Cijena po satu je 0 €, pa se radni sati neće prebaciti. Prvo je upiši u Radnim satima.</p>
          <p class="mutno sitno">Provjeri jesu li upisani svi dani i sve ekipe. Ono što kasnije promijeniš u Turniru neće se promijeniti u Prihodima.</p>
          <div class="akcije-forme">
            <button type="button" class="gumb-odustati" @click="potvrdaPrihoda = false">Odustani</button>
            <button type="button" class="gumb-spremiti" :disabled="prebacuje || !stavkeZaPrihode.length" @click="prebaciUPrihode">{{ prebacuje ? 'Prebacujem...' : 'Prebaci' }}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== PROZOR: POTVRDA BRISANJA ==================== -->
    <div v-if="brisanje" class="prekrivka-modala" @click="brisanje = null">
      <div class="modal-potvrda" role="dialog" aria-modal="true" @click.stop>
        <div class="zaglavlje-modala"><h2>Potvrda brisanja</h2></div>
        <div class="sadrzaj-potvrde">
          <span class="material-icons upozorenje">warning</span>
          <p>Obrisati {{ brisanje.opis }}?</p>
        </div>
        <div class="gumbovi-potvrde">
          <button class="gumb-odustati" @click="brisanje = null">Odustani</button>
          <button class="gumb-potvrditi" @click="potvrdiBrisanje">Obriši</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { collection, doc, addDoc, updateDoc, deleteDoc, setDoc, onSnapshot, query, where, writeBatch } from 'firebase/firestore';
import { db } from '@/services/firebase.js';
import { obavijesti } from '@/services/obavijest.js';
import { prikaziNovac } from '@/store/privatnost.js';
import AZaglavljeStranice from './AZaglavljeStranice.vue';
import { satiIzmedu, formatSati, poredajNarudzbe, normalizirajNaziv, osnovnaKategorija, narudzbaUUtakmici } from '@/utils/turnir.js';
import { dohvatiRaspored } from '@/services/turnir.js';
import { javiWidgetu } from '@/services/widget.js';

const route = useRoute();
const router = useRouter();

// ---------- dijelovi (tab ostaje u adresi, pa refresh ne vraća na prvi dio) ----------
const tabovi = [
  { id: 'raspored', naziv: 'Ekipe i raspored', ikona: 'sports_soccer' },
  { id: 'fotkanje', naziv: 'Fotkanje ekipa', ikona: 'photo_camera' },
  { id: 'sati', naziv: 'Radni sati', ikona: 'schedule' }
];
const dio = computed(() => (tabovi.some((t) => t.id === route.query.dio) ? route.query.dio : tabovi[0].id));
const promijeniDio = (id) => router.replace({ query: { ...route.query, dio: id } });

// ---------- podaci ----------
const smjene = ref([]);
const dani = ref([]);
const rucneEkipe = ref([]);
const utakmice = ref([]);
const narudzbe = ref([]);
const satnica = ref(0);
const cijenaFotkanja = ref(15);
const ucitanih = ref(0);
// sve četiri kolekcije su stigle
const ucitava = computed(() => ucitanih.value < 5);
const sprema = ref(false);

const odjave = [];
const pretplati = (ime, cilj) => {
  let prvi = true;
  odjave.push(onSnapshot(collection(db, ime), (snap) => {
    cilj.value = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (prvi) { prvi = false; ucitanih.value += 1; }
  }, (e) => {
    console.error(ime, e);
    obavijesti('Učitavanje turnira nije uspjelo.', 'greska');
    ucitanih.value += 1;
  }));
};
onMounted(() => {
  pretplati('turnir-sati', smjene);
  pretplati('turnir-dani', dani);
  pretplati('turnir-ekipe', rucneEkipe);
  pretplati('turnir-utakmice', utakmice);
  pretplati('turnir-narudzbe', narudzbe);
  odjave.push(onSnapshot(doc(db, 'turnir-postavke', 'glavno'), (d) => {
    satnica.value = Number(d.data()?.satnica) || 0;
    cijenaFotkanja.value = d.data()?.cijenaFotkanja ?? 15;
  }));
});
onMounted(() => {
  odjave.push(onSnapshot(query(collection(db, 'prihodi'), where('izTurnira', '==', true)), (snap) => {
    prihodiTurnira.value = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }, (e) => console.error('Prihodi turnira:', e)));
});
onBeforeUnmount(() => odjave.forEach((o) => o()));

// ---------- formatiranje ----------
const formatNovac = (v) => prikaziNovac(`${(Number(v) || 0).toLocaleString('hr-HR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);
const formatDatum = (iso) => {
  if (!iso) return '';
  const [g, m, d] = iso.split('-');
  return `${Number(d)}.${Number(m)}.${g}.`;
};
const DANI = ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota'];
const formatDatumDug = (iso) => {
  if (!iso) return 'Bez datuma';
  const d = new Date(`${iso}T12:00:00`);
  const dan = DANI[d.getDay()];
  return `${dan.charAt(0).toUpperCase()}${dan.slice(1)}, ${formatDatum(iso)}`;
};
const formatDatumKratko = (iso) => {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00`);
  return `${DANI[d.getDay()].slice(0, 3)} ${d.getDate()}.${d.getMonth() + 1}.`;
};
const telefonZaLink = (t) => String(t).replace(/[^\d+]/g, '');

const prebaci = async (kolekcija, stavka, polje, uz = {}) => {
  try {
    await updateDoc(doc(db, kolekcija, stavka.id), { [polje]: !stavka[polje], ...uz });
  } catch (e) {
    console.error(e);
    obavijesti('Promjena nije spremljena.', 'greska');
  }
};

// ---------- brisanje ----------
const brisanje = ref(null);
const pitajBrisanje = (kolekcija, id, opis) => { brisanje.value = { kolekcija, id, opis }; };
const potvrdiBrisanje = async () => {
  const { kolekcija, id } = brisanje.value;
  brisanje.value = null;
  try {
    await deleteDoc(doc(db, kolekcija, id));
  } catch (e) {
    console.error(e);
    obavijesti('Brisanje nije uspjelo.', 'greska');
  }
};

// ==================== 1. RADNI SATI ====================
const satiSmjene = (s) => satiIzmedu(s.dolazak, s.odlazak);
const zaradaSmjene = (s) => satiSmjene(s) * satnica.value;
const smjeneSortirane = computed(() =>
  [...smjene.value].sort((a, b) => (b.datum || '').localeCompare(a.datum || '') || (b.dolazak || '').localeCompare(a.dolazak || ''))
);
const ukupnoSati = computed(() => smjene.value.reduce((z, s) => z + satiSmjene(s), 0));
const ukupnoZarada = computed(() => ukupnoSati.value * satnica.value);

const uredujeSatnicu = ref(false);
const novaSatnica = ref(0);
const urediSatnicu = () => { novaSatnica.value = satnica.value; uredujeSatnicu.value = true; };
const spremiSatnicu = async () => {
  const v = Math.max(0, Number(novaSatnica.value) || 0);
  uredujeSatnicu.value = false;
  try {
    await setDoc(doc(db, 'turnir-postavke', 'glavno'), { satnica: v }, { merge: true });
  } catch (e) {
    console.error(e);
    obavijesti('Cijena nije spremljena.', 'greska');
  }
};

const danas = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formaSmjene = ref(null);
const otvoriSmjenu = (s = null) => {
  formaSmjene.value = s
    ? { id: s.id, datum: s.datum || '', dolazak: s.dolazak || '', odlazak: s.odlazak || '', napomena: s.napomena || '' }
    : { id: null, datum: danas(), dolazak: '', odlazak: '', napomena: '' };
};

const spremi = async (kolekcija, id, podaci, poruka) => {
  sprema.value = true;
  try {
    if (id) await updateDoc(doc(db, kolekcija, id), podaci);
    else await addDoc(collection(db, kolekcija), { ...podaci, stvoreno: new Date().toISOString() });
    return true;
  } catch (e) {
    console.error(e);
    obavijesti(poruka, 'greska');
    return false;
  } finally {
    sprema.value = false;
  }
};

const spremiSmjenu = async () => {
  const f = formaSmjene.value;
  const ok = await spremi('turnir-sati', f.id, {
    datum: f.datum, dolazak: f.dolazak, odlazak: f.odlazak, napomena: f.napomena.trim()
  }, 'Dan nije spremljen.');
  if (ok) formaSmjene.value = null;
};

// ==================== 2. EKIPE I RASPORED ====================
// ---------- službeno fotkanje: koje su ekipe fotkane (označeno poluvrijeme u kojem igraju) ----------
const kljucTima = (ime, kat) => `${normalizirajNaziv(ime)}|${normalizirajNaziv(osnovnaKategorija(kat))}`;
const timovi = computed(() => {
  const mapa = new Map();
  [...utakmice.value]
    .sort((a, b) => `${a.datum} ${a.vrijeme}`.localeCompare(`${b.datum} ${b.vrijeme}`))
    .forEach((u) => {
      ['A', 'B'].forEach((str) => {
        const ime = u[`ekipa${str}`];
        if (!ime) return;
        const k = kljucTima(ime, u.kategorija);
        if (!mapa.has(k)) mapa.set(k, { kljuc: k, ime: ime.trim(), kategorija: osnovnaKategorija(u.kategorija), fotke: [] });
        if (u[`fotkana${str}`]) mapa.get(k).fotke.push({ datum: u.datum, vrijeme: u.vrijeme });
      });
    });
  const rucno = new Set(rucneEkipe.value.filter((e) => e.fotkano).map((e) => decodeURIComponent(e.id)));
  return [...mapa.values()].map((t) => ({ ...t, fotkano: t.fotke.length > 0 || rucno.has(t.kljuc) }));
});
const timoviFotkani = computed(() => timovi.value.filter((t) => t.fotkano).length);

// Ekipu možeš označiti i ručno u popisu (npr. fotkao si je izvan rasporeda).
// Ekipa je fotkana ako je označena ručno ili u nekoj utakmici.
const idTima = (kljuc) => encodeURIComponent(kljuc);
const prebaciTim = async (t) => {
  try {
    if (!t.fotkano) {
      await setDoc(doc(db, 'turnir-ekipe', idTima(t.kljuc)), { ime: t.ime, kategorija: t.kategorija, fotkano: true }, { merge: true });
      return;
    }
    // poništi: makni ručnu oznaku i oznake u utakmicama te ekipe
    const promjene = [setDoc(doc(db, 'turnir-ekipe', idTima(t.kljuc)), { ime: t.ime, kategorija: t.kategorija, fotkano: false }, { merge: true })];
    utakmice.value.forEach((u) => {
      ['A', 'B'].forEach((str) => {
        if (u[`fotkana${str}`] && u[`ekipa${str}`] && kljucTima(u[`ekipa${str}`], u.kategorija) === t.kljuc) {
          promjene.push(updateDoc(doc(db, 'turnir-utakmice', u.id), { [`fotkana${str}`]: false }));
        }
      });
    });
    await Promise.all(promjene);
  } catch (e) {
    console.error(e);
    obavijesti('Promjena nije spremljena.', 'greska');
  }
};
const samoNefotkane = ref(false);
const timoviPoKategorijama = computed(() => {
  const grupe = new Map();
  timovi.value.forEach((t) => {
    if (!grupe.has(t.kategorija)) grupe.set(t.kategorija, []);
    grupe.get(t.kategorija).push(t);
  });
  return [...grupe].sort(([a], [b]) => a.localeCompare(b, 'hr')).map(([kategorija, lista]) => ({
    kategorija,
    ukupno: lista.length,
    fotkano: lista.filter((t) => t.fotkano).length,
    timovi: lista.filter((t) => !samoNefotkane.value || !t.fotkano).sort((a, b) => a.ime.localeCompare(b.ime, 'hr'))
  }));
});

// broj predanih fotki po danu (cilj 30-40)
const fotkiDana = (datum) => Number(dani.value.find((d) => d.id === datum)?.fotki) || 0;
const spremiFotkiDana = async (datum, vrijednost) => {
  try {
    await setDoc(doc(db, 'turnir-dani', datum), { fotki: Math.max(0, Number(vrijednost) || 0) }, { merge: true });
  } catch (e) {
    console.error(e);
    obavijesti('Broj fotki nije spremljen.', 'greska');
  }
};

const utakmiceFotkam = computed(() => utakmice.value.filter((u) => u.fotkam || narudzbeUtakmice(u).length).length);

// ekipe koje su naručile fotkanje (3. dio) -> oznaka u rasporedu, i obrnuto: utakmice te ekipe u 3. dijelu
// Ekipi se računaju samo utakmice koje u trenutku dodavanja nisu bile gotove (ne "od sada", jer bi se
// inače nakon svake odigrane utakmice kvačica "napravljeno" premjestila na iduću).
const TRAJANJE_UTAKMICE = 35; // min; utakmica koja još traje može se fotkati
const lokalnoVrijeme = (d) => {
  const dva = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${dva(d.getMonth() + 1)}-${dva(d.getDate())} ${dva(d.getHours())}:${dva(d.getMinutes())}`;
};
const granicaTermina = (trenutak) => lokalnoVrijeme(new Date(new Date(trenutak).getTime() - TRAJANJE_UTAKMICE * 60000));
// Starije narudžbe nemaju terminiOd: uzmi vrijeme dodavanja, osim ako su već označene (kvačica pripada staroj utakmici).
const terminiOd = (n) => n.terminiOd ?? (n.napravljeno1 || n.napravljeno2 || !n.stvoreno ? '' : granicaTermina(n.stvoreno));
const nijeProslo = (n, u) => !u.datum || `${u.datum} ${u.vrijeme || '23:59'}` >= terminiOd(n);
// Koliko utakmica te ekipe fotkaš (odabere se kod dodavanja ili uređivanja). Starije narudžbe to nemaju (0):
// njima se ističu sve naredne utakmice, uz najviše dvije kvačice.
const NAJVISE_UTAKMICA = 4;
const brojUtakmica = (n) => Math.min(NAJVISE_UTAKMICA, Math.max(0, Math.floor(Number(n.brojUtakmica) || 0)));
// upisani datumi: 1. i 2. termin (null = uzima se iz rasporeda)
const rucniTermini = (n) => [
  n.datum1 ? { datum: n.datum1, vrijeme: n.vrijeme1 } : null,
  n.datum2 ? { datum: n.datum2, vrijeme: n.vrijeme2 } : null
];
// utakmice iz rasporeda koje se računaju toj narudžbi: samo onoliko narednih koliko fotkaš
const utakmiceNarudzbe = (n) => {
  const sve = utakmice.value
    .filter((u) => narudzbaUUtakmici(n, u) && nijeProslo(n, u))
    .sort((a, b) => `${a.datum} ${a.vrijeme}`.localeCompare(`${b.datum} ${b.vrijeme}`));
  const broj = brojUtakmica(n);
  if (!broj) return sve;
  const rucni = rucniTermini(n).slice(0, broj).filter(Boolean);
  const datumi = new Set(rucni.map((t) => t.datum));
  const ostale = new Set(sve.filter((u) => !datumi.has(u.datum)).slice(0, broj - rucni.length));
  return sve.filter((u) => datumi.has(u.datum) || ostale.has(u));
};
// Termini za kvačice "napravljeno": upisani datumi, a gdje datum nije upisan, utakmice iz rasporeda.
// Kad je broj utakmica odabran, termina je točno toliko (i kad neka utakmica još nije u rasporedu).
const terminiNarudzbe = (n) => {
  const broj = brojUtakmica(n);
  const rucni = rucniTermini(n);
  const datumi = rucni.slice(0, broj || 2).filter(Boolean).map((t) => t.datum);
  const slobodne = utakmiceNarudzbe(n).filter((u) => !datumi.includes(u.datum));
  const termini = [];
  for (let i = 0; i < (broj || 2); i++) {
    const r = rucni[i];
    const u = r ? null : slobodne.shift();
    if (!broj && i && !r && !u) break;
    const t = r || u || { datum: '' };
    termini.push({ polje: `napravljeno${i + 1}`, datum: t.datum, vrijeme: t.vrijeme, izRasporeda: !!u });
  }
  return termini;
};
// Ekipa kojoj su označeni svi termini je odrađena i više se ne ističe u rasporedu.
const narudzbePoUtakmici = computed(() => {
  const mapa = new Map();
  narudzbe.value.filter((n) => !jeGotova(n)).forEach((n) => utakmiceNarudzbe(n).forEach((u) => {
    if (!mapa.has(u.id)) mapa.set(u.id, []);
    mapa.get(u.id).push(n);
  }));
  return mapa;
});
const narudzbeUtakmice = (u) => narudzbePoUtakmici.value.get(u.id) || [];
const protivnik = (n, u) => (normalizirajNaziv(u.ekipaA) === normalizirajNaziv(n.ekipa) ? u.ekipaB : u.ekipaA);

const svaImenaEkipa = computed(() => {
  const imena = new Map();
  utakmice.value.flatMap((u) => [u.ekipaA, u.ekipaB]).forEach((ime) => {
    const k = normalizirajNaziv(ime);
    if (k && !imena.has(k)) imena.set(k, ime.trim());
  });
  return [...imena.values()].sort((a, b) => a.localeCompare(b, 'hr'));
});
const kategorije = computed(() =>
  [...new Set(utakmice.value.map((u) => osnovnaKategorija(u.kategorija)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'hr')));

// ---------- uvoz rasporeda sa stranice turnira ----------
const uvoz = ref(null);
const otvoriUvoz = async () => {
  uvoz.value = { ucitava: true, poruka: 'Učitavam dane turnira...', dani: [], odabrani: [], greska: '', rezultat: '' };
  try {
    const p = await dohvatiRaspored(danas());
    uvoz.value.dani = p.dani || [];
    // zadano: svi dani, jer organizator zna pomaknuti utakmice i na danima koji su već uvezeni
    uvoz.value.odabrani = [...uvoz.value.dani];
    if (!uvoz.value.dani.length) uvoz.value.greska = 'Na stranici turnira nema dana s rasporedom.';
  } catch (e) {
    uvoz.value.greska = e.message;
  } finally {
    if (uvoz.value) uvoz.value.ucitava = false;
  }
};
const zatvoriUvoz = () => { if (!uvoz.value?.ucitava) uvoz.value = null; };
const odaberiSveDane = (sve) => { uvoz.value.odabrani = sve ? [...uvoz.value.dani] : []; };
const pokreniUvoz = async () => {
  const u = uvoz.value;
  u.ucitava = true; u.greska = ''; u.rezultat = '';
  u.promjene = [];
  const postojece = new Map(utakmice.value.map((x) => [x.id, x]));
  const naStranici = new Set();
  const sviDani = u.odabrani.length === u.dani.length;
  let novih = 0;
  try {
    // prvo se preuzmu svi dani, pa tek onda sprema: ako preuzimanje pukne, stari raspored ostaje cijeli
    const preuzeto = [];
    for (const [i, datum] of [...u.odabrani].sort().entries()) {
      u.poruka = `Preuzimam ${formatDatumDug(datum)} (${i + 1} od ${u.odabrani.length})...`;
      const p = await dohvatiRaspored(datum);
      // dan bez utakmica (npr. Božić) je u redu, osim ako smo za njega već imali raspored: tada stranica ne radi kako treba
      if (!p.utakmice?.length && !utakmice.value.some((x) => x.datum === datum && x.id.startsWith('mnk-'))) continue;
      if (!p.utakmice?.length) throw new Error(`za ${formatDatumDug(datum)} stranica nije vratila nijednu utakmicu, ništa nije promijenjeno.`);
      p.utakmice.forEach((m) => preuzeto.push({ ...m, datum }));
    }
    u.poruka = 'Spremam raspored...';
    const upisi = [];
    preuzeto.forEach((m) => {
      const id = `mnk-${m.izvorId}`;
      naStranici.add(id);
      const podaci = { datum: m.datum, vrijeme: m.vrijeme, ekipaA: m.ekipaA, ekipaB: m.ekipaB, kategorija: m.kategorija, teren: m.teren, izvorId: m.izvorId };
      const staro = postojece.get(id);
      if (!staro) {
        novih += 1;
        upisi.push(setDoc(doc(db, 'turnir-utakmice', id), { ...podaci, fotkam: false, stvoreno: new Date().toISOString() }));
        return;
      }
      if (!Object.keys(podaci).some((k) => (staro[k] || '') !== (podaci[k] || ''))) return;
      upisi.push(updateDoc(doc(db, 'turnir-utakmice', id), podaci));
      const par = (x) => `${x.ekipaA} – ${x.ekipaB}`;
      const termin = (x) => `${formatDatumKratko(x.datum)} ${x.vrijeme}`;
      const opis = [];
      if (termin(staro) !== termin(podaci)) opis.push(`${termin(staro)} → ${termin(podaci)}`);
      if (par(staro) !== par(podaci)) opis.push(`prije: ${par(staro)}`);
      if (!opis.length) opis.push('promijenjena kategorija ili dvorana');
      u.promjene.push({ id, naziv: par(podaci), opis: opis.join(' · '), fotkam: !!staro.fotkam });
    });
    // utakmice kojih više nema na stranici: samo kad su uvezeni svi dani (inače je možda samo prebačena na drugi dan)
    if (sviDani) {
      postojece.forEach((x, id) => {
        if (!id.startsWith('mnk-') || naStranici.has(id)) return;
        const oznacena = x.fotkam || x.fotkanaA || x.fotkanaB;
        if (!oznacena) upisi.push(deleteDoc(doc(db, 'turnir-utakmice', id)));
        u.promjene.push({
          id, naziv: `${x.ekipaA} – ${x.ekipaB}`, fotkam: !!x.fotkam,
          opis: oznacena ? 'više nije u rasporedu, ostavljena jer si je označio' : 'više nije u rasporedu, maknuta'
        });
      });
    }
    await Promise.all(upisi);
    u.promjene.sort((a, b) => Number(b.fotkam) - Number(a.fotkam));
    u.rezultat = novih || u.promjene.length
      ? `Gotovo: ${preuzeto.length} utakmica provjereno, novih ${novih}, promijenjenih ${u.promjene.length}.`
      : `Raspored je već točan (${preuzeto.length} utakmica provjereno).`;
  } catch (e) {
    console.error(e);
    u.greska = `Uvoz nije uspio: ${e.message}`;
  } finally {
    u.ucitava = false;
  }
};
// popis za odabir ekipe: "Ime · Kategorija" iz rasporeda (ista imena postoje u više kategorija) + ekipe iz popisa
const ekipeIzRasporeda = computed(() => {
  const mapa = new Map();
  utakmice.value.forEach((u) => {
    const kat = osnovnaKategorija(u.kategorija);
    [u.ekipaA, u.ekipaB].forEach((ime) => {
      if (!ime) return;
      const oznaka = kat ? `${ime.trim()} · ${kat}` : ime.trim();
      if (!mapa.has(normalizirajNaziv(oznaka))) mapa.set(normalizirajNaziv(oznaka), { oznaka, ime: ime.trim(), kategorija: kat });
    });
  });
  return [...mapa.values()].sort((a, b) => a.oznaka.localeCompare(b.oznaka, 'hr'));
});
// odabir s popisa upiše "Ime · Kategorija" -> razdvoji u ime ekipe i kategoriju
const odaberiEkipuIzPopisa = () => {
  const f = formaNarudzbe.value;
  const o = ekipeIzRasporeda.value.find((x) => normalizirajNaziv(x.oznaka) === normalizirajNaziv(f.ekipa));
  if (o && o.kategorija) { f.ekipa = o.ime; f.kategorija = o.kategorija; }
};
const kategorijeEkipe = (n) => [...new Set(utakmice.value
  .filter((u) => narudzbaUUtakmici({ ekipa: n.ekipa }, u))
  .map((u) => osnovnaKategorija(u.kategorija)))];
const rucniDatum = ref(false);
const utakmicePoDanima = computed(() => {
  const poDanu = new Map();
  [...utakmice.value]
    .sort((a, b) => (a.datum || '').localeCompare(b.datum || '') || (a.vrijeme || '').localeCompare(b.vrijeme || ''))
    .forEach((u) => {
      const k = u.datum || '';
      if (!poDanu.has(k)) poDanu.set(k, []);
      poDanu.get(k).push(u);
    });
  return [...poDanu].map(([datum, lista]) => {
    // prijedlog za službeno fotkanje: 2. poluvrijeme jedne utakmice pa 1. poluvrijeme iduće (izmjenjuju se ljudi)
    const prijedlog = {};
    lista.filter((u) => u.fotkam).forEach((u, i) => { prijedlog[u.id] = i % 2 === 0 ? 2 : 1; });
    const fotkaneEkipe = new Set();
    lista.forEach((u) => {
      ['A', 'B'].forEach((str) => { if (u[`fotkana${str}`] && u[`ekipa${str}`]) fotkaneEkipe.add(kljucTima(u[`ekipa${str}`], u.kategorija)); });
    });
    return { datum, utakmice: lista, prijedlog, ekipa: fotkaneEkipe.size };
  });
});

// ---------- kalendar: tjedni u kojima ima utakmica, prikazuje se samo odabrani dan ----------
const odabraniDan = ref(null); // null = automatski, 'svi' = svi dani, '' = utakmice bez datuma
const aktivniDan = computed(() => {
  const dani = utakmicePoDanima.value.map((d) => d.datum);
  if (odabraniDan.value === 'svi' || dani.includes(odabraniDan.value)) return odabraniDan.value;
  const sDatumom = dani.filter(Boolean);
  return sDatumom.find((d) => d >= danas()) ?? sDatumom[sDatumom.length - 1] ?? '';
});
const prikazaniDani = computed(() => (aktivniDan.value === 'svi' ? utakmicePoDanima.value : utakmicePoDanima.value.filter((d) => d.datum === aktivniDan.value)));
const kalendar = computed(() => {
  const poDatumu = new Map(utakmicePoDanima.value.filter((d) => d.datum).map((d) => [d.datum, d.utakmice]));
  const tjedni = new Map();
  [...poDatumu.keys()].forEach((datum) => {
    const pon = new Date(`${datum}T12:00:00`);
    pon.setDate(pon.getDate() - ((pon.getDay() + 6) % 7));
    const dani = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(pon);
      d.setDate(d.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const lista = poDatumu.get(iso) || [];
      return { datum: iso, broj: `${d.getDate()}.`, ukupno: lista.length, fotkam: lista.filter((u) => u.fotkam || narudzbeUtakmice(u).length).length };
    });
    tjedni.set(dani[0].datum, dani);
  });
  return [...tjedni.values()].flat();
});

const formaUtakmice = ref(null);
const otvoriUtakmicu = (u = null) => {
  formaUtakmice.value = u
    ? { id: u.id, datum: u.datum || '', vrijeme: u.vrijeme || '', ekipaA: u.ekipaA || '', ekipaB: u.ekipaB || '', teren: u.teren || '', fotkam: !!u.fotkam }
    : { id: null, datum: /^\d{4}-/.test(aktivniDan.value || '') ? aktivniDan.value : danas(), vrijeme: '', ekipaA: '', ekipaB: '', teren: '', fotkam: true };
};
const spremiUtakmicu = async () => {
  const f = formaUtakmice.value;
  const ok = await spremi('turnir-utakmice', f.id, {
    datum: f.datum, vrijeme: f.vrijeme, ekipaA: f.ekipaA.trim(), ekipaB: f.ekipaB.trim(), teren: f.teren.trim(), fotkam: f.fotkam
  }, 'Utakmica nije spremljena.');
  if (ok) {
    if (odabraniDan.value !== 'svi') odabraniDan.value = f.datum; // pokaži dan na kojem je spremljena utakmica
    formaUtakmice.value = null;
  }
};

// ==================== 3. FOTKANJE EKIPA ====================
const filteriNarudzbi = [
  { id: 'sve', naziv: 'Sve' },
  { id: 'napraviti', naziv: 'Za napraviti' },
  { id: 'neplaceno', naziv: 'Nije plaćeno' }
];
const filterNarudzbi = ref('sve');
const jeGotova = (n) => terminiNarudzbe(n).every((t) => !!n[t.polje]);
const narudzbeGotove = computed(() => narudzbe.value.filter(jeGotova).length);
const narudzbeNeplacene = computed(() => narudzbe.value.filter((n) => !n.placeno).length);
const cijenaNarudzbe = (n) => (n.cijena === null || n.cijena === undefined || n.cijena === '' ? Number(cijenaFotkanja.value) || 0 : Number(n.cijena) || 0);
const zaradaPlaceno = computed(() => narudzbe.value.filter((n) => n.placeno).reduce((z, n) => z + cijenaNarudzbe(n), 0));
const zaradaNeplaceno = computed(() => narudzbe.value.filter((n) => !n.placeno).reduce((z, n) => z + cijenaNarudzbe(n), 0));
const uredujeCijenu = ref(false);
const novaCijena = ref(15);
const urediCijenu = () => { novaCijena.value = cijenaFotkanja.value; uredujeCijenu.value = true; };
const spremiCijenu = async () => {
  const v = Math.max(0, Number(novaCijena.value) || 0);
  uredujeCijenu.value = false;
  try {
    await setDoc(doc(db, 'turnir-postavke', 'glavno'), { cijenaFotkanja: v }, { merge: true });
  } catch (e) {
    console.error(e);
    obavijesti('Cijena nije spremljena.', 'greska');
  }
};
const narudzbeFiltrirane = computed(() => {
  let lista = narudzbe.value;
  if (filterNarudzbi.value === 'napraviti') lista = lista.filter((n) => !jeGotova(n));
  if (filterNarudzbi.value === 'neplaceno') lista = lista.filter((n) => !n.placeno);
  return poredajNarudzbe(lista, terminiNarudzbe);
});

const formaNarudzbe = ref(null);
const otvoriNarudzbu = (n = null) => {
  rucniDatum.value = !!(n && (n.datum1 || n.datum2));
  formaNarudzbe.value = n
    ? {
        id: n.id, terminiOd: terminiOd(n), cijena: n.cijena ?? '', ekipa: n.ekipa || '', kategorija: n.kategorija || '', datum1: n.datum1 || '', vrijeme1: n.vrijeme1 || '', datum2: n.datum2 || '', vrijeme2: n.vrijeme2 || '',
        kontaktIme: n.kontaktIme || '', kontaktMob: n.kontaktMob || '', napomena: n.napomena || '',
        napravljeno1: !!n.napravljeno1, napravljeno2: !!n.napravljeno2, napravljeno3: !!n.napravljeno3, napravljeno4: !!n.napravljeno4,
        brojUtakmica: brojUtakmica(n) || terminiNarudzbe(n).length, placeno: !!n.placeno
      }
    : {
        id: null, terminiOd: granicaTermina(new Date()), cijena: '', ekipa: '', kategorija: '', datum1: '', vrijeme1: '', datum2: '', vrijeme2: '',
        kontaktIme: '', kontaktMob: '', napomena: '', napravljeno1: false, napravljeno2: false, napravljeno3: false, napravljeno4: false, brojUtakmica: 1, placeno: false
      };
};
const spremiNarudzbu = async () => {
  const f = formaNarudzbe.value;
  const ok = await spremi('turnir-narudzbe', f.id, {
    ekipa: f.ekipa.trim(), kategorija: f.kategorija, terminiOd: f.terminiOd,
    cijena: f.cijena === '' || f.cijena === null ? null : Math.max(0, Number(f.cijena) || 0), datum1: f.datum1, vrijeme1: f.vrijeme1, datum2: f.datum2, vrijeme2: f.datum2 ? f.vrijeme2 : '',
    kontaktIme: f.kontaktIme.trim(), kontaktMob: f.kontaktMob.trim(), napomena: f.napomena.trim(),
    brojUtakmica: f.brojUtakmica,
    napravljeno1: f.napravljeno1, napravljeno2: f.napravljeno2, napravljeno3: f.napravljeno3, napravljeno4: f.napravljeno4, placeno: f.placeno
  }, 'Ekipa nije spremljena.');
  if (ok) formaNarudzbe.value = null;
};

// ==================== PREBACIVANJE U PRIHODE (na kraju turnira) ====================
const KRAJ_TURNIRA = '2027-01-07'; // prije ovog dana prebacivanje je zaključano
const prihodiTurnira = ref(null); // null dok se ne učitaju, da se gumb ne pokaže prerano
const prebaceno = computed(() => (prihodiTurnira.value || []).length > 0);
const potvrdaPrihoda = ref(false);
const prebacuje = ref(false);
const naCent = (v) => Math.round(v * 100) / 100;

// Sati plaća organizator, a ekipe svaka za sebe: zato su odvojeni prihodi, da plaćeno/neplaćeno bude točno.
// ID-evi su stalni, pa se isti prihod ne može upisati dvaput.
const stavkeZaPrihode = computed(() => [
  { id: 'turnir-2026-sati', opis: `Radni sati (${formatSati(ukupnoSati.value)})`, nazivEventa: 'Turnir Lapovci: radni sati', imeIPrezime: 'Turnir Lapovci', cijena: naCent(ukupnoZarada.value), placeno: false },
  { id: 'turnir-2026-ekipe-placeno', opis: 'Fotkanje ekipa', nazivEventa: 'Turnir Lapovci: fotkanje ekipa', imeIPrezime: 'Ekipe s turnira', cijena: naCent(zaradaPlaceno.value), placeno: true },
  { id: 'turnir-2026-ekipe-neplaceno', opis: 'Fotkanje ekipa', nazivEventa: 'Turnir Lapovci: fotkanje ekipa (čeka uplatu)', imeIPrezime: 'Ekipe s turnira', cijena: naCent(zaradaNeplaceno.value), placeno: false }
].filter((x) => x.cijena > 0));

const prebaciUPrihode = async () => {
  if (prebacuje.value || prebaceno.value || !stavkeZaPrihode.value.length || danas() < KRAJ_TURNIRA) return;
  prebacuje.value = true;
  try {
    const pocetak = [...smjene.value, ...utakmice.value].map((x) => x.datum).filter(Boolean).sort()[0] || KRAJ_TURNIRA;
    const upis = writeBatch(db); // sve ili ništa
    stavkeZaPrihode.value.forEach(({ id, nazivEventa, imeIPrezime, cijena, placeno }) => {
      upis.set(doc(db, 'prihodi', id), {
        nazivEventa, imeIPrezime, cijena, placeno,
        datumSnimanja: pocetak, datumZavrsetak: KRAJ_TURNIRA,
        putniTrosak: 0, danoBratu: 0, suradnici: [], lokacija: '', izTurnira: true
      });
    });
    await upis.commit();
    potvrdaPrihoda.value = false;
    javiWidgetu();
    obavijesti('Turnir je prebačen u Prihode.');
  } catch (e) {
    console.error(e);
    obavijesti('Prebacivanje u Prihode nije uspjelo.', 'greska');
  } finally {
    prebacuje.value = false;
  }
};

const neplaceniPrihodDijela = computed(() => (prihodiTurnira.value || []).find((p) =>
  !p.placeno && p.id === (dio.value === 'sati' ? 'turnir-2026-sati' : 'turnir-2026-ekipe-neplaceno')));
const oznaciPlacenim = async () => {
  const prihod = neplaceniPrihodDijela.value;
  if (!prihod || prebacuje.value) return;
  prebacuje.value = true;
  try {
    await updateDoc(doc(db, 'prihodi', prihod.id), { placeno: true });
    javiWidgetu();
    obavijesti('Označeno kao plaćeno u Prihodima.');
  } catch (e) {
    console.error(e);
    obavijesti('Promjena nije spremljena.', 'greska');
  } finally {
    prebacuje.value = false;
  }
};
</script>

<style scoped>
.oznaka-prebaceno, .prebaci-zakljucano { display: inline-flex; align-items: center; gap: 6px; font-size: 0.88rem; font-weight: 500; color: var(--success); }
.oznaka-prebaceno.neplaceno { color: var(--danger); }
.prebaci-zakljucano { color: var(--text-muted); }
.oznaka-prebaceno .material-icons, .prebaci-zakljucano .material-icons { font-size: 18px; }
.stavke-prihoda { list-style: none; margin: 0 0 12px; padding: 0; }
.stavke-prihoda li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--border-color); }
.stavke-prihoda .mutno { display: block; }
.stavke-prihoda strong { white-space: nowrap; }
.stavke-prihoda .ukupno { border-bottom: none; color: var(--accent); }
.kalendar { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.kal-ime { text-align: center; font-size: 0.72rem; color: var(--text-muted); }
.kal-dan {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-width: 0; min-height: 68px; padding: 6px 2px;
  border: 1px solid var(--border-color); border-radius: 10px; background: var(--bg-card); color: var(--text-heading); font: inherit; line-height: 1.15; cursor: pointer;
}
.kal-dan strong { font-size: 1.05rem; }
.kal-dan.prazan { border-color: transparent; background: none; color: var(--text-muted); opacity: 0.55; cursor: default; }
.kal-dan.prosao:not(.odabran) { opacity: 0.6; }
.kal-dan.danas strong { text-decoration: underline; text-underline-offset: 3px; }
button.kal-dan:hover { border-color: var(--accent); }
button.kal-dan:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.kal-utakmica { font-size: 0.7rem; white-space: nowrap; color: var(--text-muted); }
.kal-fotkam { display: inline-flex; align-items: center; gap: 2px; min-height: 14px; font-size: 0.75rem; font-weight: 700; color: var(--accent); }
.kal-fotkam .material-icons { font-size: 14px; }
.kal-dan.odabran { background: var(--accent); border-color: var(--accent); }
.kal-dan.odabran, .kal-dan.odabran .kal-utakmica, .kal-dan.odabran .kal-fotkam { color: var(--on-accent); }
.kal-ispod { display: flex; align-items: center; gap: 8px; margin: 10px 0 18px; }
.kal-ispod .mutno { display: inline-flex; align-items: center; gap: 4px; margin-right: auto; }
.kal-ispod .material-icons { font-size: 15px; }
.promjene-rasporeda { list-style: none; margin: 10px 0 0; padding: 0; max-height: 260px; overflow-y: auto; display: grid; gap: 8px; }
.promjene-rasporeda li { padding: 8px 10px; border: 1px solid var(--border-color); border-radius: 10px; overflow-wrap: anywhere; }
.promjene-rasporeda .mutno { display: block; }
.promjena-fotkam { margin-left: 6px; font-size: 12px; font-weight: 700; color: var(--accent, #b8860b); }
.turnir { font-family: var(--font-sans); }

.tabovi { margin-bottom: 18px; }

.loading-container { text-align: center; padding: 60px 0; color: var(--text-muted); }
.spinning { animation: spin 1s linear infinite; display: inline-block; font-size: 28px; }
@keyframes spin { to { transform: rotate(360deg); } }

.kartice { margin-bottom: 16px; }

.iznos-gumb {
  display: inline-flex; align-items: center; gap: 6px;
  background: none; border: none; padding: 0; cursor: pointer; font: inherit; color: inherit;
}
.iznos-gumb .material-icons { font-size: 16px; color: var(--text-muted); }
.satnica-uredi { display: flex; gap: 6px; align-items: center; }
.satnica-uredi input {
  width: 90px; padding: 6px 8px; border: 1px solid var(--border-color); border-radius: 6px;
  background: var(--bg-page); color: var(--text-body); font-size: 1rem;
}

.sekcija {
  background-color: var(--glass-bg);
  background-image: var(--glass-sheen);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-card);
  box-shadow: var(--glass-shadow);
  padding: 18px;
  margin-bottom: 18px;
}
.sekcija-zaglavlje { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 14px; flex-wrap: wrap; }
.sekcija-zaglavlje h2 { margin: 0; font-size: 1.1rem; font-weight: 600; color: var(--text-heading); }
.sekcija-zaglavlje h2 .mutno { font-size: 0.8rem; font-weight: 500; margin-left: 6px; white-space: nowrap; }

.prazno { margin: 0; color: var(--text-muted); font-size: 0.9rem; }
.mutno { color: var(--text-muted); }
.sitno { font-size: 0.8rem; margin: -6px 0 14px; }

.popis { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.redak {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 10px 12px; border-radius: var(--radius-small, 10px); background: var(--bg-card-muted);
}
.redak.iskljuceno { opacity: 0.55; }
.redak-glavno { display: flex; flex-direction: column; gap: 2px; min-width: 0; color: var(--text-heading); }
.redak-glavno .mutno { font-size: 0.82rem; }
.napomena { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.redak-desno { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }

.znacka {
  padding: 3px 10px; border-radius: 999px; font-size: 0.8rem; font-weight: 700;
  background: var(--accent-tint); color: var(--accent);
}
.iznos-mali { font-size: 0.85rem; color: var(--text-heading); font-weight: 600; min-width: 70px; text-align: right; }

.gumb-ikona {
  width: 34px; height: 34px; display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid var(--border-color); border-radius: 50%; background: var(--bg-card); color: var(--accent); cursor: pointer;
}
.gumb-ikona .material-icons { font-size: 18px; }
.gumb-ikona.obrisi { color: var(--danger); }
.gumb-ikona.malo { width: 26px; height: 26px; border: none; background: transparent; }
.gumb-ikona.malo .material-icons { font-size: 16px; }

/* službeno fotkanje */
.pregled-ekipa > summary { list-style: none; cursor: pointer; margin-bottom: 0; }
.pregled-ekipa > summary::-webkit-details-marker { display: none; }
.pregled-ekipa[open] > summary { margin-bottom: 14px; }
.pregled-ekipa h2 { display: flex; align-items: center; gap: 4px; }
.strelica { font-size: 22px; color: var(--accent); transition: transform 0.15s ease; }
.pregled-ekipa[open] .strelica { transform: rotate(90deg); }
.malo-oznaka { margin: 0; font-size: 13px; }
.kategorija-ekipa + .kategorija-ekipa { margin-top: 14px; }
.kategorija-ekipa .dan-naslov .mutno { font-weight: 500; margin-left: 4px; }
.ekipa-klik { cursor: pointer; font: inherit; text-align: left; width: 100%; }
.ekipa-klik:hover { border-color: var(--border-color); }
.kvacica-ikona { font-size: 18px; color: var(--text-muted); }
.ekipa.gotovo .kvacica-ikona { color: var(--success, #3fb950); }
.ekipa-datum { font-size: 0.72rem; color: var(--text-muted); flex-shrink: 0; }
.sitno-prazno { font-size: 0.8rem; }
.dan-zaglavlje { display: flex; align-items: center; gap: 6px 14px; flex-wrap: wrap; margin-bottom: 8px; }
.dan-zaglavlje .dan-naslov { margin: 0; }
.dan-statistika { font-size: 0.78rem; color: var(--text-muted); }
.fotki-dan { display: inline-flex; align-items: center; gap: 6px; font-size: 0.78rem; color: var(--text-muted); margin-left: auto; }
.fotki-dan input {
  width: 58px; padding: 4px 6px; border: 1px solid var(--border-color); border-radius: 6px;
  background: var(--bg-page); color: var(--text-heading); font-size: 0.85rem; text-align: center;
}
.fotki-dan.dosta input { border-color: var(--success, #3fb950); color: var(--success, #3fb950); font-weight: 700; }
.ekipe-utakmice { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
.ekipa-gumb {
  display: inline-flex; align-items: center; gap: 4px; padding: 5px 10px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-heading); font-size: 0.8rem; font-weight: 600;
  max-width: 100%; text-align: left;
}
.ekipa-gumb .material-icons { font-size: 16px; color: var(--text-muted); flex-shrink: 0; }
.ekipa-gumb.gotovo { border-color: var(--success, #3fb950); color: var(--success, #3fb950); }
.ekipa-gumb.gotovo .material-icons { color: var(--success, #3fb950); }
.prijedlog-pol {
  padding: 4px 8px; border-radius: 8px; border: 1px dashed var(--accent); color: var(--accent);
  font-size: 0.75rem; font-weight: 700; white-space: nowrap;
}

/* ekipe */
.ekipe { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px; }
.ekipa {
  display: flex; align-items: center; gap: 6px; padding: 6px 6px 6px 8px;
  border-radius: var(--radius-small, 10px); background: var(--bg-card-muted); border: 1px solid transparent;
}
.ekipa.gotovo { border-color: color-mix(in srgb, var(--success, #3fb950) 45%, transparent); }
.ekipa-naziv { flex: 1; min-width: 0; color: var(--text-heading); font-size: 0.9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kvacica { background: none; border: none; padding: 2px; cursor: pointer; color: var(--text-muted); display: flex; }
.ekipa.gotovo .kvacica { color: var(--success, #3fb950); }

/* raspored */
.dan + .dan { margin-top: 16px; }
.dan-naslov { margin: 0 0 8px; font-size: 0.85rem; font-weight: 600; color: var(--accent); }
.prekidac {
  display: inline-flex; align-items: center; gap: 5px; padding: 6px 10px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-muted); font-size: 0.8rem; font-weight: 600;
}
.prekidac .material-icons { font-size: 16px; }
.prekidac.ukljuceno { background: var(--accent-tint); color: var(--accent); border-color: var(--accent); }

.redak.naruceno { box-shadow: inset 3px 0 0 var(--accent); }
.naruceno-oznaka { display: inline-flex; align-items: center; gap: 4px; font-size: 0.78rem; font-weight: 600; margin-top: 2px; }
.naruceno-oznaka .material-icons { font-size: 14px; }
.naruceno-oznaka.uspjeh { color: var(--success, #3fb950); }
.naruceno-oznaka.opasnost { color: var(--danger); }
.u-rasporedu { display: flex; align-items: flex-start; gap: 6px; font-size: 0.83rem; color: var(--text-body); }
.u-rasporedu .material-icons { font-size: 16px; color: var(--accent); margin-top: 1px; }
.u-rasporedu strong { color: var(--text-heading); }
.uvod { margin: 0 0 14px; }
.loading-container.malo { padding: 20px 0; }
.dani-uvoz { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; padding-left: 4px; }
.dani-uvoz .oznaka-kvacica { font-size: 13px; margin-bottom: 10px; }
.oznaka-kvacica.sve { font-weight: 600; padding-bottom: 10px; border-bottom: 1px solid var(--border-color); }
.greska { color: var(--danger); font-size: 0.88rem; margin: 0 0 12px; }
.uspjeh-poruka { color: var(--success, #3fb950); font-weight: 600; font-size: 0.9rem; margin: 4px 0 12px; }
.iz-rasporeda-okvir { background: var(--bg-card-muted); border-radius: 8px; padding: 10px 12px; margin-bottom: 12px; font-size: 0.85rem; color: var(--text-body); }
.iz-rasporeda-okvir strong { display: flex; align-items: center; gap: 6px; color: var(--text-heading); margin-bottom: 4px; }
.iz-rasporeda-okvir strong .material-icons { font-size: 16px; color: var(--accent); }
.iz-rasporeda-okvir ul { margin: 0 0 6px; padding-left: 22px; }
.iz-rasporeda-okvir li { margin: 2px 0; }
.upozorenje-tekst { color: var(--danger); font-weight: 600; }
.link-gumb.rucno { display: block; padding: 0; margin: 0 0 16px; font-size: 0.85rem; }
.link-gumb { background: none; border: none; color: var(--accent); cursor: pointer; font: inherit; font-weight: 600; padding: 0 0 0 6px; text-decoration: underline; }

/* narudžbe */
.filteri { display: flex; gap: 8px; margin-bottom: 12px; flex-wrap: wrap; }
.filter {
  padding: 6px 14px; border-radius: 999px; border: 1px solid var(--border-color); background: var(--bg-card);
  color: var(--text-muted); cursor: pointer; font-size: 0.85rem; font-weight: 600;
}
.filter.aktivan { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }

.narudzba { padding: 12px; border-radius: var(--radius-small, 10px); background: var(--bg-card-muted); display: flex; flex-direction: column; gap: 10px; }
.narudzba-vrh { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.narudzba-naziv { color: var(--text-heading); font-size: 1rem; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.znacka-gumb {
  display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 999px; cursor: pointer;
  font-size: 0.78rem; font-weight: 700; border: 1px solid currentColor; background: transparent; flex-shrink: 0;
}
.znacka-gumb .material-icons { font-size: 15px; }
.znacka-gumb.uspjeh { color: var(--success, #3fb950); }
.znacka-gumb.opasnost { color: var(--danger); }

.termini { display: flex; gap: 8px; flex-wrap: wrap; }
.termin {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 8px; cursor: pointer;
  border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-heading); font-size: 0.85rem;
}
.termin .material-icons { font-size: 18px; color: var(--text-muted); }
.iz-rasporeda { font-size: 0.68rem; color: var(--text-muted); border: 1px solid var(--border-color); border-radius: 999px; padding: 0 6px; }
.termin.gotovo { border-color: var(--success, #3fb950); }
.termin.gotovo .material-icons { color: var(--success, #3fb950); }

.narudzba-dno { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-size: 0.85rem; }
.kontakt { display: inline-flex; align-items: center; gap: 4px; color: var(--text-body); }
.kontakt .material-icons { font-size: 16px; color: var(--text-muted); }
.kontakt.link { color: var(--accent); text-decoration: none; }
.kontakt.link .material-icons { color: var(--accent); }
.razmak { flex: 1; }

/* prozori */
.prekrivka-modala {
  position: fixed; inset: 0; background: rgba(3, 3, 3, 0.6);
  display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 16px;
}
.modal {
  background-color: var(--bg-card); box-shadow: var(--glass-shadow); border-radius: var(--radius-card);
  width: 100%; max-width: 460px; max-height: 100%; overflow-y: auto;
}
.zaglavlje-modala {
  background-color: var(--bg-card); border-bottom: 1px solid var(--border-color); color: var(--text-heading);
  padding: 16px 20px; display: flex; justify-content: space-between; align-items: center;
}
.zaglavlje-modala h3, .zaglavlje-modala h2 { margin: 0; font-size: 18px; }
.gumb-zatvaranja { background: transparent; color: var(--text-heading); border: none; font-size: 22px; cursor: pointer; }
.forma { padding: 20px; }
.grupa-polja { margin-bottom: 16px; }
.grupa-polja label, .naslov-polja { display: block; margin-bottom: 6px; font-weight: 500; color: var(--text-heading); font-size: 14px; }
.broj-utakmica { display: flex; gap: 8px; }
.broj-utakmica .filter { flex: 1; min-height: 40px; }
.grupa-polja input, .grupa-polja select, .grupa-polja textarea {
  width: 100%; box-sizing: border-box; padding: 10px; border: 1px solid var(--border-color); border-radius: 6px;
  font-size: 14px; font-family: var(--font-sans); background: var(--bg-page); color: var(--text-body); resize: vertical;
}
.grupa-vrijeme { display: flex; gap: 12px; }
.grupa-vrijeme > div { flex: 1; min-width: 0; }
.pregled-izracuna {
  display: flex; flex-direction: column; gap: 2px; align-items: center; background: var(--bg-card-muted);
  border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; font-weight: 700; font-size: 1.2rem; color: var(--text-heading);
}
.pregled-izracuna small { font-size: 0.8rem; font-weight: 500; color: var(--text-muted); }
.oznaka-kvacica { display: flex; align-items: center; gap: 8px; color: var(--text-heading); font-size: 14px; margin-bottom: 12px; cursor: pointer; }
.oznaka-kvacica input { width: 18px; height: 18px; accent-color: var(--accent); }
.kvacice-forme { margin-bottom: 8px; }
.akcije-forme { display: flex; justify-content: flex-end; gap: 10px; margin-top: 6px; }
.gumb-odustati, .gumb-spremiti, .gumb-potvrditi { padding: 10px 16px; border: none; border-radius: 6px; cursor: pointer; font-weight: 500; }
.gumb-odustati { background: var(--bg-card-muted); color: var(--text-heading); }
.gumb-spremiti { background: var(--accent); color: var(--on-accent); }
.gumb-spremiti:disabled { opacity: 0.5; cursor: default; }
.modal-potvrda {
  background-color: var(--bg-card); box-shadow: var(--glass-shadow); border-radius: var(--radius-card);
  width: 90%; max-width: 420px; overflow: hidden;
}
.sadrzaj-potvrde { padding: 24px; text-align: center; }
.sadrzaj-potvrde .upozorenje { font-size: 44px; color: var(--danger); margin-bottom: 10px; display: block; }
.sadrzaj-potvrde p { color: var(--text-body); }
.gumbovi-potvrde { display: flex; justify-content: center; gap: 12px; padding: 0 24px 24px; }
.gumb-potvrditi { background: var(--danger); color: var(--on-danger); }

@media (max-width: 768px) {
  .sekcija { padding: 14px; }
  .redak { flex-wrap: wrap; }
  .redak-desno { width: 100%; justify-content: flex-end; }
  .iznos-mali { margin-right: auto; text-align: left; min-width: 0; }
  .znacka { order: -1; }
  .prekidac-tekst { display: none; }
  .prekidac { padding: 6px 8px; }
  .fotki-dan { margin-left: 0; }
  .grupa-vrijeme { flex-direction: column; gap: 0; }
  .grupa-vrijeme > div { margin-bottom: 16px; }
  .grupa-vrijeme > div:last-child { margin-bottom: 0; }
}
</style>
