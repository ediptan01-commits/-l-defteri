/*
 * Ölçü Defteri - kayıt bazlı senkronizasyon yardımcıları.
 *
 * Her proje ve proje içindeki her ölçü / not / iş / fotoğraf bir `id` ve bir `u` (son değişiklik zamanı, ms) taşır.
 * Silinen öğeler `data.deleted[id] = zaman` olarak işaretlenir. İki cihazın verisi birleştirilirken
 * her öğe için en yeni sürüm alınır; silme işareti öğeden yeniyse öğe geri gelmez.
 * Böylece iki telefon aynı hesabı kullandığında biri diğerinin kayıtlarını ezmez.
 */
(function (root) {
  'use strict';
  const LISTS = ['records', 'notes', 'tasks', 'photos'];
  const PREFIX = { records: 'r_', notes: 'n_', tasks: 't_', photos: 'ph_' };
  const TOMBSTONE_TTL = 180 * 24 * 3600 * 1000; // 180 gün

  const newId = (prefix) => prefix + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);

  function ensureIds(data) {
    if (!data || !Array.isArray(data.projects)) return data;
    data.deleted = data.deleted && typeof data.deleted === 'object' ? data.deleted : {};
    const seen = new Set();
    data.projects.forEach((p) => {
      if (!p.id || seen.has(p.id)) p.id = newId('p_');
      seen.add(p.id);
      LISTS.forEach((k) => {
        p[k] = Array.isArray(p[k]) ? p[k] : [];
        p[k].forEach((item) => {
          if (!item || typeof item !== 'object') return;
          if (!item.id || seen.has(item.id)) item.id = newId(PREFIX[k]);
          seen.add(item.id);
        });
      });
    });
    return data;
  }

  // `u` dışındaki içeriğin imzası; değişti mi diye karşılaştırmak için.
  const sig = (obj) => JSON.stringify(obj, (k, v) => (k === 'u' ? undefined : v));
  const projectSig = (p) => {
    const o = {};
    Object.keys(p).forEach((k) => { if (!LISTS.includes(k) && k !== 'u') o[k] = p[k]; });
    return JSON.stringify(o);
  };

  /** Mevcut verinin id -> imza haritası (damgalamadan). */
  function buildIndex(data) {
    const idx = new Map();
    (data?.projects || []).forEach((p) => {
      idx.set(p.id, projectSig(p));
      LISTS.forEach((k) => (p[k] || []).forEach((it) => it && it.id && idx.set(it.id, sig(it))));
    });
    return idx;
  }

  /**
   * Önceki indekse göre değişen/yeni öğelere `u=now`, kaybolan öğelere silme işareti koyar.
   * Yeni indeksi döndürür.
   */
  function stampChanges(data, prevIndex, now = Date.now()) {
    ensureIds(data);
    const idx = new Map();
    data.projects.forEach((p) => {
      const ps = projectSig(p);
      if (!p.u || (prevIndex && prevIndex.get(p.id) !== ps)) p.u = now;
      idx.set(p.id, ps);
      LISTS.forEach((k) => p[k].forEach((it) => {
        if (!it || !it.id) return;
        const s = sig(it);
        if (!it.u || (prevIndex && prevIndex.get(it.id) !== s)) it.u = now;
        idx.set(it.id, s);
      }));
    });
    if (prevIndex) prevIndex.forEach((_, id) => { if (!idx.has(id)) data.deleted[id] = now; });
    // Yeniden eklenen öğenin eski silme işaretini kaldır.
    idx.forEach((_, id) => { if (data.deleted[id] && data.deleted[id] <= now && prevIndex && !prevIndex.has(id)) delete data.deleted[id]; });
    pruneTombstones(data, now);
    return idx;
  }

  function pruneTombstones(data, now = Date.now()) {
    Object.keys(data.deleted || {}).forEach((id) => { if (now - data.deleted[id] > TOMBSTONE_TTL) delete data.deleted[id]; });
  }

  function mergeList(a, b, deleted) {
    const map = new Map();
    const order = [];
    [a || [], b || []].forEach((list) => list.forEach((it) => {
      if (!it || !it.id) return;
      const cur = map.get(it.id);
      if (!cur) { map.set(it.id, it); order.push(it.id); }
      else if ((it.u || 0) > (cur.u || 0)) map.set(it.id, it);
    }));
    return order.map((id) => map.get(id)).filter((it) => !(deleted[it.id] && deleted[it.id] >= (it.u || 0)));
  }

  /** İki veri kopyasını birleştirir. `local.activeId` korunur. Girdileri değiştirmez. */
  function mergeData(local, remote) {
    const L = ensureIds(JSON.parse(JSON.stringify(local || { projects: [] })));
    const R = ensureIds(JSON.parse(JSON.stringify(remote || { projects: [] })));
    const deleted = Object.assign({}, R.deleted || {});
    Object.entries(L.deleted || {}).forEach(([id, t]) => { if (!deleted[id] || t > deleted[id]) deleted[id] = t; });

    const byId = new Map();
    const order = [];
    [L.projects, R.projects].forEach((list) => list.forEach((p) => {
      const cur = byId.get(p.id);
      if (!cur) { byId.set(p.id, { base: p, lists: LISTS.map((k) => [p[k]]) }); order.push(p.id); return; }
      if ((p.u || 0) > (cur.base.u || 0)) cur.base = p;
      LISTS.forEach((k, i) => cur.lists[i].push(p[k]));
    }));

    const projects = order.map((id) => {
      const { base, lists } = byId.get(id);
      const p = Object.assign({}, base);
      LISTS.forEach((k, i) => { p[k] = mergeList(lists[i][0], lists[i][1], deleted); });
      return p;
    }).filter((p) => !(deleted[p.id] && deleted[p.id] >= (p.u || 0)));

    const out = Object.assign({}, R, L, { projects, deleted });
    if (!projects.some((p) => p.id === out.activeId)) out.activeId = projects[0]?.id || null;
    pruneTombstones(out);
    return out;
  }

  const api = { ensureIds, buildIndex, stampChanges, mergeData, newId };
  root.OdSync = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
