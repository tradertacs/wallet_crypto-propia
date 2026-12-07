# HTF Wallet · billetera cripto multi-red de Trader HTF

Dos piezas en HTML autocontenido (sin dependencias externas), con estilo Web 2.0:

- **Generador** (`app/htf-wallet-multired.html`): 100 % sin conexión. Crea la frase de 24 palabras, hasta 10 cuentas en 18 redes,
  la bóveda cifrada (contraseña de la APP + contraseña de ENVÍO + llave de firma 2FA) y las tarjetas "Recibir pagos".
- **Cartera** (`app/htf-cartera.html`): saldos, recibir y enviar. Solo puede conectarse a una lista cerrada de servidores (CSP).
  Las claves se calculan en memoria para firmar y se borran; nunca se guardan ni se envían.

## Carpetas
- `HTF-Wallet/` — paquete listo para usar (lanzadores Windows/Linux/Mac, manual, `LEEME.txt`, `huellas.txt`). Es lo que se copia a la PC o al pendrive.
- `fuente/` — código separado (JS, CSS, HTML). Después de editar: `python3 build.py` rearma las dos apps, recalcula el hash de la CSP y `huellas.txt`.
- `pruebas/` — comparan el núcleo cripto con librerías de referencia independientes (ethers, bitcoinjs, noble, Stellar, Ripple, TON, Sui, Aptos):
  `npm install && npm test`. Prueba de punta a punta en Chrome con servidores simulados: `python3 e2e.py && node cap.check.mjs` (necesita Playwright).

## Resultado de las pruebas (versión actual)
| Prueba | Resultado |
|---|---|
| Direcciones: 18 redes × 10 cuentas × 6 frases (con y sin palabra 25), generador y cartera | 672 / 672 coinciden en cada uno |
| Firmas: ECDSA RFC 6979, EVM EIP-155, BTC/LTC P2WPKH (BIP143), TRON, Solana, NEAR | 1007 / 1007 |
| Bóveda: scrypt, 2FA, contraseña errónea, llave ajena, archivo alterado, keystore v3 ↔ ethers | 16 / 16 |
| Monero: frase de 25 palabras con decodificador estándar | 20 / 20 |
| Archivos de bóveda manipulados para colgar la app (parámetros gigantes, campos corruptos) | 9 / 9 rechazados al instante |
| Punta a punta en Chrome: crear → cifrar → abrir → enviar BNB y BTC → firmas verificadas con ethers y bitcoinjs | OK |

## Protecciones
- CSP con hash del script y lista cerrada de servidores; el generador no tiene ninguna conexión.
- Bóveda: AES-256-GCM + keystore scrypt (N=262144); parámetros de cifrado acotados y MAC comparado en tiempo constante.
- Anti-virus de portapapeles: destino nuevo → escribir sus últimos 4 caracteres desde la fuente original. Firmar sin conexión siempre los pide.
- Anti-envenenamiento: bloquea destinos que imitan (mismo principio y final) una dirección propia o una usada antes. Solo se guarda una huella, no la dirección.
- Freno a intentos de contraseña, auto-bloqueo a los 5 min con cuenta regresiva, borrado al cerrar la ventana, modo privado.
- Topes de comisión (EVM por red, BTC/LTC 1000 sat/vB y 10 %), verificación de chainId y de que lo firmado coincide con lo pedido.
- Lanzador: perfil aislado sin extensiones, red bloqueada en modo sin conexión, comprobación de `huellas.txt` y **huella maestra** para anotar en papel.

## Límites honestos
- Criptografía propia sin auditoría profesional: hacer una antes de distribuirla o venderla.
- Los servidores en línea solo se probaron simulados: empezar con montos chicos.
- La firma en JavaScript no es de tiempo constante: para montos grandes, firmar sin conexión o usar Ledger/Trezor.
- El generador nunca debe alojarse en un servidor. La cartera solo en un subdominio propio, HTTPS y hosting estático.
