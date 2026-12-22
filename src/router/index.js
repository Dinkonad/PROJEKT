import { createRouter, createWebHistory } from 'vue-router';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { navStavke } from '../config/navigacija.js';
import { jeDopusten, smijeNa, pocetnaStranica } from '../config/admin.js';

import LoginPage from '../components/LoginPage.vue';
import AdminDashboard from '../components/ADashboard.vue';
import PrihodiView from '../components/APrihodi.vue';
import OpremaView from '../components/AOprema.vue';
import ABiznisbaza from '../components/ABiznisbaza.vue';
import ASifre from '../components/ASifre.vue';
import AAuto from '../components/AAuto.vue';
import AZdravlje from '../components/AZdravlje.vue';
import aKarte from '../components/aKarte.vue';
import aKorisnilinkovi from '../components/aKorisnilinkovi.vue';
import ABiljeske from '../components/ABiljeske.vue';
import AGalerije from '../components/AGalerije.vue';
import AGalerija from '../components/AGalerija.vue';
import AKalendar from '../components/AKalendar.vue';
import AMreze from '../components/AMreze.vue';
import ATurnir from '../components/ATurnir.vue';

const routes = [
  {
    path: '/',
    redirect: '/login'
  },
  {
    path: '/login',
    name: 'Login',
    component: LoginPage
  },
  {
    // stari link iz vremena kad je postojao klijentski dio - sada postoji samo admin
    path: '/dashboard',
    redirect: '/admin'
  },
  {
    path: '/admin',
    name: 'AdminDashboard',
    component: AdminDashboard,
    meta: { requiresAuth: true, requiresAdmin: true },
    children: [
      {
        path: 'prihodi',
        name: 'Prihodi',
        component: PrihodiView,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        path: 'oprema',
        name: 'Oprema',
        component: OpremaView,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        path: 'biznisbaza',
        name: 'BiznisBaza',
        component: ABiznisbaza,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        path: 'karte',
        name: 'Karte',
        component: aKarte,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        path: 'sifre',
        name: 'Sifre',
        component: ASifre,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        path: 'auto',
        name: 'Auto',
        component: AAuto,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        path: 'zdravlje',
        name: 'Zdravlje',
        component: AZdravlje,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        path: 'korisni-linkovi',
        name: 'KorisniLinkovi',
        component: aKorisnilinkovi,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        path: 'biljeske',
        name: 'Biljeske',
        component: ABiljeske,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        path: 'galerije',
        name: 'Galerije',
        component: AGalerije,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        path: 'galerije/:id',
        name: 'Galerija',
        component: AGalerija,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        // stari naziv stranice (Kreativna zona) - stari linkovi i prečaci i dalje rade
        path: 'kreativna-zona',
        redirect: '/admin/biljeske'
      },
      {
        path: 'kalendar',
        name: 'Kalendar',
        component: AKalendar,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        path: 'turnir',
        name: 'Turnir',
        component: ATurnir,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        path: 'drustvene-mreze',
        name: 'DrustveneMreze',
        component: AMreze,
        meta: { requiresAuth: true, requiresAdmin: true }
      },
      {
        // stari link iz prve verzije
        path: 'youtube',
        redirect: '/admin/drustvene-mreze'
      }
    ]
  }
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
});

let currentUser = null;
// Kod osvježavanja Firebase tek za trenutak vrati prijavu. Dok to ne stigne, router čeka
// (inače bi te poslao na prijavu, a prijava dalje na /admin, pa bi izgubio stranicu na kojoj si bio).
let javiPrijavu;
const prijavaSpremna = new Promise((resolve) => { javiPrijavu = resolve; });
onAuthStateChanged(getAuth(), (user) => {
  currentUser = user;
  javiPrijavu();
});

router.beforeEach(async (to) => {
  const requiresAuth = to.matched.some(record => record.meta.requiresAuth);
  const requiresAdmin = to.matched.some(record => record.meta.requiresAdmin);
  if (requiresAuth || requiresAdmin) await prijavaSpremna;

  if ((requiresAuth && !currentUser) || (requiresAdmin && currentUser && !jeDopusten(currentUser))) {
    // nakon prijave vrati na stranicu koju je htio otvoriti
    return { path: '/login', query: to.fullPath !== '/admin' ? { natrag: to.fullPath } : {} };
  }
  // suradnik smije samo na svoje stranice; sve ostalo ga vodi na njegovu početnu
  if (requiresAdmin && !smijeNa(currentUser, to.path)) return pocetnaStranica(currentUser);
  return true;
});

// naslov kartice u pregledniku i u povijesti: "Prihodi · Nagy Photos"
router.afterEach((to) => {
  const stavka = navStavke.find(n => n.to === to.path);
  const naziv = stavka ? stavka.label : (to.path === '/login' ? 'Prijava' : '');
  document.title = naziv ? `${naziv} · Nagy Photos` : 'Nagy Photos';
});

export default router;