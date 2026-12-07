import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { load } = require('./load.cjs');
import { HDNodeWallet, SigningKey, keccak256 as ek, getBytes, computeAddress } from 'ethers';
import * as bip39 from '@scure/bip39'; import { wordlist } from '@scure/bip39/wordlists/english.js';
import { HDKey } from '@scure/bip32';
import * as bitcoin from 'bitcoinjs-lib';
import { derivePath, getPublicKey } from 'ed25519-hd-key';
import { Keypair as SolKP } from '@solana/web3.js';
import { Keypair as XlmKP } from '@stellar/stellar-base';
import rk from 'ripple-keypairs';
import { WalletContractV4 } from '@ton/ton';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { Ed25519PrivateKey, Account } from '@aptos-labs/ts-sdk';
import { sha256, sha512 } from '@noble/hashes/sha2.js'; import { ripemd160 } from '@noble/hashes/legacy.js'; import { keccak_256 } from '@noble/hashes/sha3.js';
import { hmac } from '@noble/hashes/hmac.js';
import { ed25519 } from '@noble/curves/ed25519.js'; import { secp256k1 } from '@noble/curves/secp256k1.js';
import bs58 from 'bs58';

const X = load(process.argv[2] || new URL('../fuente/multired.js', import.meta.url).pathname, process.argv[3] || '// ================= Interfaz =================', ['addressesFromSeed', 'mnemonicToSeed', 'keysFromSeed', 'xmrMnemonic']);
const H = b => Buffer.from(b).toString('hex');
const b58c = (payload) => bs58.encode(Buffer.concat([Buffer.from(payload), Buffer.from(sha256(sha256(payload))).subarray(0, 4)]));
const LTC = { messagePrefix: '', bech32: 'ltc', bip32: { public: 0, private: 0 }, pubKeyHash: 0x30, scriptHash: 0x32, wif: 0xb0 };
// Monero de referencia (independiente) con noble
const L = 2n ** 252n + 27742317777372353535851937790883648493n;
const le2n = b => { let n = 0n; for (let i = b.length - 1; i >= 0; i--) n = (n << 8n) | BigInt(b[i]); return n; };
const n2le = n => { const o = new Uint8Array(32); for (let i = 0; i < 32; i++) { o[i] = Number(n & 255n); n >>= 8n; } return o; };
const XB = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz', ENC = [0, 2, 3, 5, 6, 7, 9, 10, 11];
function xmrB58(d) { let o = ''; for (let i = 0; i < d.length; i += 8) { const b = d.slice(i, i + 8); let n = 0n; for (const x of b) n = (n << 8n) | BigInt(x); let s = ''; while (n > 0n) { s = XB[Number(n % 58n)] + s; n /= 58n; } o += s.padStart(ENC[b.length], '1'); } return o; }
function refXmr(seed) {
  const m = hmac(sha512, new TextEncoder().encode('HTF Monero v1'), seed).slice(0, 32);
  const s = le2n(m) % L, v = le2n(keccak_256(n2le(s))) % L;
  const ps = ed25519.Point.BASE.multiply(s).toBytes(), pv = ed25519.Point.BASE.multiply(v).toBytes();
  const d = new Uint8Array([0x12, ...ps, ...pv]); return xmrB58(new Uint8Array([...d, ...keccak_256(d).slice(0, 4)]));
}

function ref(mn, pp, i) {
  const seed = bip39.mnemonicToSeedSync(mn, pp), root = HDKey.fromMasterSeed(seed), k = p => root.derive(p).privateKey;
  const r = {};
  r.evm = HDNodeWallet.fromPhrase(mn, pp, `m/44'/60'/0'/0/${i}`).address;
  { const pk = k(`m/44'/195'/0'/0/${i}`), a = computeAddress('0x' + H(pk)); r.tron = b58c(Buffer.from('41' + a.slice(2), 'hex')); }
  { const pub = secp256k1.getPublicKey(k(`m/84'/0'/0'/0/${i}`), true); r.btc = bitcoin.payments.p2wpkh({ pubkey: Buffer.from(pub) }).address; }
  { const pub = secp256k1.getPublicKey(k(`m/84'/2'/0'/0/${i}`), true); r.ltc = bitcoin.payments.p2wpkh({ pubkey: Buffer.from(pub), network: LTC }).address; }
  { const pub = secp256k1.getPublicKey(k(`m/44'/144'/0'/0/${i}`), true); r.xrp = rk.deriveAddress(H(pub).toUpperCase()); }
  const ed = p => derivePath(p, H(seed)).key;
  r.xlm = XlmKP.fromRawEd25519Seed(ed(`m/44'/148'/${i}'`)).publicKey();
  r.sui = Ed25519Keypair.fromSecretKey(ed(`m/44'/784'/${i}'/0'/0'`)).getPublicKey().toSuiAddress();
  r.apt = Account.fromPrivateKey({ privateKey: new Ed25519PrivateKey(ed(`m/44'/637'/${i}'/0'/0'`)) }).accountAddress.toString();
  r.sol = bs58.encode(getPublicKey(ed(`m/44'/501'/${i}'/0'`), false));
  r.ton = WalletContractV4.create({ workchain: 0, publicKey: Buffer.from(getPublicKey(ed(`m/44'/607'/${i}'`), false)) }).address.toString({ bounceable: false, urlSafe: true });
  r.near = H(getPublicKey(ed(`m/44'/397'/${i}'`), false));
  if (i === 0) {
    const pub = secp256k1.getPublicKey(k(`m/44'/133'/0'/0/0`), true); r.zec = b58c(new Uint8Array([0x1c, 0xb8, ...ripemd160(sha256(pub))]));
    r.xmr = refXmr(seed);
  }
  return r;
}

const cases = [['abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about', ''],
               ['abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about', 'TREZOR']];
for (let j = 0; j < 4; j++) cases.push([bip39.generateMnemonic(wordlist, 256), j % 2 ? 'palabra extra ñ' : '']);
let ok = 0, bad = 0;
for (const [mn, pp] of cases) {
  const seed = await X.mnemonicToSeed(mn, crypto.subtle, pp);
  if (H(seed) !== H(bip39.mnemonicToSeedSync(mn, pp))) { console.log('SEED MISMATCH', mn); bad++; continue; }
  for (let i = 0; i < 10; i++) {
    const a = X.addressesFromSeed(seed, i), r = ref(mn, pp, i);
    for (const k of Object.keys(r)) { if (a[k] === r[k]) ok++; else { bad++; console.log('MISMATCH', k, 'acct', i, a[k], '!=', r[k]); } }
    for (const k of Object.keys(a)) if (!(k in r) && !(k === 'xmr' && i > 0)) { bad++; console.log('NO REF for', k); } // Monero cuentas 2-10: monero.test.mjs (monero-ts)
  }
}
console.log(`direcciones: ${ok} coinciden, ${bad} fallan`);
process.exit(bad ? 1 : 0);
