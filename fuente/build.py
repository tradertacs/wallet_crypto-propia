# Arma las dos apps (un HTML autocontenido cada una), recalcula el hash de la CSP y las huellas.
# Uso: python3 build.py   (desde esta carpeta)
import re, hashlib, base64, os
H = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(H, '..', 'HTF-Wallet')
fonts = open(os.path.join(H, 'fonts.css'), encoding='utf-8').read(); theme = open(os.path.join(H, 'theme.css'), encoding='utf-8').read()
rd = lambda f: open(os.path.join(H, f), encoding='utf-8').read()
for name, fn in [('cartera', 'htf-cartera.html'), ('multired', 'htf-wallet-multired.html')]:
    head, body, js, tail = rd(name + '.head.html'), rd(name + '.body.html'), rd(name + '.js'), rd(name + '.tail.html')
    h = base64.b64encode(hashlib.sha256(js.encode('utf-8')).digest()).decode()
    head, n = re.subn(r"script-src 'sha256-[A-Za-z0-9+/=]+'", f"script-src 'sha256-{h}'", head); assert n == 1
    html = head + '<style>\n' + (fonts if name == 'multired' else '') + '\n' + theme + '\n</style>' + body + '<script>' + js + '</script>' + tail
    open(os.path.join(OUT, 'app', fn), 'w', encoding='utf-8', newline='\n').write(html); print(fn, 'sha256-' + h)
lines = []
for f in ['app/htf-wallet-multired.html', 'app/htf-cartera.html', 'ajustes/Preferences']:
    lines.append(hashlib.sha256(open(os.path.join(OUT, f), 'rb').read()).hexdigest() + '  ' + f)
open(os.path.join(OUT, 'huellas.txt'), 'w', newline='\n').write('\n'.join(lines) + '\n'); print('huellas.txt actualizado')
