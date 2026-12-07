@echo off
setlocal EnableExtensions
chcp 65001 >nul 2>&1
title HTF Wallet
cd /d "%~dp0"
set "APP=%~dp0app"
set "DATA=%~dp0datos"
set "COMMON=--no-first-run --no-default-browser-check --disable-extensions --disable-sync --disable-background-networking --disable-component-update --disable-domain-reliability --disable-default-apps --disable-breakpad --disable-client-side-phishing-detection --disable-features=Translate,MediaRouter,OptimizationHints,AutofillServerCommunication,PasswordManagerOnboarding --force-webrtc-ip-handling-policy=disable_non_proxied_udp"

if not exist "%~dp0huellas.txt" goto nozip
if not exist "%~dp0app\htf-cartera.html" goto nozip
if not exist "%~dp0app\htf-wallet-multired.html" goto nozip
echo "%~dp0" | findstr /i /c:".zip" /c:"\Temp\" >nul && goto nozip

:menu
cls
echo.
echo   ==========================================================
echo      HTF WALLET  -  tu billetera como app, fuera del navegador
echo   ==========================================================
echo.
echo      [1]  CREAR WALLET        modo sin conexion (red BLOQUEADA)
echo      [2]  FIRMAR SIN CONEXION firmar una solicitud (red BLOQUEADA)
echo      [3]  MODO EN LINEA       ver saldos, recibir y enviar
echo      [4]  EN LINEA - modo compatible (solo si el [3] no carga saldos)
echo      [5]  Comprobar que los archivos no fueron alterados
echo      [6]  Salir
echo.
set "op="
set /p "op=     Elegi una opcion (1-6): "
if "%op%"=="1" goto offline
if "%op%"=="2" goto signoff
if "%op%"=="3" goto online
if "%op%"=="4" goto onlinecompat
if "%op%"=="5" goto verify
if "%op%"=="6" exit /b 0
goto menu

:nozip
cls
echo.
echo   ATENCION: estas abriendo el lanzador DENTRO del ZIP (o desde una carpeta temporal).
echo   Asi faltan archivos y tus datos guardados se perderian.
echo.
echo   Hace esto:  clic derecho sobre HTF-Wallet.zip  ^>  "Extraer todo..."
echo   y abri el .bat desde la carpeta ya extraida (por ejemplo en el Escritorio).
echo.
pause
exit /b 1

:findbr
set "BR="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BR=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined BR if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BR=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined BR if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "BR=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not defined BR if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BR=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined BR if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BR=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not defined BR if exist "%ProgramFiles%\BraveSoftware\Brave-Browser\Application\brave.exe" set "BR=%ProgramFiles%\BraveSoftware\Brave-Browser\Application\brave.exe"
exit /b 0

:check
call :findbr
if not defined BR (
  echo.
  echo   No encontre Chrome, Edge ni Brave. Instala uno y volve a abrir este archivo.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -Command "Set-Location -LiteralPath '%~dp0'; $ok=$true; foreach($l in Get-Content -LiteralPath 'huellas.txt'){ if($l -match '^([0-9a-f]{64})  (.+)$'){ if(-not (Test-Path -LiteralPath $matches[2])){ Write-Host ('FALTA: '+$matches[2]) -ForegroundColor Red; $ok=$false; continue }; $h=(Get-FileHash -Algorithm SHA256 -LiteralPath $matches[2]).Hash.ToLower(); if($h -ne $matches[1]){ Write-Host ('ALTERADO: '+$matches[2]) -ForegroundColor Red; $ok=$false } else { Write-Host ('  OK   '+$matches[2]) } } }; if(-not $ok){ exit 1 }"
if errorlevel 1 (
  echo.
  echo   ATENCION: un archivo cambio. NO abras la billetera. Volve a copiarla desde tu respaldo original.
  pause
  exit /b 1
)
exit /b 0

:prep
if not exist "%~1\Default" mkdir "%~1\Default"
if not exist "%~1\Default\Preferences" copy /y "%~dp0ajustes\Preferences" "%~1\Default\Preferences" >nul
rem camara: de "bloqueada" a "preguntar" (para firmar por QR); el microfono sigue bloqueado
powershell -NoProfile -Command "$p='%~1\Default\Preferences'; if (Test-Path -LiteralPath $p) { $t=[IO.File]::ReadAllText($p); $n=$t.Replace('\"media_stream_camera\":2','\"media_stream_camera\":3'); if ($n -ne $t) { [IO.File]::WriteAllText($p,$n) } }" >nul 2>&1
exit /b 0

:fileurl
set "URL="
for /f "usebackq delims=" %%U in (`powershell -NoProfile -Command "([System.Uri]'%~1').AbsoluteUri"`) do set "URL=%%U"
exit /b 0

:offline
call :check || goto menu
call :prep "%DATA%\sin-conexion"
call :fileurl "%APP%\htf-wallet-multired.html"
start "" "%BR%" --app="%URL%#app-offline" --user-data-dir="%DATA%\sin-conexion" %COMMON% --proxy-server="socks5://127.0.0.1:9" --host-resolver-rules="MAP * ~NOTFOUND" --window-size=1180,900
echo.
echo   Abierto el MODO SIN CONEXION (red bloqueada). Podes cerrar esta ventana.
timeout /t 3 >nul
exit /b 0

:signoff
call :check || goto menu
call :prep "%DATA%\sin-conexion"
call :fileurl "%APP%\htf-cartera.html"
start "" "%BR%" --app="%URL%#app-offline" --user-data-dir="%DATA%\sin-conexion" %COMMON% --proxy-server="socks5://127.0.0.1:9" --host-resolver-rules="MAP * ~NOTFOUND" --window-size=1180,900
echo.
echo   Abierta la CARTERA sin red: usa "Firmar sin conexion". Podes cerrar esta ventana.
timeout /t 3 >nul
exit /b 0

:online
call :check || goto menu
call :prep "%DATA%\en-linea"
call :fileurl "%APP%\htf-cartera.html"
start "" "%BR%" --app="%URL%" --user-data-dir="%DATA%\en-linea" %COMMON% --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE api.blockchair.com , EXCLUDE api.mainnet-beta.solana.com , EXCLUDE api.trongrid.io , EXCLUDE arb1.arbitrum.io , EXCLUDE arbitrum-one-rpc.publicnode.com , EXCLUDE base-rpc.publicnode.com , EXCLUDE bsc-dataseed.binance.org , EXCLUDE bsc-rpc.publicnode.com , EXCLUDE eth.llamarpc.com , EXCLUDE ethereum-rpc.publicnode.com , EXCLUDE free.rpc.fastnear.com , EXCLUDE fullnode.mainnet.aptoslabs.com , EXCLUDE fullnode.mainnet.sui.io , EXCLUDE horizon.stellar.org , EXCLUDE litecoinspace.org , EXCLUDE mainnet.base.org , EXCLUDE mainnet.optimism.io , EXCLUDE mempool.space , EXCLUDE optimism-rpc.publicnode.com , EXCLUDE polygon-bor-rpc.publicnode.com , EXCLUDE polygon-rpc.com , EXCLUDE rpc.mainnet.near.org , EXCLUDE s1.ripple.com , EXCLUDE solana-rpc.publicnode.com , EXCLUDE toncenter.com , EXCLUDE xrplcluster.com" --window-size=1180,900
echo.
echo   Abierto el MODO EN LINEA. Podes cerrar esta ventana.
timeout /t 3 >nul
exit /b 0

:onlinecompat
call :check || goto menu
call :prep "%DATA%\en-linea"
call :fileurl "%APP%\htf-cartera.html"
start "" "%BR%" --app="%URL%" --user-data-dir="%DATA%\en-linea" %COMMON% --window-size=1180,900
echo.
echo   Abierto el MODO EN LINEA (compatible). Podes cerrar esta ventana.
timeout /t 3 >nul
exit /b 0

:verify
call :check
if not errorlevel 1 echo. & echo   Todo en orden: los archivos coinciden con huellas.txt.
echo.
echo   HUELLA MAESTRA (anotala en PAPEL la primera vez y comparala siempre):
powershell -NoProfile -Command "(Get-FileHash -Algorithm SHA256 -LiteralPath '%~dp0huellas.txt').Hash.ToLower().Substring(0,16)"
echo   Si algun dia no coincide con tu papel, alguien cambio la billetera Y sus huellas: NO la abras.
pause
goto menu
