# Firma SIN CONEXIÓN de punta a punta, solo con archivos reales: bóveda .json + llave 2FA .txt + solicitud + firmada
#  1) Generador (sin red) → descarga htf-boveda-….json y htf-llave-firma-….txt
#  2) Cartera CON internet (servidores simulados) → abre la bóveda → arma la solicitud BSC y BTC → descarga solicitud-….json
#  3) Cartera SIN internet (toda conexión cortada) → "Firmar sin conexión" con solicitud + bóveda + contraseña + llave → firmada-….json
#  4) Cartera CON internet → "Transmitir firmada" → se captura la transacción y se verifica con ethers / bitcoinjs (cap.check)
import asyncio, os, re, shutil, json, subprocess
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); APP = 'file://' + os.path.join(HERE, '..', 'HTF-Wallet', 'app') + '/'
CHROME = os.environ.get('CHROME') or shutil.which('google-chrome') or shutil.which('chromium')
TMP = os.path.join(HERE, 'capturas', 'archivos'); os.makedirs(TMP, exist_ok=True)
SH = os.environ.get('SHOTS')  # carpeta para capturas de la guía (opcional)
async def shot(pg, name):
    if SH: await pg.screenshot(path=os.path.join(SH, name))
CAP = {'raw': [], 'btc': []}
def evm(r):
    m, p = r.get('method'), r.get('params')
    if m == 'eth_sendRawTransaction': CAP['raw'].append(p[0]); return {'jsonrpc': '2.0', 'id': r.get('id'), 'result': '0x' + 'ab' * 32}
    return {'jsonrpc': '2.0', 'id': r.get('id'), 'result': {'eth_chainId': '0x38', 'eth_getBalance': hex(2 * 10**18), 'eth_getTransactionCount': '0x7', 'eth_gasPrice': hex(10**9), 'eth_estimateGas': '0x5208'}.get(m, '0x' + '0' * 64)}
async def online(rt):
    u, body = rt.request.url, rt.request.post_data
    if 'bsc' in u: j = json.loads(body); return await rt.fulfill(status=200, content_type='application/json', body=json.dumps([evm(x) for x in j] if isinstance(j, list) else evm(j)))
    if 'mempool.space/api' in u:
        if u.endswith('/utxo'): return await rt.fulfill(status=200, content_type='application/json', body=json.dumps([{'txid': 'aa' * 32, 'vout': 1, 'value': 150000, 'status': {'confirmed': True}}]))
        if 'fees' in u: return await rt.fulfill(status=200, content_type='application/json', body=json.dumps({'fastestFee': 12, 'halfHourFee': 8, 'hourFee': 5, 'economyFee': 2}))
        if u.endswith('/tx'): CAP['btc'].append(body); return await rt.fulfill(status=200, content_type='text/plain', body='cd' * 32)
        return await rt.fulfill(status=200, content_type='application/json', body=json.dumps({'chain_stats': {'funded_txo_sum': 150000, 'spent_txo_sum': 0}, 'mempool_stats': {'funded_txo_sum': 0, 'spent_txo_sum': 0}}))
    return await rt.fulfill(status=503, body='x')
async def save(pg, click):
    async with pg.expect_download() as d: await click()
    dl = await d.value; path = os.path.join(TMP, dl.suggested_filename); await dl.save_as(path); return path
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); errs = []
        async def ctx(route=None):
            c = await b.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True, bypass_csp=True); pg = await c.new_page()
            pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
            await pg.route(re.compile(r'^https?://'), route or (lambda rt: rt.abort())); return pg
        # ---------- 1) Generador sin red ----------
        g = await ctx()
        await g.goto(APP + 'htf-wallet-multired.html#app-offline'); await g.wait_for_function("!document.getElementById('gen').disabled", timeout=30000)
        await shot(g, '01-generador.png')
        await g.select_option('#acN', '3'); await g.click('#gen'); await g.wait_for_selector('#custom:not(.hidden)')
        await g.evaluate("document.getElementById('custom').scrollIntoView(); window.scrollBy(0,-90)"); await g.wait_for_timeout(300); await shot(g, '02-wallet-creada.png')
        print('1) palabras visibles en pantalla:', await g.locator('#revWords:visible').count(), '| prueba de palabras visible:', await g.locator('#q0:visible').count())
        await g.click('#encWrap summary'); await g.fill('#pwA', 'App-Pass-2026x'); await g.fill('#pwA2', 'App-Pass-2026x'); await g.click('#genPw'); sendpw = await g.input_value('#pw')
        await g.click('#encBtn'); await g.wait_for_function("document.getElementById('encStatus').className.includes('ok')", timeout=60000)
        print('   guardar bloqueado hasta guardar la llave:', await g.is_disabled('#saveZip'), '→', (await g.text_content('#saveOut'))[:70])
        await g.evaluate("document.getElementById('llBox').scrollIntoView({block:'center'})"); await g.wait_for_timeout(300); await shot(g, '02b-llave-2fa.png')
        vault = await save(g, lambda: g.click('#dlks')); llave = await save(g, lambda: g.click('#llDl'))
        print('   guardar habilitado tras descargar la llave:', not await g.is_disabled('#saveZip'), '| archivos:', os.path.basename(vault), os.path.basename(llave))
        # ---------- 2) Cartera con internet: preparar solicitudes ----------
        on = await ctx(online)
        await on.goto(APP + 'htf-cartera.html'); await on.wait_for_function("!document.getElementById('vGo').disabled", timeout=30000)
        await on.set_input_files('#vFile', vault); await on.fill('#vPw', 'App-Pass-2026x'); await on.click('#vGo'); await on.wait_for_selector('#app:not(.hidden)', timeout=30000); await on.wait_for_timeout(1500)
        reqs = []
        for net, to, amt in [('bsc', '0x2c7536E3605D9C16a7a3D7b1898e529396a65c23', '0.25'), ('btc', 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu', '0.0005')]:
            await on.click(f'[data-card={net}] [data-a=send]'); await on.fill('#sTo', to); await on.fill('#sAmt', amt); await on.select_option('#sHow', 'off'); await on.click('#sGo')
            await on.wait_for_selector('.okc'); await on.check('.okc'); await on.fill('.l4i', to[-4:])
            print(f'2) {net}: la PC con internet NO pide contraseña de ENVÍO ni llave:', await on.locator('.secret').count() == 0)
            if net == 'bsc': await on.evaluate("document.querySelector('#modal').scrollTop = 0"); await shot(on, '09-solicitud.png')
            reqs.append((net, to, await save(on, lambda: on.click('#sGo')))); await on.click('#mClose')
        await on.click('#logout')
        # ---------- 3) Cartera SIN internet: firmar ----------
        off = await ctx()
        await off.goto(APP + 'htf-cartera.html#app-offline'); await off.wait_for_function("document.getElementById('bTest').textContent.includes('OK')", timeout=30000)
        signed = []
        for net, to, rq in reqs:
            await off.click('#tSign'); await off.set_input_files('.rf', rq); await off.wait_for_selector('.okc')
            print(f'3) {net}: lo que se va a firmar →', ' | '.join(t.strip() for t in await off.eval_on_selector_all('.rp .kv', 'e => e.map(x => x.textContent)'))[:150])
            await off.check('.okc'); await off.fill('.l4i', to[-4:])
            await off.set_input_files('.xf', rq); await off.wait_for_timeout(300); print('   si se abre la solicitud en vez de la bóveda →', await off.text_content('.xi'))
            await off.set_input_files('.xf', vault); await off.fill('.xpw', sendpw); await off.set_input_files('.xkf', llave)
            if net == 'bsc': await off.evaluate("document.querySelector('#modal').scrollTop = 260"); await off.wait_for_timeout(200); await shot(off, '10-firmar-sin-conexion.png')
            signed.append(await save(off, lambda: off.click('.rk'))); print('  ', (await off.text_content('.ro'))[:90])
            if net == 'bsc': await off.evaluate("document.querySelector('#modal').scrollTop = 0"); await shot(off, '11-firmada.png')
            await off.click('#mClose')
        # ---------- 4) Cartera con internet: transmitir ----------
        for f in signed:
            await on.click('#tBc'); await on.set_input_files('.bf', f); await on.wait_for_selector('.okc'); await on.check('.okc'); await on.click('.bk')
            await on.wait_for_function("document.querySelector('.bo').textContent.includes('Transmitida') || document.querySelector('.bo').className.includes('err')", timeout=30000)
            print('4)', os.path.basename(f), '→', await on.text_content('.bo'))
            if 'bsc' in f: await shot(on, '12-transmitida.png')
            await on.click('#mClose')
        froms = json.loads(open(vault).read())
        json.dump({'raw': CAP['raw'], 'btc': CAP['btc'], 'from': json.loads(open(reqs[0][2]).read())['from'], 'btcfrom': json.loads(open(reqs[1][2]).read())['from'], 'dest': reqs[0][1], 'bdest': reqs[1][1]}, open(os.path.join(HERE, 'cap.json'), 'w'))
        print('errores JS:', errs); await b.close()
asyncio.run(main())
