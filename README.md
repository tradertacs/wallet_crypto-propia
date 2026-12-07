# HTF Wallet · tu billetera cripto propia de uso diario

**Trader HTF** · 18 redes · hasta **10 cuentas por red** · recibir y enviar · sin intermediarios

![Cómo usar HTF Wallet](docs/como-usar.png)

---

## ¿Para qué sirve?

HTF Wallet es una billetera **propia, para el uso de todos los días**. Las claves son solo tuyas: no hay empresa, ni registro, ni nadie que pueda congelarte los fondos.

**El problema que resuelve.** Muchos brokers, cuando querés retirar, buscan cualquier excusa para no pagarte. Una de las más comunes es que *"esa wallet aparece en otra cuenta"* o *"los fondos vienen de otra fuente"*. Con HTF Wallet tenés **hasta 10 cuentas por red, todas salidas de la misma frase de 24 palabras**, y cada cuenta tiene sus propias direcciones. Usás **una cuenta distinta para cada broker o para cada fuente de ingresos**. Así nada se mezcla, tu historial queda separado y no les das excusas.

**Cómo la uso yo** (Jorge Alejandro):

- **Para depositar en mi broker:** paso los fondos de mi exchange a la cuenta de HTF Wallet que uso solo para ese broker, y de ahí los deposito. Los retiros vuelven a esa misma cuenta.
- **Para guardar:** dejo los fondos en mi bóveda (archivo cifrado + papel) y, cuando los necesito, los envío a mi exchange.
- **Para recibir pagos:** genero una cuenta **solo para cobrar**. Cuando entra el pago, lo envío a mi exchange.

> Respetá las reglas de cada plataforma. Separar tus direcciones es privacidad y orden, no una forma de saltarte sus condiciones.

---

## Qué trae

| Pieza | Para qué | Internet |
|---|---|---|
| **Generador** (`app/htf-wallet-multired.html`) | Crear la wallet: 24 palabras, de 1 a 10 cuentas, bóveda cifrada, llave 2FA y tarjetas "Recibir pagos" | **No.** La red queda bloqueada |
| **Cartera HTF** (`app/htf-cartera.html`) | Ver saldos, recibir y enviar | Sí, solo a una lista cerrada de servidores públicos |
| **Lanzador** (`Iniciar-HTF-Wallet.bat` / `iniciar-htf-wallet.sh`) | Abre cada pieza como app, en un perfil aislado y sin extensiones, y comprueba que nada fue alterado | — |

**Redes:** BNB Smart Chain, Ethereum, Arbitrum, Base, Optimism, Polygon, TRON, Bitcoin, Litecoin, Solana, NEAR, XRP, Stellar, TON, Sui, Aptos, Zcash y Monero. Incluye USDT y USDC en las redes principales.
**Enviar desde la cartera:** EVM (BSC, Ethereum, Arbitrum, Base, Optimism, Polygon y sus tokens), TRON (TRX y USDT TRC20), Bitcoin, Litecoin, Solana (SOL) y NEAR. En las demás redes podés ver el saldo y recibir; para enviar se importa la clave en la app oficial de esa red. **Monero:** 10 cuentas (subdirecciones estándar), saldo exacto con Feather solo-vista y envío desde Feather.

---

## Cómo usarla, paso a paso

> Las direcciones de las imágenes son de una **wallet de prueba que ya se borró**. No envíes nada a esas direcciones.

### 1 · Descargar y comprobar
1. Descargá el repositorio (botón verde **Code → Download ZIP**) y descomprimilo. Usá la carpeta **`HTF-Wallet`**.
2. Abrí el lanzador: **Windows** `Iniciar-HTF-Wallet.bat` (doble clic) · **Linux/Mac** `./iniciar-htf-wallet.sh`.
3. Elegí **[5] Comprobar archivos**. Tiene que decir que todo está bien. Te muestra la **HUELLA MAESTRA** (16 caracteres): **anotala en papel** y comparala cada vez. Si un día no coincide, alguien modificó la billetera: no la abras.

### 2 · Crear la wallet (sin internet)
Lanzador → **[1] CREAR WALLET**. La red queda bloqueada: el generador no puede conectarse a nada.

![Generador](docs/01-generador.png)

1. Elegí **cuántas cuentas** querés (1 a 10). Por ejemplo: una por broker, una para cobros y una para ahorro.
2. Tocá **Generar wallet nueva**. Anotá las **24 palabras en papel** (nunca en fotos ni en la nube). La app te pide 3 palabras al azar para confirmar que las anotaste bien.
3. Elegí la red y la cuenta para ver cada dirección y su tarjeta "Recibir pagos".

![Wallet creada: cuentas, redes y tarjeta](docs/02-wallet-creada.png)

### 3 · Protegerla
En **"Proteger la wallet"**:
- **Contraseña de la APP:** solo abre la cartera para ver saldos y direcciones. No puede mover fondos.
- **Contraseña de ENVÍO:** la que se pide cada vez que firmás o enviás. Tiene que ser distinta de la de la app.
- **Llave de firma (2FA):** un código `htf2fa1…` que se descarga como archivo. Hace falta para enviar.

Tocá **Cifrar respaldo** y después **Guardar todo en el pendrive** (o el ZIP). Guardá:
- la **bóveda `.json`** en **dos lugares**;
- la **llave 2FA** en **otro lugar**, separada de la bóveda;
- las **24 palabras** en papel.

Si perdés la bóveda o la llave, recuperás todo con las 24 palabras.

### 4 · Abrir la cartera
Lanzador → **[3] MODO EN LÍNEA**. Abrí tu bóveda (o arrastrala) y escribí la **contraseña de la APP**.

![Abrir la cartera](docs/03-abrir-cartera.png)

Arriba elegís la **cuenta (1 a 10)**. Con **"Solo con saldo"** ves únicamente las redes con fondos; esas se resaltan en dorado. El reloj de arriba muestra cuánto falta para que la sesión se cierre sola (5 minutos sin uso).

![Saldos por cuenta](docs/04-cartera-saldos.png)

### 5 · Recibir
Tocá **Recibir** en la red que corresponde: te muestra el QR y la dirección. **Siempre la misma red de los dos lados** (por ejemplo, USDT **TRC20** a TRON, USDT **BEP20** a BSC). Si se envía por otra red, los fondos se pueden perder.

![Recibir](docs/05-recibir.png)

### 6 · Enviar (a tu exchange o a tu broker)
Tocá **Enviar**, elegí el activo, pegá el destino y el monto, y tocá **Revisar envío**. La cartera te muestra todo antes de firmar:

![Enviar con verificación](docs/06-enviar.png)

- **Anti-virus de portapapeles:** si es un destino **nuevo**, escribí sus **últimos 4 caracteres** leyéndolos de la **fuente original** (la página de depósito de tu exchange o broker), no de la cartera. Si un virus cambió la dirección al pegarla, no coinciden y no se puede firmar.
- **Anti-envenenamiento:** si el destino se parece a una dirección tuya o a una que ya usaste (mismo principio y final) pero no es la misma, el envío se bloquea.
- Marcás la casilla, escribís la **contraseña de ENVÍO** y abrís la **llave 2FA**. Se firma, se envía y la clave se borra de la memoria.

**Montos grandes:** en "¿Cómo querés firmar?" elegí **"Después, en un dispositivo SIN conexión"**. Se guarda una solicitud. La firmás en una PC sin internet (lanzador → **[2] FIRMAR SIN CONEXIÓN**) y transmitís el archivo firmado con **"Transmitir firmada"**.

### Monero: ver el saldo exacto y enviar
Monero oculta los saldos: con la dirección sola nadie (ni la cartera) puede verlos. Para eso está **Feather Wallet** en modo **solo-vista**:

1. En la tarjeta de Monero tocá **Solo-vista (Feather)**. Te pide la contraseña de ENVÍO y la llave 2FA (solo para calcular la clave de vista).
2. Te arma la **ficha**: dirección principal, **clave de vista**, **altura de restauración** (sale de la fecha en que creaste la wallet, así Feather no escanea desde 2014) y las direcciones de las **10 cuentas**. La clave de gasto **no** aparece.
3. En Feather: **Restaurar desde claves** → dirección principal + clave de vista, **sin clave de gasto**, y la altura. Ves el saldo exacto y cada depósito de las 10 cuentas, **sin poder mover nada**.
4. **Para enviar Monero:** abrí Feather con la **frase Monero de 25 palabras** (generador → Monero → *Ver clave de esta red*).

![Monero solo-vista para Feather](docs/08-monero-solo-vista.png)

- **Las 10 cuentas también en Monero:** la cuenta N usa la subdirección estándar (N-1, 0), con direcciones que empiezan con `8…`. La cuenta 1 es la dirección principal (`4…`). Feather y Monero GUI las encuentran solas.
- **Solo-vista ve todo lo que ENTRA.** Lo que sale se ve exacto en la billetera completa, la de las 25 palabras.
- **La ficha no mueve fondos, pero es privada:** quien la tenga ve tus movimientos. No la subas a la nube.

### 7 · Modo privado y cierre
El **ojo** de arriba oculta saldos y direcciones para compartir pantalla o grabar. **Cerrar sesión** borra todo de la memoria.

![Modo privado](docs/07-modo-privado.png)

---

## Reglas de oro
1. **Primer envío a un destino nuevo:** un monto chico de prueba.
2. **Misma red** al enviar y al recibir.
3. Para mover tokens (USDT, USDC) dejá un poco de la moneda de la red (**TRX, BNB, ETH…**) para pagar la comisión.
4. **24 palabras en papel**, lejos de la PC. Contraseñas y llave 2FA, cada una en un lugar distinto.
5. **Teléfono:** en Android abrí el `.html` con Chrome (modo avión para crear). En iPhone, usala solo para ver; creá y firmá en la PC.

---

## Seguridad
- **Claves:** se calculan en memoria solo para firmar y se borran. Nunca se guardan ni se envían.
- **Conexiones:** política de seguridad (CSP) con huella del código y lista cerrada de servidores. El generador no tiene ninguna conexión.
- **Bóveda:** AES-256-GCM + scrypt (N = 262 144). Para enviar hacen falta la contraseña de ENVÍO **y** la llave 2FA. Rechaza archivos manipulados.
- **Envíos:** anti-virus de portapapeles, anti-envenenamiento de direcciones, topes de comisión y verificación de que lo firmado es exactamente lo pedido.
- **Sesión:** freno a intentos de contraseña, auto-bloqueo a los 5 minutos, borrado al cerrar la ventana y modo privado.

### Pruebas (versión actual)
| Prueba | Resultado |
|---|---|
| Direcciones: 18 redes × 10 cuentas × 6 frases, con y sin palabra 25, contra librerías de referencia (ethers, bitcoinjs, noble, Stellar, Ripple, TON, Sui, Aptos) | 672 / 672 en el generador y 672 / 672 en la cartera |
| Firmas: ECDSA RFC 6979, EVM EIP-155, BTC/LTC P2WPKH, TRON, Solana y NEAR | 1007 / 1007 |
| Bóveda: contraseña errónea, llave ajena, archivo alterado, compatibilidad keystore v3 ↔ ethers | 16 / 16 |
| Monero contra **monero-ts** (la librería oficial wallet2): clave de vista, frase de 25 palabras, dirección principal, las 10 cuentas (subdirecciones), ficha solo-vista, validador de direcciones y altura de restauración contra bloques reales | 680 / 680 |
| Bóvedas manipuladas para colgar la app | 9 / 9 rechazadas al instante |
| Punta a punta en Chrome: crear → cifrar → abrir → enviar BNB y BTC → firmas verificadas con ethers y bitcoinjs | OK |

Para correrlas: `cd pruebas && npm install && npm test`.

### Límites honestos
- Es criptografía propia **sin auditoría profesional**. Hacé una antes de distribuirla o venderla.
- Las conexiones con los servidores en línea solo se probaron con servidores simulados. Empezá con montos chicos.
- La firma en JavaScript no es de tiempo constante. Para ahorros grandes, firmá sin conexión o usá una billetera de hardware.
- El generador **nunca** se aloja en un servidor. La cartera solo puede alojarse en un subdominio propio, con HTTPS y hosting estático.

---

## Próximamente
- **Intercambios descentralizados:** cambiar entre monedas y redes directamente desde la wallet, sin exchange ni intermediarios.

---

## Para desarrolladores
- `HTF-Wallet/`: el paquete listo para usar.
- `fuente/`: el código separado (JS, CSS y HTML). Después de editar, `python3 build.py` vuelve a armar las dos apps y actualiza la huella de la CSP y `huellas.txt`.
- `pruebas/`: comparaciones con librerías de referencia (`npm test`) y la prueba de punta a punta en Chrome (`python3 e2e.py`).

**Trader HTF · High Timeframe Trading** · creado por Jorge Alejandro
