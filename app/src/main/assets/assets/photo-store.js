/*
 * Ölçü Defteri - fotoğraf deposu.
 * Fotoğraf içerikleri artık proje verisinin (localStorage) içinde tutulmaz:
 *  - Android'de uygulamanın özel klasörüne dosya olarak (AndroidFiles köprüsü),
 *  - tarayıcıda IndexedDB'ye yazılır.
 * Proje verisinde yalnızca {id, date, u} kalır. Böylece fotoğraflar localStorage kotasını doldurmaz.
 */
(function (root) {
  'use strict';
  const DB = 'olcu-defteri-photos', STORE = 'photos';
  const native = () => root.AndroidFiles && typeof root.AndroidFiles.savePhoto === 'function';
  const cache = new Map();
  let dbPromise = null;

  function db() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        if (!root.indexedDB) return reject(new Error('IndexedDB yok'));
        const req = root.indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }
  async function idb(mode, fn) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req && req.result);
      tx.onerror = () => reject(tx.error);
    });
  }

  const isImageDataUrl = (s) => typeof s === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/.test(s);

  async function save(id, dataUrl) {
    if (!isImageDataUrl(dataUrl)) return false;
    try {
      if (native()) { if (!root.AndroidFiles.savePhoto(id, dataUrl)) return false; }
      else await idb('readwrite', (s) => s.put(dataUrl, id));
      cache.set(id, dataUrl);
      return true;
    } catch (_) { return false; }
  }
  async function read(id) {
    if (cache.has(id)) return cache.get(id);
    try {
      const v = native() ? root.AndroidFiles.readPhoto(id) : await idb('readonly', (s) => s.get(id));
      if (isImageDataUrl(v)) { cache.set(id, v); return v; }
    } catch (_) {}
    return '';
  }
  async function remove(id) {
    cache.delete(id);
    try { if (native()) root.AndroidFiles.deletePhoto(id); else await idb('readwrite', (s) => s.delete(id)); } catch (_) {}
  }

  /** Eski sürümlerden kalan, veri içine gömülü (`src`) fotoğrafları depoya taşır. Değişiklik olduysa true. */
  async function migrateInline(data, newId) {
    let changed = false;
    for (const p of data?.projects || []) {
      for (const ph of p.photos || []) {
        if (!ph || !ph.src) continue;
        if (!ph.id) ph.id = newId('ph_');
        if (await save(ph.id, ph.src)) { delete ph.src; changed = true; }
      }
    }
    return changed;
  }

  root.PhotoStore = { save, read, remove, migrateInline, isImageDataUrl };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PhotoStore;
})(typeof window !== 'undefined' ? window : globalThis);
