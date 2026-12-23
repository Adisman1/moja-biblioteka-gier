// Moja biblioteka gier: synchronizacja wyborów przez Twój Dysk Google.
// Wklej całość w nowy projekt na https://script.google.com i wdróż jako aplikację internetową
// (Wykonaj jako: Ja, Kto ma dostęp: Każdy). KLUCZ działa jak hasło: nie pokazuj go nikomu.
// Wybory leżą w pliku „moja-biblioteka-gier-wybory.json” na Twoim Dysku, a raz dziennie powstaje kopia
// w folderze „moja-biblioteka-gier kopie” (trzymanych jest 30 ostatnich).
const KLUCZ = '__KLUCZ__';
const NAZWA = 'moja-biblioteka-gier-wybory.json';

function plik_() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('plik');
  if (id) {
    try {
      const f = DriveApp.getFileById(id);
      if (!f.isTrashed()) return f;
    } catch (e) {}
  }
  const f = DriveApp.createFile(NAZWA, JSON.stringify({ v: 1, s: {}, x: {}, w: '' }), 'application/json');
  p.setProperty('plik', f.getId());
  return f;
}
const czas_ = (v) => +String(v).split('|')[1] || 0;
const odpowiedz_ = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const czytaj_ = (f) => {
  const d = JSON.parse(f.getBlob().getDataAsString() || '{}');
  d.s = d.s || {};
  d.x = d.x || {};
  return d;
};

// Odczyt: ?k=KLUCZ (wybory) albo ?k=KLUCZ&co=w (gotowa lista dla wtyczki do sklepów)
function doGet(e) {
  if ((e.parameter.k || '') !== KLUCZ) return odpowiedz_({ ok: false, blad: 'zły klucz' });
  const d = czytaj_(plik_());
  if (e.parameter.co === 'w') return odpowiedz_({ ok: true, w: d.w || '' });
  return odpowiedz_({ ok: true, s: d.s, x: d.x, ts: d.ts || 0 });
}

// Zapis: biblioteka wysyła zmienione wybory; scalam je z plikiem (wygrywa nowszy wpis) i odsyłam całość
function doPost(e) {
  if ((e.parameter.k || '') !== KLUCZ) return odpowiedz_({ ok: false, blad: 'zły klucz' });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const f = plik_();
    const d = czytaj_(f);
    const we = JSON.parse((e.postData && e.postData.contents) || '{}');
    let zm = false;
    for (const K in we.s || {}) {
      if (!/^[\w-]{1,24}$/.test(K) || !we.s[K] || typeof we.s[K] !== 'object') continue;
      const m = (d.s[K] = d.s[K] || {});
      for (const i in we.s[K]) {
        const v = String(we.s[K][i]);
        if (/^\w{2,12}$/.test(i) && /^[ymn]?\|\d+$/.test(v) && czas_(v) > czas_(m[i])) {
          m[i] = v;
          zm = true;
        }
      }
    }
    for (const k in we.x || {})
      if (/^bx-[\w-]{1,30}$/.test(k) && Array.isArray(we.x[k])) {
        const s = new Set(d.x[k] || []),
          n0 = s.size;
        for (const a of we.x[k]) if (typeof a === 'string' && a.length < 300) s.add(a);
        if (s.size !== n0) {
          d.x[k] = [...s];
          zm = true;
        }
      }
    if (typeof we.w === 'string' && we.w) {
      try {
        const a = JSON.parse(we.w),
          b = d.w ? JSON.parse(d.w) : null;
        if (a.v === 1 && Array.isArray(a.gry) && (!b || (+a.ts || 0) > (+b.ts || 0))) {
          d.w = we.w;
          zm = true;
        }
      } catch (x) {}
    }
    if (zm) {
      d.v = 1;
      d.ts = Date.now();
      f.setContent(JSON.stringify(d));
      kopiaDzienna_(f);
    }
    return odpowiedz_({ ok: true, s: d.s, x: d.x, ts: d.ts || 0 });
  } finally {
    lock.releaseLock();
  }
}

function kopiaDzienna_(f) {
  const p = PropertiesService.getScriptProperties();
  const dzis = Utilities.formatDate(new Date(), 'Europe/Warsaw', 'yyyy-MM-dd');
  if (p.getProperty('kopia') === dzis) return;
  const it = DriveApp.getFoldersByName('moja-biblioteka-gier kopie');
  const dir = it.hasNext() ? it.next() : DriveApp.createFolder('moja-biblioteka-gier kopie');
  f.makeCopy('wybory-' + dzis + '.json', dir);
  p.setProperty('kopia', dzis);
  const l = [];
  const fi = dir.getFiles();
  while (fi.hasNext()) l.push(fi.next());
  l.sort((a, b) => b.getDateCreated() - a.getDateCreated())
    .slice(30)
    .forEach((x) => x.setTrashed(true));
}

// Do sprawdzenia w edytorze (Uruchom → test): tworzy plik na Dysku i prosi o uprawnienia
function test() {
  Logger.log('Plik z wyborami: ' + plik_().getUrl());
}
