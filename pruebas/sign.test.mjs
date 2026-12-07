import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { load } = require('./load.cjs');
import { Transaction as EthTx, Wallet, computeAddress } from 'ethers';
import * as bitcoin from 'bitcoinjs-lib';
import { secp256k1 } from '@noble/curves/secp256k1.js'; import { ed25519 } from '@noble/curves/ed25519.js';
import { sha256 } from '@noble/hashes/sha2.js';
import bs58 from 'bs58'; import * as ecc from 'tiny-secp256k1'; bitcoin.initEccLib(ecc);
const FILE = process.argv[2] || new URL('../fuente/cartera.js', import.meta.url).pathname, MARK = process.argv[3] || '// ================= HTF Cartera: configuración =================';
const X = load(FILE, MARK, ['evmSignLegacy', 'tronSign', 'tronRawData', 'tronTransferParam', 'tronTrc20Param', 'btcSignP2WPKH', 'btcScript', 'solTransfer', 'nearTransfer', 'ecdsaSign', 'hex', 'fromHex', 'erc20Data', 'tronAddress', 'evmFromPriv', 'btcAddress', 'ltcAddress', 'ed25519Pub', 'b58']);
const H = b => Buffer.from(b).toString('hex'); const rnd = n => crypto.getRandomValues(new Uint8Array(n));
let ok = 0, bad = 0; const chk = (c, m) => { if (c) ok++; else { bad++; console.log('FALLA:', m); } };

// 1) ECDSA: determinista (RFC6979), S baja, verificable
for (let i = 0; i < 300; i++) {
  const k = rnd(32), h = rnd(32), s = X.ecdsaSign(k, h);
  const ref = secp256k1.sign(h, k, { prehash: false, lowS: true, format: 'recovered' }); // noble v2: bytes [rec|r|s]? 
  const r = BigInt('0x' + H(ref.slice(1, 33))), ss = BigInt('0x' + H(ref.slice(33, 65)));
  chk(s.r === r && s.s === ss, 'ECDSA difiere de RFC6979 ' + i);
}
// 2) EVM legado EIP-155
for (const cid of [1, 56, 137, 42161, 8453, 10]) for (let i = 0; i < 10; i++) {
  const k = rnd(32), to = computeAddress('0x' + H(rnd(32)).padStart(64, '1'));
  const value = BigInt('0x' + H(rnd(9))), data = i % 2 ? X.erc20Data(to, 123456789n) : new Uint8Array(0);
  const t = { nonce: BigInt(i * 7), gasPrice: 3000000000n + BigInt(i), gasLimit: 65000n, to, value: i % 2 ? 0n : value, data, chainId: cid };
  const x = X.evmSignLegacy(k, t), p = EthTx.from(x.raw);
  chk(p.from === new Wallet('0x' + H(k)).address, 'EVM firmante');
  chk(p.chainId === BigInt(cid) && p.to === to && p.value === t.value && p.nonce === Number(t.nonce) && p.gasPrice === t.gasPrice && p.data === '0x' + H(data), 'EVM campos');
  chk(p.hash === x.hash, 'EVM hash');
  if (i % 2) chk(p.data.startsWith('0xa9059cbb') && BigInt('0x' + p.data.slice(74)) === 123456789n, 'ERC20 data');
}
// 3) Bitcoin / Litecoin P2WPKH: verificar cada firma BIP143 con bitcoinjs
const LTC = { messagePrefix: '', bech32: 'ltc', bip32: { public: 0, private: 0 }, pubKeyHash: 0x30, scriptHash: 0x32, wif: 0xb0 };
for (const coin of ['btc', 'ltc']) for (let n = 0; n < 15; n++) {
  const k = rnd(32), pub = secp256k1.getPublicKey(k, true), net = coin === 'btc' ? bitcoin.networks.bitcoin : LTC;
  const me = bitcoin.payments.p2wpkh({ pubkey: Buffer.from(pub), network: net });
  chk(me.address === (coin === 'btc' ? X.btcAddress(k) : X.ltcAddress(k)), coin + ' dirección');
  const ins = Array.from({ length: 1 + (n % 4) }, (_, i) => ({ txid: H(rnd(32)), vout: i, value: 10000 + n * 1000 + i }));
  const destPub = secp256k1.getPublicKey(rnd(32), true);
  const dests = [bitcoin.payments.p2wpkh({ pubkey: Buffer.from(destPub), network: net }).address, bitcoin.payments.p2pkh({ pubkey: Buffer.from(destPub), network: net }).address, bitcoin.payments.p2sh({ redeem: bitcoin.payments.p2wpkh({ pubkey: Buffer.from(destPub), network: net }), network: net }).address];
  if (coin === 'btc') dests.push(bitcoin.payments.p2tr({ internalPubkey: Buffer.from(destPub.slice(1)), network: net }).address);
  const dest = dests[n % dests.length];
  chk(H(X.btcScript(dest, coin)) === H(bitcoin.address.toOutputScript(dest, net)), coin + ' script ' + dest.slice(0, 5));
  const outs = [{ script: X.btcScript(dest, coin), value: 5000 }, { script: me.output, value: 3000 }];
  const s = X.btcSignP2WPKH(k, ins, outs), tx = bitcoin.Transaction.fromHex(s.raw);
  chk(tx.getId() === s.txid, coin + ' txid'); chk(tx.virtualSize() === s.vsize, coin + ' vsize');
  tx.ins.forEach((inp, i) => {
    const [sigDer, pk] = inp.witness; const scriptCode = bitcoin.payments.p2pkh({ pubkey: pk }).output;
    const h = tx.hashForWitnessV0(i, scriptCode, ins[i].value, bitcoin.Transaction.SIGHASH_ALL);
    const sig = bitcoin.script.signature.decode(sigDer);
    chk(secp256k1.verify(sig.signature, h, pk, { prehash: false, lowS: true }) && H(pk) === H(pub), coin + ' firma entrada ' + i);
  });
}
// 4) TRON: txid = sha256(raw_data), firma recupera la dirección
const pbRead = b => { const o = {}; let i = 0; while (i < b.length) { const key = b[i++], f = key >> 3, w = key & 7; let len = 0, sh = 0, x; do { x = b[i++]; len |= (x & 127) << sh; sh += 7; } while (x & 128); if (w !== 2) throw 0; o[f] = b.slice(i, i + len); i += len; } return o; };
for (let n = 0; n < 20; n++) {
  const k = rnd(32), from = X.tronAddress(X.evmFromPriv(k)), to = X.tronAddress(X.evmFromPriv(rnd(32)));
  const base = { refBlockBytes: rnd(2), refBlockHash: rnd(8), expiration: 1767225600000, timestamp: 1767225540000 };
  const raw = n % 2 ? X.tronRawData({ ...base, contractType: 1, paramUrl: 'type.googleapis.com/protocol.TransferContract', paramValue: X.tronTransferParam(from, to, 1234567n) })
    : X.tronRawData({ ...base, contractType: 31, paramUrl: 'type.googleapis.com/protocol.TriggerSmartContract', paramValue: X.tronTrc20Param(from, 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', to, 5000000n), feeLimit: 100000000 });
  const s = X.tronSign(k, raw), tx = pbRead(Buffer.from(s.txHex, 'hex'));
  chk(H(tx[1]) === H(raw), 'TRON raw_data'); chk(s.txid === H(sha256(raw)), 'TRON txid');
  const sig = tx[2]; chk(sig.length === 65, 'TRON firma 65 bytes');
  const rs = secp256k1.Signature.fromBytes(sig.slice(0, 64), 'compact').addRecoveryBit(sig[64] >= 27 ? sig[64] - 27 : sig[64]);
  const rec = rs.recoverPublicKey(sha256(raw)).toBytes(false);
  chk(X.tronAddress(computeAddress('0x' + H(rec))) === from, 'TRON firmante');
}
// 5) Solana: mensaje legado, firma ed25519 válida
for (let n = 0; n < 15; n++) {
  const seed = rnd(32), pub = ed25519.getPublicKey(seed), from = bs58.encode(pub), to = bs58.encode(ed25519.getPublicKey(rnd(32))), bh = bs58.encode(rnd(32));
  const x = X.solTransfer(seed, from, to, 1000000n + BigInt(n), bh), raw = Buffer.from(x.b64, 'base64');
  chk(raw[0] === 1, 'SOL 1 firma'); const sig = raw.slice(1, 65), msg = raw.slice(65);
  chk(ed25519.verify(sig, msg, pub), 'SOL firma'); chk(x.sig === bs58.encode(sig), 'SOL id');
  chk(H(msg.slice(4, 36)) === H(pub) && H(msg.slice(36, 68)) === H(bs58.decode(to)) && H(msg.slice(100, 132)) === H(bs58.decode(bh)), 'SOL cuentas/blockhash');
  const lam = msg.readBigUInt64LE(msg.length - 8); chk(lam === 1000000n + BigInt(n) && msg.readUInt32LE(msg.length - 12) === 2, 'SOL monto');
}
// 6) NEAR: firma ed25519 sobre sha256(tx borsh)
for (let n = 0; n < 15; n++) {
  const seed = rnd(32), pub = ed25519.getPublicKey(seed), signer = H(pub), recv = n % 2 ? 'alguien.near' : H(rnd(32)), bh = rnd(32);
  const x = X.nearTransfer(seed, signer, pub, 77n + BigInt(n), recv, bh, 10n ** 24n * 3n), raw = Buffer.from(x.b64, 'base64');
  let i = 0; const str = () => { const l = raw.readUInt32LE(i); i += 4; const s = raw.slice(i, i + l).toString(); i += l; return s; };
  chk(str() === signer, 'NEAR signer'); chk(raw[i] === 0 && H(raw.slice(i + 1, i + 33)) === H(pub), 'NEAR pubkey'); i += 33;
  chk(raw.readBigUInt64LE(i) === 77n + BigInt(n), 'NEAR nonce'); i += 8; chk(str() === recv, 'NEAR receptor');
  chk(H(raw.slice(i, i + 32)) === H(bh), 'NEAR blockhash'); i += 32; chk(raw.readUInt32LE(i) === 1 && raw[i + 4] === 3, 'NEAR acción Transfer'); i += 5;
  const amt = raw.readBigUInt64LE(i) + (raw.readBigUInt64LE(i + 8) << 64n); chk(amt === 3n * 10n ** 24n, 'NEAR monto'); i += 16;
  const txBytes = raw.slice(0, i); chk(raw[i] === 0 && ed25519.verify(raw.slice(i + 1, i + 65), sha256(txBytes), pub), 'NEAR firma');
  chk(x.hash === bs58.encode(sha256(txBytes)), 'NEAR hash'); chk(raw.length === i + 65, 'NEAR largo');
}
console.log(`firmas: ${ok} verificaciones OK, ${bad} fallas`); process.exit(bad ? 1 : 0);
