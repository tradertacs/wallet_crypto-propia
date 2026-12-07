// Zcash transparente: prefijo real, 10 cuentas contra derivación independiente y clave WIF
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { load } = require('./load.cjs');
import * as bip39 from '@scure/bip39'; import { wordlist } from '@scure/bip39/wordlists/english.js'; import { HDKey } from '@scure/bip32';
import { secp256k1 } from '@noble/curves/secp256k1.js'; import { sha256 } from '@noble/hashes/sha2.js'; import { ripemd160 } from '@noble/hashes/legacy.js';
import bs58 from 'bs58';
const H = b => Buffer.from(b).toString('hex'); let ok = 0, bad = 0; const chk = (c, m) => { if (c) ok++; else { bad++; console.log('FALLA:', m); } };
const b58cDec = s => { const b = bs58.decode(s), p = b.slice(0, -4), c = b.slice(-4); return H(sha256(sha256(p)).slice(0, 4)) === H(c) ? p : null; };
// 1) Direcciones t1 reales publicadas (Bitquery y QuickNode): prefijo 0x1cb8 y suma de control válida
for (const real of ['t1UYsZVJkLPeMjxEtACvSxfWuNmddpWfxzs', 't1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs']) { const p = b58cDec(real); chk(p && p.length === 22 && p[0] === 0x1c && p[1] === 0xb8, 'prefijo real de ' + real); }
for (const [file, mark] of [['../fuente/multired.js', '// ================= Interfaz ================='], ['../fuente/cartera.js', '// ================= HTF Cartera: configuración =================']]) {
  const X = load(new URL(file, import.meta.url).pathname, mark, ['addressesFromSeed', 'keysFromSeed', 'mnemonicToSeed', 'b58checkDecode']);
  if (X.b58checkDecode) for (const real of ['t1UYsZVJkLPeMjxEtACvSxfWuNmddpWfxzs', 't1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs']) { let okd = true; try { X.b58checkDecode(real); } catch { okd = false; } chk(okd, 'la app acepta ' + real); }
  for (let j = 0; j < 5; j++) {
    const mn = j === 0 ? 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about' : bip39.generateMnemonic(wordlist, 256);
    const seed = await X.mnemonicToSeed(mn, crypto.subtle, ''), root = HDKey.fromMasterSeed(bip39.mnemonicToSeedSync(mn));
    for (let i = 0; i < 10; i++) {
      const pk = root.derive(`m/44'/133'/0'/0/${i}`).privateKey, h160 = ripemd160(sha256(secp256k1.getPublicKey(pk, true)));
      const ref = bs58.encode(Buffer.concat([Buffer.from([0x1c, 0xb8, ...h160]), Buffer.from(sha256(sha256(new Uint8Array([0x1c, 0xb8, ...h160])))).subarray(0, 4)]));
      const a = X.addressesFromSeed(seed, i).zec; chk(a === ref && a.startsWith('t1') && a.length === 35, `cuenta ${i + 1}: ${a} vs ${ref}`);
      const w = X.keysFromSeed(seed, 'zec', i)[0][1], wp = b58cDec(w);
      chk(wp && wp.length === 34 && wp[0] === 0x80 && wp[33] === 0x01 && H(wp.slice(1, 33)) === H(pk), `WIF cuenta ${i + 1}`);
      if (j === 0 && i === 0) console.log('  abandon…about · m/44\'/133\'/0\'/0/0 →', a);
    }
  }
}
console.log(`Zcash: ${ok} OK, ${bad} fallas`); process.exit(bad ? 1 : 0);
