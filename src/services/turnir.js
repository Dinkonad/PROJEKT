// Turnir: uvoz rasporeda sa stranice turnira preko backenda (garmin turnir.py).
import { auth } from './firebase.js';

const BACKEND_URL = (import.meta.env.VITE_GARMIN_BACKEND_URL || '').replace(/\/+$/, '');

export async function dohvatiRaspored(datum) {
  if (!BACKEND_URL) throw new Error('Backend adresa nije postavljena.');
  if (!auth.currentUser) throw new Error('Nisi prijavljen.');
  const token = await auth.currentUser.getIdToken();
  const kontrola = new AbortController();
  const odbrojavanje = setTimeout(() => kontrola.abort(), 70000);
  try {
    const odgovor = await fetch(`${BACKEND_URL}/turnir/raspored?datum=${encodeURIComponent(datum)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: kontrola.signal
    });
    const tijelo = await odgovor.json().catch(() => null);
    if (!odgovor.ok) throw new Error(tijelo?.detail || `Greška ${odgovor.status}`);
    return tijelo;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Server predugo odgovara (Render se možda budi). Pokušaj ponovno.');
    throw e;
  } finally {
    clearTimeout(odbrojavanje);
  }
}
