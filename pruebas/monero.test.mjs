// Monero: compara la app con monero-ts (la librería wallet2 oficial compilada a WebAssembly)
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { load } = require('./load.cjs'); const moneroTs = require('monero-ts');
import * as bip39 from '@scure/bip39'; import { wordlist } from '@scure/bip39/wordlists/english.js';
const H = b => Buffer.from(b).toString('hex');
let ok = 0, bad = 0; const chk = (c, m) => { if (c) ok++; else { bad++; console.log('FALLA:', m); } };
for (const [file, mark] of [['../fuente/multired.js', '// ================= Interfaz ================='], ['../fuente/cartera.js', '// ================= HTF Cartera: configuración =================']]) {
  const X = load(new URL(file, import.meta.url).pathname, mark, ['xmrKeys', 'xmrSpendFromSeed', 'xmrAddress', 'xmrSubaddress', 'xmrMnemonic', 'xmrCheckAddr', 'xmrViewOnly', 'xmrRestoreHeight', 'addressesFromSeed', 'mnemonicToSeed']);
  for (let j = 0; j < 6; j++) {
    const seed = await X.mnemonicToSeed(bip39.generateMnemonic(wordlist, 256), crypto.subtle, j % 2 ? 'extra' : '');
    const k = X.xmrKeys(X.xmrSpendFromSeed(seed));
    const w = await moneroTs.createWalletKeys({ networkType: moneroTs.MoneroNetworkType.MAINNET, privateSpendKey: H(k.spend) });
    chk(H(k.view) === await w.getPrivateViewKey(), 'clave de vista');
    chk(X.xmrMnemonic(k.spend) === await w.getSeed(), 'frase de 25 palabras = la de monero-ts');
    chk(X.xmrAddress(k) === await w.getPrimaryAddress(), 'dirección principal');
    const v = X.xmrViewOnly(seed, '2026-12-01T00:00:00Z');
    for (let i = 0; i < 10; i++) {
      const ref = await w.getAddress(i, 0);
      chk(X.xmrSubaddress(k, i, 0) === ref, `subdirección (${i},0)`);
      chk(X.addressesFromSeed(seed, i).xmr === ref, `cuenta ${i + 1} del generador`);
      chk(v.accounts[i] === ref, `ficha solo-vista cuenta ${i + 1}`);
      chk(!!X.xmrCheckAddr(ref), 'validador acepta dirección real');
      const bad1 = ref.slice(0, 50) + (ref[50] === 'a' ? 'b' : 'a') + ref.slice(51); chk(!X.xmrCheckAddr(bad1), 'validador rechaza 1 carácter cambiado');
    }
    chk(v.address === await w.getPrimaryAddress() && v.view === await w.getPrivateViewKey(), 'ficha: principal + vista');
    for (const [mj, mn] of [[0, 1], [3, 7]]) chk(X.xmrSubaddress(k, mj, mn) === await w.getAddress(mj, mn), `subdirección (${mj},${mn})`);
    await w.close();
  }
  // altura de restauración: siempre antes del bloque real de esa fecha (y cerca)
  for (const [h, t] of [[3636176, '2026-03-23T02:47:33Z'], [3589091, '2026-01-16T12:21:03Z'], [3623313, '2026-03-05T06:34:52Z'], [3613474, '2026-02-19T12:54:02Z']]) {
    const e = X.xmrRestoreHeight(t); chk(e < h && h - e < 2500, `altura ${t}: estimada ${e} vs real ${h}`);
  }
}
console.log(`Monero vs monero-ts: ${ok} OK, ${bad} fallas`); process.exit(bad ? 1 : 0);
