# HTF Wallet · tu billetera cripto propia de uso diario

**Trader HTF** · 18 redes · hasta **10 cuentas por red** · recibir y enviar · sin intermediarios

![Cómo usar HTF Wallet](docs/como-usar.png)

---

## ¿Para qué sirve?

HTF Wallet es una billetera **propia, para el uso de todos los días**. Las claves son solo tuyas: no hay empresa, ni registro, ni nadie que pueda congelarte los fondos.

**El problema que resuelve.** Muchos brokers, cuando querés retirar, buscan cualquier excusa para no pagarte. Una de las más comunes es que *"esa wallet aparece en otra cuenta"* o *"los fondos vienen de otra fuente"*. Con HTF Wallet tenés **hasta 10 cuentas en cada una de las 18 redes, todas dentro de una sola bóveda cifrada (.json)**, y cada cuenta tiene sus propias direcciones. Usás **una cuenta distinta para cada broker o para cada fuente de ingresos**. Así nada se mezcla, tu historial queda separado y no les das excusas.

**Cómo la uso yo** (Jorge Alejandro):

- **Para depositar en mi broker:** paso los fondos de mi exchange a la cuenta de HTF Wallet que uso solo para ese broker, y de ahí los deposito. Los retiros vuelven a esa misma cuenta.
- **Para guardar:** dejo los fondos en mi bóveda (archivo cifrado, fuera de línea) y, cuando los necesito, los envío a mi exchange.
- **Para recibir pagos:** genero una cuenta **solo para cobrar**. Cuando entra el pago, lo envío a mi exchange.

> Respetá las reglas de cada plataforma. Separar tus direcciones es privacidad y orden, no una forma de saltarte sus condiciones.

---

## Qué trae

| Pieza | Para qué | Internet |
|---|---|---|
| **Generador** (`app/htf-wallet-multired.html`) | Crear la wallet: de 1 a 10 cuentas en 18 redes, bóveda cifrada (.json), llave 2FA y tarjetas "Recibir pagos" | **No.** La red queda bloqueada |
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
2. Tocá **Generar wallet nueva**. No hay frase de palabras: **todo queda dentro de la bóveda .json** que creás en el paso 3.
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
- las **dos contraseñas** en papel, lejos del pendrive.

**Paper wallet (opcional, apagado por defecto).** La tarjeta normal solo muestra la dirección para cobrar. Si querés un respaldo en papel, activá *Paper wallet* en el paso 3: se agrega el respaldo a la tarjeta (cifrado por defecto) y aparece el botón para descargarlo. Si no lo activás, no se genera ninguna imagen de respaldo.

![Llave 2FA y respaldo](docs/02b-llave-2fa.png)

> **Importante: no hay frase de palabras.** Para mover fondos hacen falta las **tres cosas**: bóveda `.json` + contraseña de ENVÍO + llave 2FA. Si perdés una, los fondos no se pueden recuperar. Por eso el generador **no te deja guardar** hasta que descargues o anotes la llave. Hacé copias.

### 4 · Abrir la cartera
Lanzador → **[3] MODO EN LÍNEA**. Abrí tu bóveda (o arrastrala) y escribí la **contraseña de la APP**.

![Abrir la cartera](docs/03-abrir-cartera.png)

Arriba elegís la **cuenta (1 a 10)**. Las redes aparecen **en lista, una debajo de la otra**: a la izquierda la red, en el centro el saldo, los tokens y la dirección completa, y a la derecha las acciones. Las que tienen fondos **suben solas arriba** con la marca **CON SALDO**. Con **"Solo con saldo"** ocultás el resto. El reloj de arriba muestra cuánto falta para que la sesión se cierre sola (5 minutos sin uso).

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

**Montos grandes:** firmá sin conexión (ver la sección siguiente).

### Firmar sin conexión (montos grandes)
La clave **nunca toca una PC con internet**. Entre las dos PC viajan solo la solicitud y la firmada, **por QR (sin cables)** o por pendrive:

1. **PC con internet → solicitud.** En *Enviar* elegí **"Después, en un dispositivo SIN conexión"**, revisá y tocá **Guardar solicitud**. Se descarga `solicitud-….json`. Esta PC **no te pide** la contraseña de ENVÍO ni la llave.

   ![Solicitud](docs/09-solicitud.png)

2. **PC sin internet → firmar.** Lanzador → **[2] FIRMAR SIN CONEXIÓN** (o *Firmar sin conexión* en la cartera). Abrí la solicitud, verificá destino y monto, escribí los últimos 4 caracteres, abrí tu **bóveda `.json`**, escribí la **contraseña de ENVÍO** y abrí la **llave 2FA**. Tocá **Firmar**: se descarga `firmada-….json`.

   ![Firmar sin conexión](docs/10-firmar-sin-conexion.png)

   ![Firmada](docs/11-firmada.png)

3. **PC con internet → transmitir.** *Transmitir firmada* → abrí `firmada-….json`, marcá la casilla y tocá **Transmitir a la red**. No usa ninguna clave.

   ![Transmitida](docs/12-transmitida.png)

Funciona en las redes EVM (BSC, Ethereum, Arbitrum, Base, Optimism, Polygon), TRON, Bitcoin, Litecoin y NEAR. Solana se firma solo en el momento, porque la transacción vence en ~1 minuto.

#### Por QR, sin cables ni pendrive (la idea "firmador frío")
Usá una **PC o laptop vieja que nunca se conecte a internet** (con cámara) como firmador. Así **no pasa ningún archivo ni pendrive** entre las dos PC: solo luz de una pantalla a una cámara. Es el mismo principio de las billeteras de hardware que firman por QR.

1. En la PC con internet, después de *Guardar solicitud*, tocá **📱 Mostrar la solicitud como QR**. Si no entra en uno, aparece como **QR animado** (varios cuadros que se repiten solos).
2. En la PC sin internet: *Firmar sin conexión* → **📷 Escanear QR de la solicitud** (pide permiso para la cámara). Cuando termina de leer, muestra el **código de control**: tiene que ser **igual** al de la otra pantalla.
3. Verificás, firmás con bóveda + contraseña de ENVÍO + llave 2FA y tocás **📱 Mostrar la firmada como QR**.
4. En la PC con internet: *Transmitir firmada* → **📷 Escanear QR de la firmada**. La cartera avisa si la firmada **corresponde a la solicitud que creaste en esta sesión**.

![Solicitud como QR](docs/15-qr-solicitud.png)

![Firmada como QR](docs/16-qr-firmada.png)

**Por qué es seguro:**
- **Lo que viaja no es secreto.** El QR lleva la solicitud y la firmada, nunca la bóveda, la contraseña ni la llave.
- **Lo que se firma se revisa en la PC sin internet.** El firmador muestra destino y monto leídos de los datos, y pide los últimos 4 caracteres del destino.
- **El código de control detecta QR dañados o mezclados.** Cada cuadro lleva una huella SHA-256; si los datos no coinciden con ella, se descartan.
- **Límites estrictos en lo que entra por QR.** Máximo 120 cuadros y 120 KB; los datos comprimidos se frenan antes de llenar la memoria ("bomba de compresión"). Las solicitudes y firmadas también se validan campo por campo.
- **La firmada se controla antes de transmitir.** Si alguien cambia el destino, el monto o la red, no se transmite.
- **La cámara solo se enciende cuando tocás "Escanear"** y se apaga al terminar o al cerrar la ventana. El micrófono sigue bloqueado.

### Monero: ver el saldo exacto y enviar
Monero oculta los saldos: con la dirección sola nadie (ni la cartera) puede verlos. Para eso está **Feather Wallet** en modo **solo-vista**:

1. En la tarjeta de Monero tocá **Solo-vista (Feather)**. Te pide la contraseña de ENVÍO y la llave 2FA (solo para calcular la clave de vista).
2. Te arma la **ficha**: dirección principal, **clave de vista**, **altura de restauración** (sale de la fecha en que creaste la wallet, así Feather no escanea desde 2014) y las direcciones de las **10 cuentas**. La clave de gasto **no** aparece.
3. En Feather: **Restaurar desde claves** → dirección principal + clave de vista, **sin clave de gasto**, y la altura. Ves el saldo exacto y cada depósito de las 10 cuentas, **sin poder mover nada**.
4. **Para enviar Monero:** abrí Feather con la **frase Monero de 25 palabras**. Es la frase propia de Monero, no la de BIP39; la ves en el generador, abriendo tu bóveda → Monero → *Ver clave de esta red*.

![Monero solo-vista para Feather](docs/08-monero-solo-vista.png)

- **Las 10 cuentas también en Monero:** la cuenta N usa la subdirección estándar (N-1, 0), con direcciones que empiezan con `8…`. La cuenta 1 es la dirección principal (`4…`). Feather y Monero GUI las encuentran solas.
- **Solo-vista ve todo lo que ENTRA.** Lo que sale se ve exacto en la billetera completa de Feather.
- **La ficha no mueve fondos, pero es privada:** quien la tenga ve tus movimientos. No la subas a la nube.

### 7 · Modo privado y cierre
- **Tapar y destapar.** El **ojo** de arriba **tapa todas las wallets**: saldo y dirección quedan ocultos de verdad (no es un desenfoque), ideal para compartir pantalla o grabar. Tocá *"Tapada · tocá para destapar"* para ver **una** wallet: se vuelve a tapar sola a los 30 segundos. La preferencia se recuerda.
- **Ocultar redes que no usás.** La **✕** de cada red la saca de la lista. Arriba aparece *"Redes ocultas (N)"* para volver a mostrarlas; los fondos no se tocan. Si la red tiene saldo, te pide confirmación.
- **Cerrar sesión** borra todo de la memoria.

![Wallets tapadas](docs/13-tapadas.png)

![Redes ocultas](docs/14-redes-ocultas.png)

---

## Reglas de oro
1. **Primer envío a un destino nuevo:** un monto chico de prueba.
2. **Misma red** al enviar y al recibir.
3. Para mover tokens (USDT, USDC) dejá un poco de la moneda de la red (**TRX, BNB, ETH…**) para pagar la comisión.
4. **Bóveda en dos lugares, llave 2FA aparte (también en dos) y contraseñas en papel.** Sin una de las tres no se puede enviar.
5. **Teléfono:** en Android abrí el `.html` con Chrome (modo avión para crear). En iPhone, usala solo para ver; creá y firmá en la PC.

---

## Seguridad
- **Claves:** se calculan en memoria solo para firmar y se borran. Nunca se guardan ni se envían.
- **Conexiones:** política de seguridad (CSP) con huella del código y lista cerrada de servidores. El generador no tiene ninguna conexión.
- **Bóveda:** AES-256-GCM + scrypt (N = 262 144). Para enviar hacen falta la contraseña de ENVÍO **y** la llave 2FA. Rechaza archivos manipulados.
- **Envíos:** anti-virus de portapapeles, anti-envenenamiento de direcciones, topes de comisión y verificación de que lo firmado es exactamente lo pedido.
- **Sesión:** freno a intentos de contraseña, auto-bloqueo a los 5 minutos, borrado al cerrar la ventana, y wallets tapadas o redes ocultas.
- **Paper wallet:** apagado por defecto.

### Prueba de hackeo (23 de 23 ataques bloqueados)
`pruebas/pentest.py` ataca la wallet como lo haría alguien con mala intención:

| Ataque | Resultado |
|---|---|
| Código inyectado (XSS) en solicitudes, firmadas, bóvedas, direcciones y almacenamiento del navegador | Bloqueado: todo se escapa, aun sin la política de seguridad |
| Firmada alterada: otro destino, otro monto, otra red, firma corrupta o tipo falso | Bloqueado: no se transmite |
| Solicitud maliciosa: red que no coincide, `__proto__`, archivo gigante o sin datos | Bloqueado |
| QR maliciosos: tipo cambiado, 999 cuadros, código inyectado, datos cambiados | Bloqueado |
| Bomba de compresión: 20 MB comprimidos en 98 cuadros de QR | Cortada en 12–27 ms |
| Fuerza bruta de contraseña | Bloqueada: espera creciente después de 3 errores |
| Bóveda manipulada y almacenamiento envenenado | Bloqueado, sin errores |
| Política de seguridad real (CSP) | El generador no puede conectarse a nada; la cartera solo a su lista fija; la firma por QR también se probó con la política activa |

### Pruebas (versión actual)
| Prueba | Resultado |
|---|---|
| Direcciones: 18 redes × 10 cuentas × 6 semillas, contra librerías de referencia (ethers, bitcoinjs, noble, Stellar, Ripple, TON, Sui, Aptos) | 726 / 726 en el generador y 726 / 726 en la cartera |
| Zcash transparente: prefijo comprobado con direcciones t1 reales, 10 cuentas contra derivación independiente y clave WIF | 204 / 204 |
| Firma sin conexión con archivos reales: bóveda .json → solicitud → firma en PC sin red → transmitir; transacciones BSC y BTC verificadas con ethers y bitcoinjs | OK |
| Firma por QR con cámara simulada (video con los cuadros reales de la otra pantalla), también con la política de seguridad real activa; transacción verificada con ethers | OK |
| Tapar/destapar wallets y redes ocultas (incluida una lista manipulada) | OK |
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
- `pruebas/`: comparaciones con librerías de referencia (`npm test`) y pruebas en Chrome. `e2e.py` hace el envío completo, `offline_e2e.py` la firma sin conexión con archivos, `qr_e2e.py` la firma por QR con cámara simulada (`REALCSP=1` para correrla con la política real), `cover_ui.py` prueba tapar y ocultar, `monero_ui.py` el modo solo-vista de Monero y `pentest.py` la prueba de hackeo.

**Trader HTF · High Timeframe Trading** · creado por Jorge Alejandro
