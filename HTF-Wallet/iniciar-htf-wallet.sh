#!/usr/bin/env bash
# HTF Wallet - lanzador para Linux y Mac (ventana tipo app, perfil aislado)
cd "$(dirname "$0")" || exit 1
DIR="$(pwd)"; DATA="$DIR/datos"
COMMON="--no-first-run --no-default-browser-check --disable-extensions --disable-sync --disable-background-networking --disable-component-update --disable-domain-reliability --disable-default-apps --disable-breakpad --disable-client-side-phishing-detection --disable-features=Translate,MediaRouter,OptimizationHints,AutofillServerCommunication,PasswordManagerOnboarding --force-webrtc-ip-handling-policy=disable_non_proxied_udp"
BR=""
for c in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge brave-browser; do command -v "$c" >/dev/null 2>&1 && BR="$(command -v "$c")" && break; done
for c in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" "/Applications/Chromium.app/Contents/MacOS/Chromium"; do [ -z "$BR" ] && [ -x "$c" ] && BR="$c"; done
[ -z "$BR" ] && { echo "No encontre Chrome, Edge, Brave ni Chromium."; exit 1; }
verify() { if command -v sha256sum >/dev/null 2>&1; then sha256sum -c huellas.txt; else shasum -a 256 -c huellas.txt; fi; }
prep() { mkdir -p "$1/Default"; [ -f "$1/Default/Preferences" ] || cp ajustes/Preferences "$1/Default/Preferences"
  # camara: de "bloqueada" a "preguntar" (para firmar por QR); el microfono sigue bloqueado
  grep -q '"media_stream_camera":2' "$1/Default/Preferences" 2>/dev/null && sed -i.bak 's/"media_stream_camera":2/"media_stream_camera":3/' "$1/Default/Preferences" && rm -f "$1/Default/Preferences.bak"; return 0; }
echo; echo "  HTF WALLET"; echo "  [1] CREAR WALLET (sin conexion; red bloqueada)"; echo "  [2] FIRMAR SIN CONEXION (red bloqueada)"; echo "  [3] MODO EN LINEA (saldos, recibir, enviar)"; echo "  [4] EN LINEA - modo compatible"; echo "  [5] Comprobar integridad"; echo
read -r -p "  Elegi (1-5): " op
case "$op" in
 1) verify >/dev/null 2>&1 || { echo "ATENCION: un archivo cambio. No abras la billetera."; exit 1; }; prep "$DATA/sin-conexion"
    nohup "$BR" --app="file://$DIR/app/htf-wallet-multired.html#app-offline" --user-data-dir="$DATA/sin-conexion" $COMMON --proxy-server="socks5://127.0.0.1:9" --host-resolver-rules="MAP * ~NOTFOUND" --window-size=1180,900 >/dev/null 2>&1 & ;;
 2) verify >/dev/null 2>&1 || { echo "ATENCION: un archivo cambio. No abras la billetera."; exit 1; }; prep "$DATA/sin-conexion"
    nohup "$BR" --app="file://$DIR/app/htf-cartera.html#app-offline" --user-data-dir="$DATA/sin-conexion" $COMMON --proxy-server="socks5://127.0.0.1:9" --host-resolver-rules="MAP * ~NOTFOUND" --window-size=1180,900 >/dev/null 2>&1 & ;;
 3) verify >/dev/null 2>&1 || { echo "ATENCION: un archivo cambio. No abras la billetera."; exit 1; }; prep "$DATA/en-linea"
    nohup "$BR" --app="file://$DIR/app/htf-cartera.html" --user-data-dir="$DATA/en-linea" $COMMON --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE api.blockchair.com , EXCLUDE api.mainnet-beta.solana.com , EXCLUDE api.trongrid.io , EXCLUDE arb1.arbitrum.io , EXCLUDE arbitrum-one-rpc.publicnode.com , EXCLUDE base-rpc.publicnode.com , EXCLUDE bsc-dataseed.binance.org , EXCLUDE bsc-rpc.publicnode.com , EXCLUDE eth.llamarpc.com , EXCLUDE ethereum-rpc.publicnode.com , EXCLUDE free.rpc.fastnear.com , EXCLUDE fullnode.mainnet.aptoslabs.com , EXCLUDE fullnode.mainnet.sui.io , EXCLUDE horizon.stellar.org , EXCLUDE litecoinspace.org , EXCLUDE mainnet.base.org , EXCLUDE mainnet.optimism.io , EXCLUDE mempool.space , EXCLUDE optimism-rpc.publicnode.com , EXCLUDE polygon-bor-rpc.publicnode.com , EXCLUDE polygon-rpc.com , EXCLUDE rpc.mainnet.near.org , EXCLUDE s1.ripple.com , EXCLUDE solana-rpc.publicnode.com , EXCLUDE toncenter.com , EXCLUDE xrplcluster.com" --window-size=1180,900 >/dev/null 2>&1 & ;;
 4) verify >/dev/null 2>&1 || { echo "ATENCION: un archivo cambio. No abras la billetera."; exit 1; }; prep "$DATA/en-linea"
    nohup "$BR" --app="file://$DIR/app/htf-cartera.html" --user-data-dir="$DATA/en-linea" $COMMON --window-size=1180,900 >/dev/null 2>&1 & ;;
 5) verify && echo && echo "  HUELLA MAESTRA (anotala en PAPEL y comparala siempre): $( (command -v sha256sum >/dev/null && sha256sum huellas.txt || shasum -a 256 huellas.txt) | cut -c1-16)" ;;
 *) exit 0 ;;
esac
