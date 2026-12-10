/*
 * Ölçü Defteri - ölçü hesap motoru.
 * Tek yerde hesaplanır: brüt ölçü × adet − boşluklar (pencere/kapı) = net miktar.
 */
(function (root) {
  'use strict';
  const num = (v) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const fmt = (n) => round2(num(n)).toLocaleString('tr-TR', { maximumFractionDigits: 2 });

  function cleanDeductions(list) {
    return (Array.isArray(list) ? list : [])
      .map((d) => ({ w: num(d?.w), h: num(d?.h), n: Math.max(1, Math.round(num(d?.n) || 1)), label: String(d?.label || '').slice(0, 60) }))
      .filter((d) => d.w > 0 && d.h > 0);
  }

  /** {unit,a,b,c,mul,ded} -> {base, gross, dedTotal, value} */
  function compute(m) {
    const unit = m?.unit || 'm2';
    const a = num(m?.a), b = num(m?.b), c = num(m?.c);
    const mul = num(m?.mul) > 0 ? num(m.mul) : 1;
    const base = unit === 'm2' ? a * b : unit === 'm3' ? a * b * c : a;
    const gross = base * mul;
    const ded = unit === 'm2' ? cleanDeductions(m?.ded) : [];
    const dedTotal = ded.reduce((s, d) => s + d.w * d.h * d.n, 0);
    return { base: round2(base), gross: round2(gross), dedTotal: round2(dedTotal), value: round2(Math.max(0, gross - dedTotal)), mul, ded };
  }

  /** Kaydın okunabilir formülü: "4 × 3 × 2 adet − 1,8 boşluk" */
  function formulaText(r) {
    if (!r) return '';
    const u = r.unit || 'm2';
    let s = u === 'm3' ? `${fmt(r.a)} × ${fmt(r.b)} × ${fmt(r.c)}` : u === 'm2' ? `${fmt(r.a)} × ${fmt(r.b)}` : `${fmt(r.a)}`;
    if (num(r.mul) > 1) s += ` × ${fmt(r.mul)} adet`;
    const ded = u === 'm2' ? cleanDeductions(r.ded) : [];
    if (ded.length) s += ` − ${fmt(ded.reduce((t, d) => t + d.w * d.h * d.n, 0))} boşluk`;
    return s;
  }

  const api = { compute, formulaText, cleanDeductions, num, round2, fmt };
  root.OdMeasure = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
