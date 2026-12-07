import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { load } = require('./load.cjs');
import * as bip39 from '@scure/bip39'; import { wordlist } from '@scure/bip39/wordlists/english.js';
const X = load(new URL('../fuente/multired.js', import.meta.url).pathname, '// ================= Interfaz =================', ['xmrMnemonic', 'xmrKeys', 'xmrSpendFromSeed', 'mnemonicToSeed', 'XMRW', 'hex']);
const W = Array.isArray(X.XMRW) ? X.XMRW : X.XMRW.split(' '); console.log('wordlist', W.length);
// decodificador estándar de Monero (independiente): 3 palabras -> 4 bytes, palabra 25 = checksum crc32 de prefijos de 3 letras
const crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = s => { let c = 0xFFFFFFFF; for (const ch of Buffer.from(s)) c = crcT[(c ^ ch) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function decode(words) {
  const n = W.length, out = [];
  for (let i = 0; i < 24; i += 3) { const [w1, w2, w3] = [W.indexOf(words[i]), W.indexOf(words[i + 1]), W.indexOf(words[i + 2])];
    const x = w1 + n * (((n - w1) + w2) % n) + n * n * (((n - w2) + w3) % n); out.push(x & 255, (x >>> 8) & 255, (x >>> 16) & 255, (x >>> 24) & 255); }
  const pre = words.slice(0, 24).map(w => w.slice(0, 3)).join(''); const chk = words[crc32(pre) % 24];
  return { bytes: Buffer.from(out).toString('hex'), chkOk: chk === words[24] };
}
let ok = 0, bad = 0;
for (let j = 0; j < 20; j++) {
  const seed = await X.mnemonicToSeed(bip39.generateMnemonic(wordlist, 256), crypto.subtle, '');
  const k = X.xmrKeys(X.xmrSpendFromSeed(seed)), m = X.xmrMnemonic(k.spend).split(' ');
  const d = decode(m); if (m.length === 25 && d.chkOk && d.bytes === X.hex(k.spend)) ok++; else { bad++; console.log('BAD', m.length, d, X.hex(k.spend)); }
}
console.log(`Monero 25 palabras: ${ok} ok, ${bad} mal`);
