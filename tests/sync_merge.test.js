// Kayıt bazlı senkronizasyon birleştirme testleri.
const assert = require('assert');
const S = require('../app/src/main/assets/assets/sync-merge.js');
const clone = (x) => JSON.parse(JSON.stringify(x));

// Ortak başlangıç: iki cihaz aynı veriyle başlıyor.
const base = { activeId: 'p1', projects: [{ id: 'p1', name: 'Site', records: [{ id: 'r1', value: 10 }], notes: [], tasks: [], photos: [] }] };
const A = clone(base), B = clone(base);
let ia = S.stampChanges(A, null, 1000), ib = S.stampChanges(B, null, 1000);

// Cihaz A: yeni ölçü ekler. Cihaz B: başka bir ölçü ekler ve r1'i düzenler.
A.projects[0].records.push({ value: 5 });
ia = S.stampChanges(A, ia, 2000);
B.projects[0].records.push({ value: 7 });
B.projects[0].records[0].value = 12;
ib = S.stampChanges(B, ib, 3000);

let m = S.mergeData(A, B);
assert.strictEqual(m.projects.length, 1);
assert.strictEqual(m.projects[0].records.length, 3, 'iki cihazın eklediği ölçüler korunmalı');
assert.strictEqual(m.projects[0].records.find((r) => r.id === 'r1').value, 12, 'en yeni düzenleme kazanmalı');

// Cihaz A r1'i siler (B'nin düzenlemesinden sonra) -> birleşimde r1 yok olmalı.
const A2 = clone(m); let ia2 = S.buildIndex(A2);
A2.projects[0].records = A2.projects[0].records.filter((r) => r.id !== 'r1');
ia2 = S.stampChanges(A2, ia2, 4000);
assert.ok(A2.deleted.r1, 'silinen öğe işaretlenmeli');
m = S.mergeData(A2, B);
assert.ok(!m.projects[0].records.some((r) => r.id === 'r1'), 'silme, eski sürümü geri getirmemeli');
assert.strictEqual(m.projects[0].records.length, 2);

// Silmeden SONRA başka cihazda yapılan düzenleme öğeyi geri getirir (veri kaybı yerine güvenli taraf).
const B2 = clone(B); let ib2 = S.buildIndex(B2);
B2.projects[0].records[0].value = 99; ib2 = S.stampChanges(B2, ib2, 5000);
m = S.mergeData(A2, B2);
assert.strictEqual(m.projects[0].records.find((r) => r.id === 'r1').value, 99);

// Proje silme ve proje adı değişikliği.
const C = clone(m); let ic = S.buildIndex(C);
C.projects.push({ id: 'p2', name: 'İkinci', records: [], notes: [], tasks: [], photos: [] });
ic = S.stampChanges(C, ic, 6000);
const D = clone(C); let id = S.buildIndex(D);
D.projects[0].name = 'Site (yeni ad)'; id = S.stampChanges(D, id, 7000);
C.projects = C.projects.filter((p) => p.id !== 'p2'); ic = S.stampChanges(C, ic, 8000);
m = S.mergeData(C, D);
assert.deepStrictEqual(m.projects.map((p) => p.name), ['Site (yeni ad)']);

// Değişmeyen öğenin zamanı ilerlememeli.
const E = clone(m); let ie = S.buildIndex(E); const before = E.projects[0].records[0].u;
S.stampChanges(E, ie, 9000);
assert.strictEqual(E.projects[0].records[0].u, before);

// Kimliksiz eski verilere kimlik verilir; kopya kimlikler ayrılır.
const legacy = { projects: [{ id: 'p', records: [{ value: 1 }, { id: 'x', value: 2 }, { id: 'x', value: 3 }] }] };
S.ensureIds(legacy);
const ids = legacy.projects[0].records.map((r) => r.id);
assert.strictEqual(new Set(ids).size, 3);

// Girdiler değiştirilmemeli, activeId yerelden alınmalı.
const L = { activeId: 'q', projects: [{ id: 'q', name: 'Q', u: 1, records: [] }] }, Lc = clone(L);
const R = { activeId: 'z', projects: [{ id: 'z', name: 'Z', u: 1, records: [] }] };
m = S.mergeData(L, R);
assert.deepStrictEqual(L, Lc);
assert.strictEqual(m.activeId, 'q');
assert.strictEqual(m.projects.length, 2);

console.log('PASS: sync merge (ekleme, düzenleme, silme, proje silme/adlandırma, kimlik atama)');
