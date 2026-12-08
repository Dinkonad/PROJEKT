// Pomoćnik za "Preuzmi sve" kao jedan ZIP (Safari, Firefox). Preglednik misli da skida jednu datoteku
// s adrese /__zip/..., a ovaj pomoćnik je puni komadićima koje mu stranica šalje (stranica skida fotke
// iz pohrane i slaže ZIP). Ništa ne ide preko servera i ništa se ne sprema u memoriju više od komadića.
// Sve ostale adrese pomoćnik ne dira.

const cekaju = new Map(); // id -> { port, ime }

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.tip === 'zip' && d.id && e.ports[0]) {
    cekaju.set(d.id, { port: e.ports[0], ime: d.ime || 'galerija.zip', velicina: d.velicina || 0 });
    e.ports[0].postMessage({ tip: 'spreman' });
  }
});

const imeZaZaglavlje = (ime) => {
  const ascii = ime.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(ime)}`;
};

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith('/__zip/')) return;
  const id = url.pathname.split('/')[2];
  const zapis = cekaju.get(id);
  if (!zapis) {
    e.respondWith(new Response('Preuzimanje je isteklo. Vrati se u galeriju i pokušaj ponovno.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
    return;
  }
  cekaju.delete(id);
  const { port, ime } = zapis;

  // stranica šalje komadić tek kad ga preglednik zatraži (pull), pa se memorija ne puni
  let ceka = null;
  port.onmessage = (p) => { if (ceka) { const c = ceka; ceka = null; c(p.data); } };
  const trazi = () => new Promise((r) => { ceka = r; port.postMessage({ tip: 'daj' }); });

  const tok = new ReadableStream({
    start() { port.postMessage({ tip: 'pocelo' }); },
    async pull(kontrola) {
      const d = await trazi();
      if (d.tip === 'dio') kontrola.enqueue(new Uint8Array(d.podaci));
      else if (d.tip === 'kraj') kontrola.close();
      else kontrola.error(new Error(d.poruka || 'prekinuto'));
    },
    cancel() { port.postMessage({ tip: 'odustao' }); }
  }, { highWaterMark: 1 });

  const zaglavlja = {
    'Content-Type': 'application/zip',
    'Content-Disposition': imeZaZaglavlje(ime),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store'
  };
  e.respondWith(new Response(tok, { headers: zaglavlja }));
});
