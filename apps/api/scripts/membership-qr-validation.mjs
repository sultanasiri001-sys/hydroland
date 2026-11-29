import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { membershipQr, qrMatrix } from '../../web/src/hydroland-membership-qr.js';
// Expected module hashes independently generated with Python qrcode, byte mode,
// version 12/M, mask 0, no border. No network QR service or user data is used.
const vectors = [
  ['a', 'a7abf8af23ae5a5ec4400aa34a3808f368d0df6068814a938d675dbfdf902178'],
  ['https://hydroland-web.onrender.com/#membership-pass=hlm1.sample', 'e67940e0b581a15e47c301898b5e9ea50c3c6f14faecb5b09ada0e95d557528e'],
  ['A'.repeat(287), 'f80669838deb7bf54aa55d493b0fc5d3dd9bae6e50d6799bd573df738dd81e1f'],
  ['اختبار', '7080fc1cdbc1e0bcccae330f657c618276bbc1c5399f33f7280c7bfe724458d2'],
];
for (const [input, expected] of vectors) {
  const matrix = membershipQr(input);
  assert.equal(matrix.length, 65);
  assert.ok(matrix.every(row => row.length === 65 && row.every(v => typeof v === 'boolean')));
  assert.equal(createHash('sha256').update(matrix.flat().map(v => v ? '1' : '0').join('')).digest('hex'), expected);
}
for (const input of ['', 'A'.repeat(288), 'غ'.repeat(144), null, {}]) assert.throws(() => membershipQr(input));
console.log('QR reference vectors: 4/4 PASS; length/type rejection: 5/5 PASS');
// Independent Python qrcode 8.2 vectors for larger invoice-preview TLVs:
// version 17/M, explicit byte mode, mask 0 and no border.
const invoiceVectors = [
  ['A'.repeat(288), '9e3c88631b7dcde3716a6cf6bc4865b45518de478b024962bd868cf42c3b8671'],
  ['A'.repeat(504), 'c9dc5fd64d190c561f7938260e45b07500565bc89e040cbf86aed466a95b6d6f'],
  ['مركز غوص تجريبي'.repeat(12), 'b42483ccda8a2af5907b4f8ddedc2d1303bdd720a50948cf52d48e98dff997e8'],
];
for (const [input, expected] of invoiceVectors) {
  const matrix = qrMatrix(input, 17);
  assert.equal(matrix.length, 85);
  assert.ok(matrix.every(row => row.length === 85 && row.every(v => typeof v === 'boolean')));
  assert.equal(createHash('sha256').update(matrix.flat().map(v => v ? '1' : '0').join('')).digest('hex'), expected);
}
for (const input of ['', 'A'.repeat(505), 'غ'.repeat(253), null, {}]) assert.throws(() => qrMatrix(input, 17));
assert.throws(() => qrMatrix('a', 13));
console.log('Invoice QR reference vectors: 3/3 PASS; length/type/version rejection: 6/6 PASS');
