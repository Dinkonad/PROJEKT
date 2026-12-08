// Tko smije u aplikaciju.
//  * VLASNIK vidi sve (i Face ID je vezan uz njega).
//  * SURADNICI vide samo navedene stranice. Isti popis mora biti u firestore.rules (koje kolekcije smiju)
//    i u backendu (garmin_backend.py: SURADNICI_EMAILI smiju samo u galerije).
export const ADMIN_EMAIL = 'naddinko@gmail.com';

export const SURADNICI = {
  'nagyphoto7@gmail.com': ['/admin/biljeske', '/admin/galerije', '/admin/korisni-linkovi', '/admin/auto', '/admin/oprema']
};

const emailOd = (korisnik) => String(korisnik?.email || '').toLowerCase();

// Vlasnik je prijavljen ili lozinkom/Googleom (email se podudara) ili Face ID-om. Face ID prijava koristi
// prilagođeni token koji backend izdaje samo nakon provjere tvog uređaja, pa takav račun nema ni lozinku
// ni Google profil (providerData je prazan).
export const jeVlasnik = (korisnik) =>
  !!korisnik &&
  (emailOd(korisnik) === ADMIN_EMAIL || ((korisnik.providerData || []).length === 0 && !korisnik.isAnonymous));

// smije li uopće u aplikaciju (vlasnik ili suradnik)
export const jeDopusten = (korisnik) => jeVlasnik(korisnik) || (!!korisnik && !!SURADNICI[emailOd(korisnik)]);

// null = sve stranice; inače popis dopuštenih
export const dopusteneStranice = (korisnik) => (jeVlasnik(korisnik) ? null : SURADNICI[emailOd(korisnik)] || []);

export const smijeNa = (korisnik, putanja) => {
  const dopustene = dopusteneStranice(korisnik);
  if (dopustene === null) return true;
  return dopustene.some((p) => putanja === p || putanja.startsWith(`${p}/`));
};

// prva stranica na koju ide nakon prijave
export const pocetnaStranica = (korisnik) => {
  const dopustene = dopusteneStranice(korisnik);
  return dopustene === null ? '/admin' : (dopustene[0] || '/login');
};
