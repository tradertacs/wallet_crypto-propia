import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { load } = require('./load.cjs');
import { Wallet } from 'ethers'; import { scrypt } from '@noble/hashes/scrypt.js';
const X = load(new URL('../fuente/multired.js', import.meta.url).pathname, '// ================= Interfaz =================', ['vaultSeal2', 'vaultDecrypt', 'viewSeal', 'viewOpen', 'llaveStr', 'keystoreScrypt', 'keystore', 'scrypt', 'rand', 'hex', 'fromHex', 'addressesFromSeed', 'mnemonicToSeed', 'entropyToMnemonic', 'evmFromPriv', 'decryptKeystore']);
const rnd = n => crypto.getRandomValues(new Uint8Array(n)); const H = b => Buffer.from(b).toString('hex');
let ok = 0, bad = 0; const chk = (c, m) => { if (c) ok++; else { bad++; console.log('FALLA:', m); } };
const throws = async (f, re, m) => { try { await f(); chk(false, m + ' (no lanzó)'); } catch (e) { chk(re.test(e.message), m + ' → ' + e.message); } };
// scrypt propio vs noble
for (const [N, r, p] of [[1024, 8, 1], [16384, 8, 1], [2048, 4, 2]]) { const pw = rnd(12), s = rnd(32); chk(H(await X.scrypt(pw, s, N, r, p, 32)) === H(scrypt(pw, s, { N, r, p, dkLen: 32 })), 'scrypt N=' + N); }
// bóveda 2FA
const ent = rnd(32), seed = await X.mnemonicToSeed(X.entropyToMnemonic(ent), crypto.subtle, ''), addr = X.addressesFromSeed(seed, 0).evm;
const L = rnd(32), LS = X.llaveStr(L), pw = 'Contraseña-Envío-ñ-2026!';
const t0 = Date.now(); const ks = await X.vaultSeal2(ent, addr, pw, L, 262144); ks.htf = { v: 1, kind: 'seed', words: 24, pp: false, accts: 2 }; console.log('sellado N=262144:', Date.now() - t0, 'ms');
const txt = JSON.stringify(ks);
const t1 = Date.now(); const r = await X.vaultDecrypt(txt, pw, LS); console.log('apertura:', Date.now() - t1, 'ms');
chk(H(r.bytes) === H(ent), 'bóveda: entropía recuperada');
await throws(() => X.vaultDecrypt(txt, pw + 'x', LS), /incorrecta/i, 'contraseña errónea');
await throws(() => X.vaultDecrypt(txt, pw, X.llaveStr(rnd(32))), /NO es la de esta/i, 'llave ajena');
await throws(() => X.vaultDecrypt(txt, pw, ''), /llave/i, 'sin llave');
{ const j = JSON.parse(txt); const c = j.crypto.ciphertext; j.crypto.ciphertext = c.slice(0, 10) + (c[10] === 'a' ? 'b' : 'a') + c.slice(11); await throws(() => X.vaultDecrypt(JSON.stringify(j), pw, LS), /incorrecta|alterada/i, 'texto cifrado alterado'); }
{ const j = JSON.parse(txt); j.htfq.iv = H(rnd(12)); await throws(() => X.vaultDecrypt(JSON.stringify(j), pw, LS), /alterada|dañada/i, 'capa interna alterada'); }
{ const j = JSON.parse(txt); j.address = H(rnd(20)); await throws(() => X.vaultDecrypt(JSON.stringify(j), pw, LS), /alterada|dañada/i, 'dirección del archivo alterada (AAD)'); }
// contraseña de la app (solo direcciones)
const accts = [X.addressesFromSeed(seed, 0), X.addressesFromSeed(seed, 1)];
const v = await X.viewSeal(accts, 'app-pass-123', ks.address);
chk(JSON.stringify(await X.viewOpen(v, 'app-pass-123', ks.address)) === JSON.stringify(accts), 'vista: abre');
await throws(() => X.viewOpen(v, 'app-pass-124', ks.address), /incorrecta/i, 'vista: contraseña errónea');
await throws(() => X.viewOpen({ ...v, ct: v.ct.slice(0, -2) + '00' }, 'app-pass-123', ks.address), /incorrecta/i, 'vista: alterada');
await throws(() => X.viewOpen(v, 'app-pass-123', 'ff' + ks.address.slice(2)), /incorrecta/i, 'vista: de otra bóveda');
// keystore v3 clásico (clave suelta) compatible con MetaMask/ethers
const pk = rnd(32), a2 = X.evmFromPriv(pk), ks2 = await X.keystoreScrypt(pk, a2, 'clave-suelta-1', X.rand || rnd, 16384);
const w = await Wallet.fromEncryptedJson(JSON.stringify(ks2), 'clave-suelta-1'); chk(w.address === a2 && w.privateKey === '0x' + H(pk), 'keystore v3 ↔ ethers');
const ethKs = await new Wallet('0x' + H(pk)).encrypt('desde-ethers', () => {});
const back = await X.decryptKeystore(ethKs, 'desde-ethers', crypto.subtle); chk(H(back.bytes) === H(pk), 'ethers keystore → app');
console.log(`bóveda: ${ok} OK, ${bad} fallas`); process.exit(bad ? 1 : 0);
