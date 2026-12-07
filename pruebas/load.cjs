// Carga el núcleo cripto de la app (sin interfaz) en Node para compararlo con librerías de referencia
const fs = require('fs'), vm = require('vm');
function load(file, endMarker, names) {
  const src = fs.readFileSync(file, 'utf8');
  const cut = src.indexOf(endMarker); if (cut < 0) throw new Error('marker not found ' + endMarker);
  const core = src.slice(0, cut);
  const ctx = { rand: n => globalThis.crypto.getRandomValues(new Uint8Array(n)), document: { fonts: null, getElementById: () => null }, crypto: globalThis.crypto, TextEncoder, TextDecoder, btoa, atob, console, setTimeout, clearTimeout, Uint8Array, BigInt, Math, Date, Promise, Blob };
  vm.createContext(ctx);
  vm.runInContext(core + '\n;globalThis.__X = {' + names.map(n => `${n}: typeof ${n} !== 'undefined' ? ${n} : undefined`).join(',') + '};', ctx, { filename: file });
  return ctx.__X;
}
module.exports = { load };
