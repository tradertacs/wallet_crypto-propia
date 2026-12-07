# Tapar / destapar wallets y ocultar redes
import asyncio, os, re, shutil
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); APP = 'file://' + os.path.join(HERE, '..', 'HTF-Wallet', 'app') + '/'
CHROME = os.environ.get('CHROME') or shutil.which('google-chrome') or shutil.which('chromium'); SH = os.environ.get('SHOTS')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); c = await b.new_context(bypass_csp=True, viewport={'width': 1280, 'height': 900}); pg = await c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.route(re.compile(r'^https?://'), lambda rt: rt.fulfill(status=503, body='x'))
        await pg.goto(APP + 'htf-cartera.html'); await pg.wait_for_timeout(800)
        await pg.click('#umode button[data-v=watch]')
        await pg.fill('#aTxt', 'BSC 0x2c7536E3605D9C16a7a3D7b1898e529396a65c23\nTRON TE2H9hWjzYdwzDFRJfx9BFhr4MmjH1CHaz\nBitcoin bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu')
        await pg.click('#aGo'); await pg.wait_for_selector('#app:not(.hidden)'); await pg.wait_for_timeout(500)
        vis = lambda: pg.eval_on_selector_all('.ncard', 'e => e.map(c => c.dataset.card)')
        print('redes:', len(await vis()))
        await pg.click('#privT'); await pg.wait_for_timeout(200)
        cov = await pg.eval_on_selector_all('.ncard', "e => e.map(c => getComputedStyle(c.querySelector('.cov')).display + '/' + getComputedStyle(c.querySelector('.ad')).visibility)")
        print('tapadas (velo/dirección):', set(cov))
        if SH: await pg.screenshot(path=os.path.join(SH, '13-tapadas.png'))
        await pg.click('[data-card=tron] .covb'); await pg.wait_for_timeout(200)
        print('TRON destapada:', await pg.eval_on_selector('[data-card=tron] .ad', "e => getComputedStyle(e).visibility"), '| BSC sigue tapada:', await pg.eval_on_selector('[data-card=bsc] .ad', "e => getComputedStyle(e).visibility"))
        await pg.evaluate("document.querySelector('[data-card=tron]')._peek && 0"); 
        await pg.click('#privT'); print('modo privado apagado → todo visible:', set(await pg.eval_on_selector_all('.ad', "e => e.map(x => getComputedStyle(x).visibility)")))
        await pg.click('[data-card=eth] .nx'); await pg.click('[data-card=arb] .nx'); await pg.wait_for_timeout(200)
        print('ocultas ETH y ARB → redes en lista:', len(await vis()), '| botón:', await pg.text_content('#hidBtn'), '| guardado:', await pg.evaluate("localStorage.getItem('htf.cartera.ocultas')"))
        await pg.click('#logout'); await pg.click('#umode button[data-v=watch]'); await pg.fill('#aTxt', 'BSC 0x2c7536E3605D9C16a7a3D7b1898e529396a65c23'); await pg.click('#aGo'); await pg.wait_for_timeout(400)
        print('al volver a abrir siguen ocultas:', 'eth' not in await vis() and 'arb' not in await vis())
        await pg.click('#hidBtn'); await pg.wait_for_selector('.hl .kv'); print('lista de ocultas:', await pg.eval_on_selector_all('.hl .kv span', 'e => e.map(x => x.textContent.trim())'))
        await pg.wait_for_timeout(500)
        if SH: await pg.screenshot(path=os.path.join(SH, '14-redes-ocultas.png'))
        await pg.click('.ha'); await pg.wait_for_timeout(200); print('mostrar todas → ETH y ARB vuelven:', 'eth' in await vis() and 'arb' in await vis(), '| botón oculto:', not await pg.is_visible('#hidBtn'))
        await pg.evaluate("localStorage.setItem('htf.cartera.ocultas', JSON.stringify(['__proto__', '<img src=x onerror=alert(1)>', 'constructor', 'bsc']))"); await pg.click('#refresh'); await pg.evaluate("buildCards()")
        print('lista manipulada (basura + XSS) → solo se acepta bsc:', await pg.evaluate("[...hidGet()]"))
        print('errores JS:', errs); await b.close()
asyncio.run(main())
