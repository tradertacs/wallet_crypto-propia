import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { load } = require('./load.cjs');
const X = load(new URL('../fuente/multired.js', import.meta.url).pathname, '// ================= Interfaz =================', ['keystoreScrypt', 'decryptKeystore', 'evmFromPriv', 'vaultDecrypt']);
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
let ok = 0, bad = 0;
const pk = rnd(32), ks = await X.keystoreScrypt(pk, X.evmFromPriv(pk), 'pw-123456', rnd, 16384);
const cases = [['n enorme (DoS)', j => j.crypto.kdfparams.n = 2 ** 26], ['p enorme (DoS)', j => j.crypto.kdfparams.p = 100000], ['r enorme', j => j.crypto.kdfparams.r = 4096],
  ['n no potencia de 2', j => j.crypto.kdfparams.n = 3000], ['pbkdf2 c gigante', j => { j.crypto.kdf = 'pbkdf2'; j.crypto.kdfparams = { c: 1e12, prf: 'hmac-sha256', dklen: 32, salt: j.crypto.kdfparams.salt }; }],
  ['mac con basura', j => j.crypto.mac = 'zz' + j.crypto.mac.slice(2)], ['iv corto', j => j.crypto.cipherparams.iv = 'abcd'], ['ciphertext gigante', j => j.crypto.ciphertext = 'ab'.repeat(5000)],
  ['htfq salt corrupto', j => { j.htfq = { v: 1, salt: 'xx', iv: '00'.repeat(12), k2: 'abcdef01' }; }]];
for (const [name, mut] of cases) {
  const j = JSON.parse(JSON.stringify(ks)); mut(j); const t = Date.now();
  try { await (j.htfq ? X.vaultDecrypt(JSON.stringify(j), 'pw-123456', 'htf2fa1' + 'q'.repeat(58)) : X.decryptKeystore(JSON.stringify(j), 'pw-123456', crypto.subtle)); bad++; console.log('NO RECHAZÓ:', name); }
  catch (e) { const ms = Date.now() - t; if (ms < 3000) { ok++; console.log('✓', name, '→', e.message.slice(0, 70), `(${ms} ms)`); } else { bad++; console.log('LENTO', name, ms); } }
}
console.log(`endurecimiento: ${ok} OK, ${bad} fallas`); process.exit(bad ? 1 : 0);
