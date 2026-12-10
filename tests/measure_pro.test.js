// Ölçü motoru ve Excel/ZIP yardımcı testleri.
const assert = require('assert');
const M = require('../app/src/main/assets/assets/measure.js');

let r = M.compute({ unit: 'm2', a: 4, b: 3, mul: 2, ded: [{ w: 1.2, h: 1.5, n: 2 }] });
assert.strictEqual(r.gross, 24); assert.strictEqual(r.dedTotal, 3.6); assert.strictEqual(r.value, 20.4);
r = M.compute({ unit: 'm3', a: '2,5', b: 2, c: 0.3 });
assert.strictEqual(r.value, 1.5, 'virgüllü sayı ve m³');
r = M.compute({ unit: 'mtul', a: 12, mul: 3, ded: [{ w: 1, h: 1 }] });
assert.strictEqual(r.value, 36, 'boşluk yalnızca m² için düşülür');
r = M.compute({ unit: 'm2', a: 1, b: 1, ded: [{ w: 2, h: 2 }] });
assert.strictEqual(r.value, 0, 'net miktar negatif olamaz');
r = M.compute({ unit: 'adet', a: 5, mul: 0 });
assert.strictEqual(r.value, 5, 'geçersiz adet 1 sayılır');
assert.strictEqual(M.compute({ unit: 'm2', a: 0.1, b: 0.2 }).value, 0.02, 'kayan nokta yuvarlama');
assert.strictEqual(M.formulaText({ unit: 'm2', a: 4, b: 3, mul: 2, ded: [{ w: 1.2, h: 1.5, n: 2 }] }), '4 × 3 × 2 adet − 3,6 boşluk');
assert.strictEqual(M.formulaText({ unit: 'adet', a: 7 }), '7');
assert.deepStrictEqual(M.cleanDeductions([{ w: '', h: 2 }, { w: 1, h: 2, n: 0 }]), [{ w: 1, h: 2, n: 1, label: '' }]);
console.log('PASS: ölçü motoru (adet, boşluk düşme, m³, yuvarlama, formül metni)');
