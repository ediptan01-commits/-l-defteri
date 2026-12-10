/*
 * Ölçü Defteri - profesyonel araçlar
 *  - Firma bilgileri ve logo
 *  - Birim fiyat kütüphanesi
 *  - Logolu, tablolu PDF teklif ve dönemsel hakediş
 *  - Excel (.xlsx) aktarımı
 * app.js'den sonra yüklenir; onun global fonksiyonlarını (data, activeProject, save, esc, fmtUnit) kullanır.
 */
(function () {
  'use strict';
  const M = window.OdMeasure;
  const money = (n) => (Number(n) || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
  const qty = (n) => (Number(n) || 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 });
  const today = () => new Date().toLocaleDateString('tr-TR');
  const itemName = (r) => (r.workItem || r.area || r.cat || 'İş kalemi');
  const placeOf = (r) => [r.workItem && r.area && r.area !== r.workItem ? r.area : '', r.facade && r.facade !== r.area ? r.facade : '', r.floor].filter(Boolean).join(' · ');
  const recTime = (r) => { const t = Date.parse(r.createdAt || ''); return Number.isFinite(t) ? t : 0; };

  /* ---------------- Birim fiyat kütüphanesi ---------------- */
  const priceKey = (catName, item, unit) => `${catName}|${item}|${unit}`;
  function priceBook() { data.priceBook = data.priceBook && typeof data.priceBook === 'object' ? data.priceBook : {}; return data.priceBook; }
  window.rememberPrice = function (rec) {
    if (!rec || !(rec.price > 0)) return;
    priceBook()[priceKey(rec.cat, rec.workItem || rec.area, rec.unit)] = { price: rec.price, cat: rec.cat, item: rec.workItem || rec.area, unit: rec.unit };
  };
  function lookupPrice(catName, item, unit) { return priceBook()[priceKey(catName, item, unit)]?.price || 0; }
  function prefillPrice() {
    const el = $('price'); if (!el || window.editingRecordId) return;
    if (el.value && el.dataset.auto !== '1') return;
    const p = lookupPrice(cat, workItem || area, $('unit').value);
    el.value = p ? String(p) : ''; el.dataset.auto = p ? '1' : '';
  }
  $('price')?.addEventListener('input', () => { $('price').dataset.auto = ''; });
  $('unit')?.addEventListener('change', prefillPrice);
  if (typeof openMeasurement === 'function') {
    const original = openMeasurement;
    // eslint-disable-next-line no-global-assign
    openMeasurement = function () { const r = original.apply(this, arguments); try { prefillPrice(); } catch (_) {} return r; };
  }

  function renderPriceBook() {
    const box = $('priceBookList'); if (!box) return;
    const entries = Object.entries(priceBook()).sort((a, b) => a[1].item.localeCompare(b[1].item, 'tr'));
    box.innerHTML = entries.length ? entries.map(([k, v]) => `<div class="pbRow"><div><b>${esc(v.item)}</b><small>${esc(v.cat)} · ${esc(fmtUnit(v.unit))}</small></div><div><input type="number" step=".01" inputmode="decimal" value="${esc(v.price)}" data-pbk="${esc(k)}" aria-label="Birim fiyat"> <button data-pbdel="${esc(k)}" aria-label="Fiyatı sil">✕</button></div></div>`).join('')
      : '<div class="muted">Henüz kayıtlı fiyat yok. Ölçü girerken birim fiyat yazman yeterli.</div>';
    box.querySelectorAll('[data-pbk]').forEach((i) => i.onchange = () => { const v = parseNum(i.value); if (v > 0) { priceBook()[i.dataset.pbk].price = v; save(); } });
    box.querySelectorAll('[data-pbdel]').forEach((b) => b.onclick = () => { delete priceBook()[b.dataset.pbdel]; save(); renderPriceBook(); });
  }
  $('applyPrices') && ($('applyPrices').onclick = () => {
    const p = requireProject(); if (!p) return;
    let n = 0;
    p.records.forEach((r) => { if (!(r.price > 0)) { const v = lookupPrice(r.cat, r.workItem || r.area, r.unit); if (v) { r.price = v; n++; } } });
    if (!n) return alert('Kütüphanede fiyatı olan, fiyatsız ölçü bulunamadı.');
    if (save()) { renderPro(); alert(n + ' ölçüye birim fiyat uygulandı.'); }
  });

  /* ---------------- Firma bilgileri ---------------- */
  function company() { data.company = data.company && typeof data.company === 'object' ? data.company : {}; return data.company; }
  function renderCompany() {
    const c = company();
    [['coName', 'name'], ['coPhone', 'phone'], ['coAddress', 'address'], ['coTax', 'tax'], ['coIban', 'iban']].forEach(([id, k]) => { if ($(id)) $(id).value = c[k] || ''; });
    const pv = $('coLogoPreview'); if (pv && window.isProUser !== true && c.logo) pv.dataset.note = 'Logo belgelerde Pro ile görünür.'; if (pv) pv.innerHTML = c.logo && window.PhotoStore?.isImageDataUrl(c.logo) ? `<img src="${c.logo}" alt="Logo"> <button type="button" class="miniBtn" id="coLogoDel">Logoyu kaldır</button>` : '';
    $('coLogoDel') && ($('coLogoDel').onclick = () => { delete company().logo; save(); renderCompany(); });
  }
  function shrinkLogo(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => { const im = new Image(); im.onload = () => { const sc = Math.min(1, 360 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); resolve(c.toDataURL('image/jpeg', 0.85)); }; im.onerror = reject; im.src = r.result; };
      r.onerror = reject; r.readAsDataURL(file);
    });
  }
  $('coLogo') && ($('coLogo').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try { company().logo = await shrinkLogo(f); if (save()) renderCompany(); } catch (_) { alert('Logo okunamadı.'); } finally { e.target.value = ''; }
  });
  $('saveCompany') && ($('saveCompany').onclick = () => {
    const c = company();
    c.name = $('coName').value.trim(); c.phone = $('coPhone').value.trim(); c.address = $('coAddress').value.trim(); c.tax = $('coTax').value.trim(); c.iban = $('coIban').value.trim();
    if (save()) alert('Firma bilgileri kaydedildi.');
  });

  /* ---------------- Hesaplar ---------------- */
  function rates() { return { tax: Math.max(0, parseNum($('taxRate')?.value)), disc: Math.min(100, Math.max(0, parseNum($('discountRate')?.value))) }; }
  function rowsFor(records) {
    return records.map((r) => { const price = Number(r.price) || 0; const q = Number(r.value) || 0; return { r, name: itemName(r), cat: r.cat || '', loc: placeOf(r), formula: M.formulaText(r), qty: q, unit: fmtUnit(r.unit), price, total: M.round2(price * q) }; });
  }
  function totals(rows, { tax, disc }) {
    const sub = M.round2(rows.reduce((s, x) => s + x.total, 0));
    const discount = M.round2(sub * disc / 100); const net = M.round2(sub - discount);
    const vat = M.round2(net * tax / 100);
    return { sub, discount, net, vat, total: M.round2(net + vat) };
  }

  // Yeni sürüm: ölçülerin tamamı, iskonto ve KDV dahil. (WhatsApp paylaşımı da bunu kullanır.)
  // eslint-disable-next-line no-global-assign
  buildQuote = function () {
    const p = activeProject(); const rt = rates(); const rows = rowsFor(p.records).filter((x) => x.total > 0); const t = totals(rows, rt);
    let s = `${p.name}\nTEKLİF\n${today()}\n\n`;
    if (company().name) s += `${company().name}${company().phone ? ' · ' + company().phone : ''}\n\n`;
    s += `Müşteri: ${p.customer?.name || '-'}\nTelefon: ${p.customer?.phone || '-'}\nAdres: ${p.customer?.address || '-'}\n\n`;
    rows.forEach((x) => { s += `${x.name}${x.loc ? ' (' + x.loc + ')' : ''}: ${qty(x.qty)} ${x.unit} × ${money(x.price)} = ${money(x.total)}\n`; });
    s += `\nAra toplam: ${money(t.sub)}`;
    if (rt.disc) s += `\nİskonto (%${rt.disc}): -${money(t.discount)}`;
    s += `\nKDV (%${rt.tax}): ${money(t.vat)}\nGENEL TOPLAM: ${money(t.total)}`;
    return Object.assign({ s, rows }, t);
  };
  $('makeQuote') && ($('makeQuote').onclick = () => {
    const p = requireProject(); if (!p) return;
    const q = buildQuote(); const rt = rates();
    $('quotePreview').innerHTML = q.rows.length
      ? `<b>${esc(p.name)}</b><br>${q.rows.map((x) => `${esc(x.name)}: ${qty(x.qty)} ${esc(x.unit)} × ${money(x.price)} = <b>${money(x.total)}</b>`).join('<br>')}<hr>Ara toplam: <b>${money(q.sub)}</b>${rt.disc ? `<br>İskonto: -${money(q.discount)}` : ''}<br>KDV: ${money(q.vat)}<br>Genel toplam: <b>${money(q.total)}</b>`
      : 'Birim fiyat girilmiş ölçü yok. Ölçüye birim fiyat yaz veya fiyat kütüphanesinden uygula.';
  });

  /* ---------------- Dönemsel hakediş ---------------- */
  function periods(p) { p.periods = Array.isArray(p.periods) ? p.periods : []; return p.periods; }
  function periodRecords(p, idx) {
    const ps = periods(p); const from = idx > 0 ? ps[idx - 1].until : -Infinity; const until = idx < ps.length ? ps[idx].until : Infinity;
    return p.records.filter((r) => { const t = recTime(r); return t > from && t <= until; });
  }
  function periodAmount(p, idx) { return totals(rowsFor(periodRecords(p, idx)), { tax: 0, disc: 0 }).sub; }
  function renderPeriods() {
    const box = $('periodList'); const p = activeProject(); if (!box) return;
    if (!p) { box.innerHTML = ''; return; }
    const ps = periods(p);
    const open = periodRecords(p, ps.length);
    let html = ps.map((x, i) => `<div class="periodRow"><div><b>${x.no}. Hakediş</b><small>${esc(x.date)} · ${periodRecords(p, i).length} ölçü · ${money(periodAmount(p, i))}</small></div><div><button data-hpdf="${i}">📄 PDF</button>${i === ps.length - 1 ? ` <button data-hundo="${i}" aria-label="Son dönemi geri al">↶</button>` : ''}</div></div>`).join('');
    html += `<div class="periodRow"><div><b>Açık dönem</b><small>${open.length} ölçü · ${money(periodAmount(p, ps.length))}</small></div><div><button data-hpdf="${ps.length}">📄 Önizleme PDF</button></div></div>`;
    box.innerHTML = html;
    box.querySelectorAll('[data-hpdf]').forEach((b) => b.onclick = () => printDoc(buildDocHtml('hakedis', p, +b.dataset.hpdf)));
    box.querySelectorAll('[data-hundo]').forEach((b) => b.onclick = () => { if (confirm('Son hakediş dönemi geri alınsın mı? Ölçüler açık döneme döner.')) { ps.pop(); save(); renderPeriods(); } });
  }
  $('closePeriod') && ($('closePeriod').onclick = () => {
    const p = requireProject(); if (!p) return;
    const ps = periods(p); const open = periodRecords(p, ps.length);
    if (!open.length) return alert('Bu dönemde yeni ölçü yok.');
    if (!confirm(`${ps.length + 1}. hakediş dönemi ${open.length} ölçüyle kapatılsın mı?`)) return;
    const until = Math.max(Date.now(), ...open.map(recTime));
    ps.push({ id: 'hk_' + until.toString(36), no: ps.length + 1, date: today(), until });
    if (save()) { renderPeriods(); printDoc(buildDocHtml('hakedis', p, ps.length - 1)); }
  });

  /* ---------------- PDF belge ---------------- */
  function buildDocHtml(type, p, periodIdx) {
    const c = company(); const rt = rates();
    const isHk = type === 'hakedis';
    const ps = periods(p);
    const records = isHk ? periodRecords(p, periodIdx) : p.records;
    const rows = rowsFor(records); const t = totals(rows.filter((x) => x.total > 0), rt);
    const prev = isHk ? Array.from({ length: periodIdx }, (_, i) => periodAmount(p, i)).reduce((s, v) => s + v, 0) : 0;
    const no = isHk ? (periodIdx < ps.length ? ps[periodIdx].no : ps.length + 1) : '';
    const title = isHk ? `${no}. HAKEDİŞ${periodIdx >= ps.length ? ' (TASLAK)' : ''}` : 'TEKLİF';
    const date = isHk && periodIdx < ps.length ? ps[periodIdx].date : today();
    const pro = window.isProUser === true;
    // Logo Pro'ya özel; ücretsiz sürümde belgenin altında küçük bir uygulama notu çıkar.
    const logo = pro && c.logo && window.PhotoStore?.isImageDataUrl(c.logo) ? `<img class="logo" src="${c.logo}" alt="">` : '';
    const groups = new Map(); rows.forEach((x) => { const k = x.cat || 'Diğer'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
    let i = 0; let body = '';
    groups.forEach((list, g) => {
      body += `<tr class="grp"><td colspan="7">${esc(g)}</td></tr>`;
      list.forEach((x) => { i++; body += `<tr><td>${i}</td><td><b>${esc(x.name)}</b>${x.loc ? `<br><small>${esc(x.loc)}</small>` : ''}${x.r.note ? `<br><small>${esc(x.r.note)}</small>` : ''}</td><td class="f">${esc(x.formula)}</td><td class="n">${qty(x.qty)}</td><td>${esc(x.unit)}</td><td class="n">${x.price ? money(x.price) : '—'}</td><td class="n">${x.total ? money(x.total) : '—'}</td></tr>`; });
      const gs = list.reduce((s, x) => s + x.total, 0);
      if (gs) body += `<tr class="gsum"><td colspan="6">${esc(g)} toplamı</td><td class="n">${money(gs)}</td></tr>`;
    });
    if (!rows.length) body = '<tr><td colspan="7" class="empty">Bu belgede ölçü yok.</td></tr>';
    let sum = `<tr><td>Ara toplam</td><td>${money(t.sub)}</td></tr>`;
    if (rt.disc) sum += `<tr><td>İskonto (%${qty(rt.disc)})</td><td>−${money(t.discount)}</td></tr>`;
    if (rt.tax) sum += `<tr><td>KDV (%${qty(rt.tax)})</td><td>${money(t.vat)}</td></tr>`;
    sum += `<tr class="grand"><td>${isHk ? 'Bu hakediş tutarı' : 'Genel toplam'}</td><td>${money(t.total)}</td></tr>`;
    if (isHk) sum += `<tr><td>Önceki hakedişler (KDV hariç)</td><td>${money(prev)}</td></tr><tr><td>Kümülatif toplam (KDV hariç)</td><td>${money(prev + t.sub)}</td></tr>`;
    const cust = p.customer || {};
    return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(p.name)} - ${title}</title><style>
@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font-family:Roboto,Arial,sans-serif;color:#111827;font-size:10.5pt;margin:0}
.head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #1d4ed8;padding-bottom:10px;margin-bottom:14px}
.logo{max-height:64px;max-width:170px;display:block;margin-bottom:6px}.co b{font-size:13pt}.co div,.meta div{color:#374151;font-size:9.5pt}
.meta{text-align:right}.meta h1{margin:0 0 6px;color:#1d4ed8;font-size:18pt;letter-spacing:.5px}
.boxes{display:flex;gap:10px;margin-bottom:12px}.box{flex:1;border:1px solid #d1d5db;border-radius:6px;padding:8px 10px}.box h3{margin:0 0 4px;font-size:9pt;color:#6b7280;text-transform:uppercase}
table.items{width:100%;border-collapse:collapse}table.items th{background:#1e3a8a;color:#fff;font-size:9pt;text-align:left;padding:6px}table.items td{border-bottom:1px solid #e5e7eb;padding:5px 6px;vertical-align:top}
td.n{text-align:right;white-space:nowrap}td.f{color:#4b5563;font-size:9pt}small{color:#6b7280}tr.grp td{background:#eff6ff;font-weight:700;color:#1e3a8a}tr.gsum td{text-align:right;font-weight:700;background:#f9fafb}.empty{text-align:center;color:#6b7280;padding:20px}
table.sum{margin:12px 0 0 auto;border-collapse:collapse;min-width:300px}table.sum td{padding:5px 8px;border-bottom:1px solid #e5e7eb}table.sum td:last-child{text-align:right;white-space:nowrap}tr.grand td{font-weight:800;font-size:12pt;background:#1e3a8a;color:#fff}
.note{margin-top:14px;font-size:9pt;color:#374151}.sign{display:flex;gap:30px;margin-top:40px}.sign div{flex:1;border-top:1px solid #9ca3af;padding-top:6px;text-align:center;font-size:9pt;color:#4b5563}
thead{display:table-header-group}.brand{margin-top:28px;text-align:center;color:#9CA3AF;font-size:8.5pt}tr{page-break-inside:avoid}
</style></head><body>
<div class="head"><div class="co">${logo}<b>${esc(c.name || 'Ölçü Defteri')}</b>${c.phone ? `<div>Tel: ${esc(c.phone)}</div>` : ''}${c.address ? `<div>${esc(c.address)}</div>` : ''}${c.tax ? `<div>${esc(c.tax)}</div>` : ''}</div>
<div class="meta"><h1>${title}</h1><div>Tarih: ${esc(date)}</div><div>Proje: ${esc(p.name)}</div></div></div>
<div class="boxes"><div class="box"><h3>Müşteri</h3><div><b>${esc(cust.name || '-')}</b></div>${cust.phone ? `<div>${esc(cust.phone)}</div>` : ''}${cust.address ? `<div>${esc(cust.address)}</div>` : ''}</div>${cust.desc ? `<div class="box"><h3>Açıklama</h3><div>${esc(cust.desc)}</div></div>` : ''}</div>
<table class="items"><thead><tr><th>#</th><th>İş kalemi / konum</th><th>Hesap</th><th>Miktar</th><th>Birim</th><th>Birim fiyat</th><th>Tutar</th></tr></thead><tbody>${body}</tbody></table>
<table class="sum">${sum}</table>
${c.iban ? `<div class="note"><b>IBAN:</b> ${esc(c.iban)}</div>` : ''}
${isHk ? '' : '<div class="note">Bu teklif düzenlendiği tarihten itibaren 15 gün geçerlidir. Miktarlar yerinde alınan ölçülere göre hesaplanmıştır.</div>'}
<div class="sign"><div>Hazırlayan<br>${esc(c.name || '')}</div><div>Onaylayan<br>${esc(cust.name || '')}</div></div>
${pro ? '' : '<div class="brand">Ölçü Defteri ile hazırlandı</div>'}
</body></html>`;
  }
  function printDoc(html) {
    if (window.AndroidPrint && typeof AndroidPrint.printHtml === 'function') { AndroidPrint.printHtml(html); return; }
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (_) {} setTimeout(() => f.remove(), 2000); }, 300);
  }
  $('quotePdf') && ($('quotePdf').onclick = () => { const p = requireProject(); if (p) printDoc(buildDocHtml('teklif', p)); });
  // Defter ekranındaki PDF de profesyonel belgeyi kullansın.
  $('pdf') && ($('pdf').onclick = () => { const p = requireProject(); if (p) printDoc(buildDocHtml('teklif', p).replace('<h1>TEKLİF</h1>', '<h1>ÖLÇÜ RAPORU</h1>')); });

  /* ---------------- Excel (.xlsx) ---------------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) { // yalnızca saklama (sıkıştırmasız) ZIP; .xlsx için yeterli
    const enc = new TextEncoder(); const parts = []; const central = []; let offset = 0;
    const u16 = (v) => [v & 255, (v >>> 8) & 255]; const u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    files.forEach(({ name, text }) => {
      const nb = enc.encode(name); const db = enc.encode(text); const crc = crc32(db);
      const local = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(db.length), ...u32(db.length), ...u16(nb.length), ...u16(0)]);
      parts.push(local, nb, db);
      central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(db.length), ...u32(db.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), nb);
      offset += local.length + nb.length + db.length;
    });
    const csize = central.reduce((s, b) => s + b.length, 0);
    const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(csize), ...u32(offset), ...u16(0)]);
    const all = [...parts, ...central, end]; const out = new Uint8Array(all.reduce((s, b) => s + b.length, 0)); let o = 0; all.forEach((b) => { out.set(b, o); o += b.length; }); return out;
  }
  const xmlEsc = (s) => String(s ?? '').replace(/[<>&"]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[ch])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const colName = (i) => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  function sheetXml(header, rows, widths) {
    const cell = (v, r, c, style) => { const ref = colName(c) + r; if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}" s="${style || 2}"><v>${v}</v></c>`; return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`; };
    let x = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>`;
    x += `<row r="1">${header.map((h, c) => cell(h, 1, c, 1)).join('')}</row>`;
    rows.forEach((row, ri) => { x += `<row r="${ri + 2}">${row.map((v, c) => (v === '' || v == null) ? '' : cell(v, ri + 2, c, typeof v === 'number' ? 2 : 0)).join('')}</row>`; });
    return x + `</sheetData>${rows.length ? `<autoFilter ref="A1:${colName(header.length - 1)}${rows.length + 1}"/>` : ''}</worksheet>`;
  }
  function buildXlsx(p) {
    const recs = rowsFor(p.records).map((x) => [x.cat, x.name, x.r.area || '', x.r.floor || '', x.r.facade || '', x.formula, x.qty, x.unit, x.price || '', x.total || '', x.r.note || '', x.r.createdAt ? new Date(x.r.createdAt).toLocaleDateString('tr-TR') : '']);
    const sumTotal = recs.reduce((s, r) => s + (Number(r[9]) || 0), 0);
    if (recs.length) recs.push(['', 'TOPLAM', '', '', '', '', '', '', '', M.round2(sumTotal), '', '']);
    const sheets = [
      ['Ölçüler', ['Kategori', 'İş kalemi', 'Alan', 'Kat', 'Cephe', 'Hesap', 'Miktar', 'Birim', 'Birim fiyat (₺)', 'Tutar (₺)', 'Not', 'Tarih'], recs, [16, 24, 16, 11, 14, 26, 11, 8, 14, 14, 30, 12]],
      ['Malzemeler', ['Not / malzeme', 'Miktar', 'Birim', 'Tarih'], (p.notes || []).map((n) => [n.text, n.qty ? Number(n.qty) : '', n.unit || '', n.date || '']), [50, 12, 10, 20]],
      ['Yapılacaklar', ['Durum', 'İş', 'Tarih'], (p.tasks || []).map((t) => [t.done ? 'Tamamlandı' : 'Açık', t.text, t.date || '']), [14, 60, 20]],
    ];
    const files = [
      { name: '[Content_Types].xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
      { name: '_rels/.rels', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: 'xl/workbook.xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xmlEsc(s[0])}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` },
      ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, text: sheetXml(s[1], s[2], s[3]) })),
    ];
    return zip(files);
  }
  function shareBytes(name, mime, bytes) {
    try {
      if (window.AndroidFiles && AndroidFiles.shareFile) { let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return AndroidFiles.shareFile(name, mime, btoa(bin)); }
      const url = URL.createObjectURL(new Blob([bytes], { type: mime })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); return true;
    } catch (_) { return false; }
  }
  const fileSafe = (s) => String(s || 'proje').toLocaleLowerCase('tr-TR').replace(/[çğıöşü]/g, (ch) => ({ 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u' }[ch])).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'proje';
  $('exportXlsx') && ($('exportXlsx').onclick = () => {
    const p = requireProject(); if (!p) return;
    const ok = shareBytes(`${fileSafe(p.name)}-olculer-${new Date().toISOString().slice(0, 10)}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buildXlsx(p));
    if (!ok) alert('Excel dosyası oluşturulamadı.');
  });

  /* KDV / iskonto oranları projeye kaydedilir; teklif ve hakediş belgeleri aynı oranları kullanır. */
  ['taxRate', 'discountRate'].forEach((id) => $(id)?.addEventListener('change', () => {
    const p = activeProject(); if (!p) return;
    p.rates = { tax: parseNum($('taxRate').value), disc: parseNum($('discountRate').value) }; save();
  }));
  function renderRates() { const p = activeProject(); if (!p) return; if ($('taxRate')) $('taxRate').value = p.rates?.tax || ''; if ($('discountRate')) $('discountRate').value = p.rates?.disc || ''; }

  /* ---------------- Pro ekranı ---------------- */
  if (typeof renderPro === 'function') {
    const originalRenderPro = renderPro;
    // eslint-disable-next-line no-global-assign
    renderPro = function () { originalRenderPro.apply(this, arguments); try { renderRates(); renderCompany(); renderPriceBook(); renderPeriods(); } catch (e) { console.warn(e); } };
  }

  window.OdProTools = { buildDocHtml, buildXlsx, zip, crc32, periodRecords, lookupPrice };
})();
