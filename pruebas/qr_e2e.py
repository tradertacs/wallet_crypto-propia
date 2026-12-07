# Firma por QR SIN CABLES, con cámara simulada (Chrome lee un video .y4m hecho con los cuadros que mostró la otra pantalla)
#  A) PC con internet: bóveda → solicitud → «Mostrar como QR» (se capturan los cuadros reales del canvas)
#  B) PC sin internet: «Escanear QR de la solicitud» (cámara) → firmar → «Mostrar la firmada como QR»
#  C) PC con internet (misma sesión): «Escanear QR de la firmada» → transmitir → se verifica la transacción con ethers
#  D) Cámara bloqueada por la configuración → la app lo informa y no rompe
import asyncio, os, re, shutil, json, base64, io, tempfile
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', 'HTF-Wallet'); APP = 'file://' + os.path.join(ROOT, 'app') + '/'
CHROME = os.environ.get('CHROME') or shutil.which('google-chrome') or shutil.which('chromium')
TMP = tempfile.mkdtemp(prefix='htfqr-'); CAP = {'raw': []}
REALCSP = os.environ.get('REALCSP') == '1'  # 1 = con la política de seguridad REAL activa (sin atajos de prueba)
def y4m(path, pngs, reps=5, loops=4):
    W, H = 640, 480; out = open(path, 'wb'); out.write(b'YUV4MPEG2 W640 H480 F15:1 Ip A1:1 C420jpeg\n')
    frames = []
    for p in pngs:
        im = Image.open(io.BytesIO(p)).convert('RGB'); im = im.resize((440, 440), Image.NEAREST); bg = Image.new('RGB', (W, H), (235, 235, 235)); bg.paste(im, ((W - 440) // 2, 20))
        a = np.asarray(bg, dtype=np.float32); R, G, B = a[..., 0], a[..., 1], a[..., 2]
        Y = 0.299 * R + 0.587 * G + 0.114 * B; U = -0.168736 * R - 0.331264 * G + 0.5 * B + 128; V = 0.5 * R - 0.418688 * G - 0.081312 * B + 128
        sub = lambda c: c.reshape(H // 2, 2, W // 2, 2).mean(axis=(1, 3))
        frames.append(b''.join(np.clip(c, 0, 255).astype(np.uint8).tobytes() for c in (Y, sub(U), sub(V))))
    for _ in range(loops):
        for f in frames:
            for _ in range(reps): out.write(b'FRAME\n' + f)
    out.close()
def blank(path): y4m(path, [Image_to_png(Image.new('RGB', (440, 440), (255, 255, 255)))], 2, 1)
def Image_to_png(im): b = io.BytesIO(); im.save(b, 'PNG'); return b.getvalue()
async def grab_frames(pg, sel_canvas, sel_info):
    seen = {}; box = sel_canvas.rsplit(' ', 1)[0]
    for _ in range(400):
        info = await pg.text_content(sel_info) or ''
        m = re.search(r'Cuadro (\d+) de (\d+)', info); n = int(m.group(2)) if m else 1
        if REALCSP:
            if n > 1: await pg.click(box + ' .qp')                      # pausa
            info = await pg.text_content(sel_info) or ''; m = re.search(r'Cuadro (\d+) de (\d+)', info); i = int(m.group(1)) if m else 1
            if i not in seen: seen[i] = await pg.locator(sel_canvas).screenshot()
            if n > 1: await pg.click(box + ' .qp')                      # sigue
        else:
            i = int(m.group(1)) if m else 1
            if i not in seen: seen[i] = base64.b64decode((await pg.eval_on_selector(sel_canvas, 'c => c.toDataURL("image/png")')).split(',')[1])
        if len(seen) == n: return [seen[k] for k in sorted(seen)], n
        await pg.wait_for_timeout(150)
    raise Exception('no se capturaron todos los cuadros')
def evm(r):
    m, p = r.get('method'), r.get('params')
    if m == 'eth_sendRawTransaction': CAP['raw'].append(p[0]); return {'jsonrpc': '2.0', 'id': r.get('id'), 'result': '0x' + 'ab' * 32}
    return {'jsonrpc': '2.0', 'id': r.get('id'), 'result': {'eth_chainId': '0x38', 'eth_getBalance': hex(3 * 10**18), 'eth_getTransactionCount': '0x9', 'eth_gasPrice': hex(10**9), 'eth_estimateGas': '0xb9a4'}.get(m, '0x' + '0' * 63 + ('0' if m != 'eth_call' else '0'))}
async def online(rt):
    u, body = rt.request.url, rt.request.post_data
    if 'bsc' in u: j = json.loads(body); return await rt.fulfill(status=200, content_type='application/json', body=json.dumps([evm(x) for x in j] if isinstance(j, list) else evm(j)))
    return await rt.fulfill(status=503, body='x')
def profile(cam):
    d = tempfile.mkdtemp(prefix='htfprof-'); os.makedirs(os.path.join(d, 'Default'))
    j = json.load(open(os.path.join(ROOT, 'ajustes', 'Preferences'))); j['profile']['default_content_setting_values']['media_stream_camera'] = cam
    json.dump(j, open(os.path.join(d, 'Default', 'Preferences'), 'w')); return d
async def browser(p, video, cam=3, route=None, fakeui=True):
    ctx = await p.chromium.launch_persistent_context(profile(cam), executable_path=CHROME, headless=True, bypass_csp=not REALCSP, accept_downloads=True, viewport={'width': 1280, 'height': 900},
        args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + video] + (['--use-fake-ui-for-media-stream'] if fakeui else []))
    pg = ctx.pages[0] if ctx.pages else await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.route(re.compile(r'^https?://'), route or (lambda rt: rt.abort())); return ctx, pg, errs
async def main():
    async with async_playwright() as p:
        # --- wallet de prueba (generador sin red) ---
        gb = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); gc = await gb.new_context(bypass_csp=True, accept_downloads=True); g = await gc.new_page()
        g.on('dialog', lambda d: asyncio.ensure_future(d.accept())); await g.route(re.compile(r'^https?://'), lambda rt: rt.abort())
        await g.goto(APP + 'htf-wallet-multired.html#app-offline'); await g.wait_for_function("!document.getElementById('gen').disabled", timeout=30000)
        await g.click('#gen'); await g.wait_for_selector('#custom:not(.hidden)'); await g.click('#encWrap summary')
        print('paper wallet apagado por defecto:', not await g.is_checked('#showKey'), '| botón PNG paper wallet visible:', await g.is_visible('#dlBackup'))
        await g.fill('#pwA', 'App-Pass-2026q'); await g.fill('#pwA2', 'App-Pass-2026q'); await g.click('#genPw'); sendpw = await g.input_value('#pw'); await g.click('#encBtn')
        await g.wait_for_function("document.getElementById('encStatus').className.includes('ok')", timeout=60000)
        async with g.expect_download() as d: await g.click('#dlks')
        vault = os.path.join(TMP, 'boveda.json'); await (await d.value).save_as(vault)
        async with g.expect_download() as d: await g.click('#llDl')
        llave = os.path.join(TMP, 'llave.txt'); await (await d.value).save_as(llave); await gb.close()
        # --- A) PC con internet: solicitud por QR ---
        onvid = os.path.join(TMP, 'online.y4m'); blank(onvid)
        on_ctx, on, on_err = await browser(p, onvid, 3, online)
        await on.goto(APP + 'htf-cartera.html'); await on.locator('#vGo:not([disabled])').wait_for(state='attached', timeout=30000)
        await on.set_input_files('#vFile', vault); await on.fill('#vPw', 'App-Pass-2026q'); await on.click('#vGo'); await on.wait_for_selector('#app:not(.hidden)', timeout=30000); await on.wait_for_timeout(1200)
        dest = '0x2c7536E3605D9C16a7a3D7b1898e529396a65c23'
        await on.click('[data-card=bsc] [data-a=send]'); await on.fill('#sTo', dest); await on.fill('#sAmt', '0.4'); await on.select_option('#sHow', 'off'); await on.click('#sGo')
        await on.wait_for_selector('.okc'); await on.check('.okc'); await on.fill('.l4i', dest[-4:])
        async with on.expect_download() as d: await on.click('#sGo')
        await d.value; await on.click('.sqb'); await on.wait_for_selector('.sqh canvas')
        code_req = (await on.text_content('.sqh .qrc b')).strip()
        frames, n = await grab_frames(on, '.sqh canvas', '.sqh .qri'); print('A) solicitud mostrada como QR:', n, 'cuadros · código', code_req)
        await on.screenshot(path=os.path.join(TMP, 'A-qr-solicitud.png'))
        reqvid = os.path.join(TMP, 'req.y4m'); y4m(reqvid, frames)
        # --- B) PC sin internet: escanear, firmar y devolver por QR ---
        off_ctx, off, off_err = await browser(p, reqvid, 3)
        await off.goto(APP + 'htf-cartera.html#app-offline'); await off.locator('#bTest', has_text='OK').wait_for(timeout=30000)
        await off.click('#tSign'); await off.click('.rqs')
        try: await off.wait_for_selector('.okc', timeout=40000)
        except Exception:
            print('DEBUG estado:', await off.text_content('.rqh .qo'), '| jsQR:', await off.evaluate("typeof jsQR"), '| video:', await off.evaluate("(v => v && [v.videoWidth, v.videoHeight, v.readyState])(document.querySelector('.rqh video'))"))
            await off.screenshot(path=os.path.join(TMP, 'debug.png')); print('TMP=' + TMP); raise
        st = await off.text_content('.rqh .qo'); print('B) escaneo:', st[:110]); print('   mismo código que la otra pantalla:', code_req in st)
        print('   lo que se va a firmar →', ' | '.join(t.strip() for t in await off.eval_on_selector_all('.rp .kv', 'e => e.map(x => x.textContent)'))[:140])
        await off.check('.okc'); await off.fill('.l4i', dest[-4:]); await off.set_input_files('.xf', vault); await off.fill('.xpw', sendpw); await off.set_input_files('.xkf', llave)
        async with off.expect_download() as d: await off.click('.rk')
        await d.value; await off.click('.rqb'); await off.wait_for_selector('.rqo canvas')
        code_sig = (await off.text_content('.rqo .qrc b')).strip(); sframes, sn = await grab_frames(off, '.rqo canvas', '.rqo .qri')
        print('   firmada mostrada como QR:', sn, 'cuadros · código', code_sig); await off.screenshot(path=os.path.join(TMP, 'B-qr-firmada.png'))
        # cámara cerrada al cerrar la ventana
        await off.click('#mClose'); live = (await off.evaluate("QRT.cam === null")) if not REALCSP else 'n/a (CSP real)'; print('   cámara liberada al cerrar:', live)
        # --- C) PC con internet: escanear la firmada y transmitir ---
        y4m(onvid, sframes)   # la "cámara" de la PC con internet ahora ve la pantalla del firmador
        await on.click('#mClose'); await on.click('#tBc2'); await on.click('.bqs'); await on.wait_for_selector('.bp .okc', timeout=60000)
        print('C) escaneo:', (await on.text_content('.bqh .qo'))[:100]); print('C) estado:', (await on.text_content('.bo'))[:140])
        await on.check('.bp .okc'); await on.click('.bk'); await on.locator('.bo', has_text=re.compile('Transmitida|Error|no ')).wait_for(timeout=30000)
        print('C) resultado:', await on.text_content('.bo'))
        json.dump({'raw': CAP['raw'], 'dest': dest}, open(os.path.join(TMP, 'cap.json'), 'w'))
        # --- D) cámara bloqueada por configuración ---
        bl_ctx, bl, _ = await browser(p, reqvid, 2, None, False)
        await bl.goto(APP + 'htf-cartera.html#app-offline'); await bl.wait_for_timeout(1500); await bl.click('#tSign'); await bl.click('.rqs'); await bl.wait_for_timeout(2500)
        print('D) cámara bloqueada →', await bl.text_content('.rqh .qo'))
        print('errores JS:', on_err + off_err)
        for c in (on_ctx, off_ctx, bl_ctx): await c.close()
        print('TMP=' + TMP)
asyncio.run(main())
