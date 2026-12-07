import asyncio, json, re, os, shutil
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
APP = 'file://' + os.path.join(HERE, '..', 'HTF-Wallet', 'app') + '/'
os.makedirs(os.path.join(HERE, 'capturas'), exist_ok=True)
CHROME = os.environ.get('CHROME') or shutil.which('google-chrome') or shutil.which('chromium')
CAP = {'raw': [], 'btc': []}
def evm_rpc(req):
    m, p = req.get('method'), req.get('params')
    r = {'eth_chainId': '0x38', 'eth_getBalance': hex(2 * 10**18), 'eth_call': '0x' + '0' * 63 + '0', 'eth_getTransactionCount': '0x5', 'eth_gasPrice': hex(10**9), 'eth_estimateGas': '0x5208'}
    if m == 'eth_call' and p and p[0]['data'].startswith('0x70a08231') and p[0]['to'].lower() == '0x55d398326f99059ff775485246999027b3197955': r['eth_call'] = hex(250 * 10**18)
    if m == 'eth_sendRawTransaction': CAP['raw'].append(p[0]); return {'jsonrpc': '2.0', 'id': req.get('id'), 'result': '0x' + 'ab' * 32}
    return {'jsonrpc': '2.0', 'id': req.get('id'), 'result': r.get(m, '0x0')}
async def route(rt):
    u = rt.request.url; body = rt.request.post_data
    if 'bsc' in u:
        j = json.loads(body); out = [evm_rpc(x) for x in j] if isinstance(j, list) else evm_rpc(j)
        return await rt.fulfill(status=200, content_type='application/json', body=json.dumps(out))
    if 'mempool.space/api' in u:
        if u.endswith('/utxo'): return await rt.fulfill(status=200, content_type='application/json', body=json.dumps([{'txid': 'aa' * 32, 'vout': 1, 'value': 150000, 'status': {'confirmed': True}}]))
        if 'fees/recommended' in u: return await rt.fulfill(status=200, content_type='application/json', body=json.dumps({'fastestFee': 12, 'halfHourFee': 8, 'hourFee': 5, 'economyFee': 2}))
        if u.endswith('/tx'): CAP['btc'].append(body); return await rt.fulfill(status=200, content_type='text/plain', body='cd' * 32)
        return await rt.fulfill(status=200, content_type='application/json', body=json.dumps({'chain_stats': {'funded_txo_sum': 150000, 'spent_txo_sum': 0}, 'mempool_stats': {'funded_txo_sum': 0, 'spent_txo_sum': 0}}))
    return await rt.fulfill(status=503, body='simulado: sin servidor')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True, bypass_csp=True)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        # ---------- 1. Generador: crear + cifrar ----------
        await pg.goto(APP + 'htf-wallet-multired.html#app-offline'); await pg.wait_for_function("!document.getElementById('gen').disabled", timeout=30000)
        await pg.select_option('#acN', '2'); await pg.click('#gen'); await pg.wait_for_selector('#custom:not(.hidden)')
        words = await pg.evaluate("entropyToMnemonic(S.entropy).split(' ')"); idx = await pg.evaluate("S.quizIdx")
        await pg.evaluate("document.getElementById('encWrap').open = true")
        for i, n in enumerate(idx): await pg.fill(f'#q{i}', words[n])
        await pg.click('#qBtn')
        await pg.fill('#pwA', 'App-Pass-2026'); await pg.fill('#pwA2', 'App-Pass-2026')
        await pg.click('#genPw'); sendpw = await pg.input_value('#pw'); await pg.click('#encBtn')
        await pg.wait_for_function("document.getElementById('encStatus').className.includes('ok') || document.getElementById('encStatus').className.includes('err')", timeout=60000)
        print('cifrado:', await pg.text_content('#encStatus'))
        vault, llave, a0 = await pg.evaluate("[S.encJson, S.llave, addressesFromSeed(S.seed,0)]")
        await pg.screenshot(path=os.path.join(HERE, 'capturas', 'gen-wallet.png'), full_page=False)
        await pg.evaluate("window.scrollTo(0, 0)"); await pg.screenshot(path=os.path.join(HERE, 'capturas', 'gen-wallet-full.png'), full_page=True)
        # ---------- 2. Cartera: abrir ----------
        await pg.route(re.compile(r'^https://'), route)
        await pg.goto(APP + 'htf-cartera.html'); await pg.wait_for_function("!document.getElementById('vGo').disabled", timeout=30000)
        await pg.evaluate("document.querySelector('#vPick details').open = true")
        await pg.fill('#vTxt', vault); await pg.fill('#vPw', 'mala-clave'); await pg.click('#vGo'); await pg.wait_for_timeout(1500)
        print('clave mala →', await pg.text_content('#uOut'))
        await pg.fill('#vPw', 'App-Pass-2026'); await pg.click('#vGo'); await pg.wait_for_selector('#app:not(.hidden)', timeout=30000); await pg.wait_for_timeout(2500)
        print('modo:', await pg.text_content('#mode'), '| temporizador:', await pg.text_content('#tmr'))
        print('saldo BSC:', (await pg.text_content('[data-card=bsc] .bals')).strip()[:80])
        await pg.screenshot(path=os.path.join(HERE, 'capturas', 'cart-app.png'), full_page=False)
        # ---------- 3. Enviar 0.1 BNB a un destino nuevo ----------
        dest = '0x2c7536E3605D9C16a7a3D7b1898e529396a65c23'
        await pg.click('[data-card=bsc] [data-a=send]'); await pg.fill('#sTo', dest); await pg.fill('#sAmt', '0.1'); await pg.click('#sGo')
        await pg.wait_for_selector('.okc'); await pg.check('.okc')
        print('botón con casilla pero sin 4 caracteres → deshabilitado:', await pg.is_disabled('#sGo'))
        await pg.fill('.l4i', 'ZZZZ'); print('4 caracteres incorrectos → deshabilitado:', await pg.is_disabled('#sGo'))
        await pg.fill('.l4i', dest[-4:]); print('4 caracteres correctos → habilitado:', not await pg.is_disabled('#sGo'))
        await pg.fill('.secret .xpw', sendpw); await pg.evaluate("document.querySelectorAll('.secret details').forEach(d => d.open = true)"); await pg.fill('.secret .xk', llave)
        await pg.screenshot(path=os.path.join(HERE, 'capturas', 'cart-send.png'), full_page=False)
        await pg.click('#sGo'); await pg.wait_for_function("document.getElementById('sOut').className.includes('ok') && document.getElementById('sOut').textContent.includes('Enviada') || document.getElementById('sOut').className.includes('err')", timeout=60000)
        print('envío:', await pg.text_content('#sOut'))
        await pg.click('#mClose')
        # ---------- 4. Envenenamiento: mismo principio y final, distinta dirección ----------
        fake = '0x2c75' + 'f' * 32 + '5c23'
        fakecs = await pg.evaluate(f"checksum('{fake[2:]}')")
        await pg.click('[data-card=bsc] [data-a=send]'); await pg.fill('#sTo', fakecs); await pg.fill('#sAmt', '0.1'); await pg.click('#sGo'); await pg.wait_for_timeout(1500)
        print('envenenamiento →', (await pg.text_content('#sOut'))[:110]); await pg.click('#mClose')
        # ---------- 5. Mismo destino otra vez: ya no pide los 4 caracteres ----------
        await pg.click('[data-card=bsc] [data-a=send]'); await pg.fill('#sTo', dest); await pg.fill('#sAmt', '0.05'); await pg.click('#sGo'); await pg.wait_for_selector('.okc')
        print('destino conocido pide 4 caracteres:', await pg.locator('.l4i').count() > 0, '| aviso:', (await pg.text_content('#sPrev .status.ok')))
        await pg.click('#mClose')
        # ---------- 6. Bitcoin: enviar 50 000 sat ----------
        bdest = 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu'
        await pg.click('[data-card=btc] [data-a=send]'); await pg.fill('#sTo', bdest); await pg.fill('#sAmt', '0.0005'); await pg.click('#sGo'); await pg.wait_for_selector('.okc')
        await pg.check('.okc'); await pg.fill('.l4i', bdest[-4:]); await pg.fill('.secret .xpw', sendpw); await pg.evaluate("document.querySelectorAll('.secret details').forEach(d => d.open = true)"); await pg.fill('.secret .xk', llave); await pg.click('#sGo')
        await pg.wait_for_function("document.getElementById('sOut').textContent.includes('Enviada') || document.getElementById('sOut').className.includes('err')", timeout=60000)
        print('envío BTC:', await pg.text_content('#sOut')); await pg.click('#mClose')
        # ---------- 7. Modo privado y cierre ----------
        await pg.click('#privT'); await pg.screenshot(path=os.path.join(HERE, 'capturas', 'cart-priv.png')); await pg.click('#privT')
        await pg.click('#logout'); print('tras cerrar sesión:', await pg.text_content('#mode'), '|', await pg.text_content('#uOut'))
        print('errores JS:', errs)
        json.dump({'raw': CAP['raw'], 'btc': CAP['btc'], 'from': a0['evm'], 'btcfrom': a0['btc'], 'dest': dest, 'bdest': bdest}, open(os.path.join(HERE, 'cap.json'), 'w'))
        await b.close()
asyncio.run(main())
