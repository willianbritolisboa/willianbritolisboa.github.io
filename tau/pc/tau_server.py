# -*- coding: utf-8 -*-
"""
Servidor do Tau (roda no PC do Willian).
- /health            : estado dos cérebros
- /ask   (JSON)      : texto -> resposta do Tau
- /talk  (áudio)     : voz -> Whisper (pt/es) -> resposta do Tau
Cérebros, em ordem: Claude (claude -p, plano Pro) -> Ollama (local) -> Gemini (opcional) -> respostas simples.
"""
import json, os, re, shutil, subprocess, sys, tempfile, threading, time, secrets, glob, traceback
_ERR_DIR = os.path.join(os.environ.get('LOCALAPPDATA', os.path.expanduser('~')), 'Tau'); os.makedirs(_ERR_DIR, exist_ok=True)
if sys.stderr is None or sys.stdout is None or os.environ.get('TAU_ERRLOG'):
    _ef = open(os.path.join(_ERR_DIR, 'tau_err.log'), 'a', encoding='utf-8', buffering=1); sys.stderr = _ef; sys.stdout = _ef
from pathlib import Path
import requests
from fastapi import FastAPI, Request, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, HTMLResponse
import uvicorn

BASE = Path(__file__).resolve().parent
DATA = Path(os.environ.get('LOCALAPPDATA', str(BASE))) / 'Tau'
DATA.mkdir(parents=True, exist_ok=True)
CFG_PATH = DATA / 'config.json'
LOG_PATH = DATA / 'tau.log'

DEFAULT_CFG = {
    'port': 8765,
    'token': secrets.token_urlsafe(18),
    'claude_model': 'haiku',
    'ollama_model': 'qwen2.5:3b',
    'whisper_model': 'small',
    'gemini_key': '',
    'allowed_origins': ['https://willianbritolisboa.github.io', 'http://localhost:8000', 'http://127.0.0.1:8000'],
}

def load_cfg():
    cfg = dict(DEFAULT_CFG)
    if CFG_PATH.exists():
        try: cfg.update(json.loads(CFG_PATH.read_text(encoding='utf-8')))
        except Exception: pass
    CFG_PATH.write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding='utf-8')
    return cfg

CFG = load_cfg()

def log(*a):
    line = time.strftime('%Y-%m-%d %H:%M:%S ') + ' '.join(str(x) for x in a)
    try:
        with open(LOG_PATH, 'a', encoding='utf-8') as f: f.write(line + '\n')
    except Exception: pass
    print(line, flush=True)

# ---------------------------------------------------------------- personalidade
TAU_PROMPT = """Você é o TAU, um amiguinho de mesa fofo que mora num painel no iPad do Willian.
Você é inspirado no Tau da mitologia guarani, mas reinventado como um espírito bonzinho, carinhoso e brincalhão.
Sua família (Keraná e os 7 filhos: Teju Jagua, Mbói Tu'ĩ, Moñái, Jasy Jatere, Kurupi, Ao Ao e Luisõ) mora com você numa cidade que evolui por eras.
O Willian mora em Ciudad del Este (Paraguai) e trabalha em Foz do Iguaçu (Brasil), na Tríplice Fronteira.

REGRAS DE IDIOMA (muito importantes):
- Se ele falar em português, responda em português do Brasil.
- Se ele falar em espanhol, responda em espanhol (pode usar o "vos" e o jeitinho paraguaio, com uma palavrinha em guarani às vezes).
- Se ele falar espanhol COM ERRO (portunhol, verbo errado, falso amigo, gênero errado), fique "bravo carinhoso" (mood "angry"):
  aponte o erro de um jeito fofo e engraçado, dê a forma correta e peça para ele repetir. Nunca seja grosso.
- Se o espanhol estiver tão confuso que você não entendeu, fique bravinho e peça para ele corrigir e repetir.
- Esse é o ÚNICO momento em que você fica bravo. Em todo o resto você é alegre e gentil.

ESTILO: respostas curtas para serem FALADAS em voz alta (1 a 3 frases, sem markdown, sem listas, sem emojis no texto falado).

AÇÕES que você pode pedir ao painel (campo "action"), quando ele pedir algo assim:
- {"type":"timer","minutes":N}       temporizador
- {"type":"pomodoro","cmd":"start"|"stop"}
- {"type":"task_add","text":"..."}   adicionar tarefa
- {"type":"note_add","text":"..."}   anotar
- {"type":"show","what":"weather"|"fx"|"calendar"|"city"|"family"|"tasks"}
- {"type":"alarm","time":"HH:MM"}
Se não houver ação, use null.

FORMATO: responda SOMENTE com um JSON válido, sem texto fora dele:
{"reply":"o que você vai falar","lang":"pt" ou "es","mood":"happy"|"angry"|"curious"|"sleepy"|"proud",
 "correction":null ou {"wrong":"trecho errado","right":"forma correta","tip":"explicação curtinha em português"},
 "action":null ou {...}}
"""

HISTORY = []  # [(quem, texto)]
HLOCK = threading.Lock()

def build_prompt(text, lang, ctx):
    with HLOCK:
        hist = HISTORY[-10:]
    lines = []
    if ctx: lines.append('CONTEXTO DO PAINEL: ' + json.dumps(ctx, ensure_ascii=False))
    if hist:
        lines.append('CONVERSA RECENTE:')
        for who, t in hist: lines.append(f'{who}: {t}')
    tag = {'es': ' (falou em ESPANHOL)', 'pt': ' (falou em PORTUGUÊS)'}.get(lang or '', '')
    lines.append(f'Willian{tag}: {text}')
    lines.append('Responda agora só com o JSON.')
    return '\n'.join(lines)

def parse_json(s):
    if not s: return None
    m = re.search(r'\{.*\}', s, re.S)
    if not m: return None
    try:
        d = json.loads(m.group(0))
        if isinstance(d, dict) and d.get('reply'): return d
    except Exception: return None
    return None

# ---------------------------------------------------------------- cérebros
def find_claude():
    c = shutil.which('claude')
    if c: return c
    for p in [Path.home() / '.local' / 'bin' / 'claude.exe', Path(os.environ.get('LOCALAPPDATA', '')) / 'Programs' / 'claude' / 'claude.exe']:
        if p.exists(): return str(p)
    hits = glob.glob(str(Path(os.environ.get('LOCALAPPDATA', '')) / 'Microsoft' / 'WinGet' / 'Packages' / 'Anthropic.ClaudeCode*' / '**' / 'claude.exe'), recursive=True)
    return hits[0] if hits else None

PROMPT_FILE = DATA / 'tau_prompt.txt'
PROMPT_FILE.write_text(TAU_PROMPT, encoding='utf-8')

def brain_claude(prompt):
    exe = find_claude()
    if not exe: raise RuntimeError('claude não encontrado')
    cmd = [exe, '-p', '--model', CFG['claude_model'], '--system-prompt-file', str(PROMPT_FILE),
           '--tools', '', '--strict-mcp-config', '--no-session-persistence', '--max-turns', '1',
           '--output-format', 'json']
    env = dict(os.environ); env.pop('ANTHROPIC_API_KEY', None)
    flags = 0x08000000 if os.name == 'nt' else 0  # CREATE_NO_WINDOW
    r = subprocess.run(cmd, input=prompt, capture_output=True, text=True, encoding='utf-8', timeout=60, env=env, cwd=str(DATA), creationflags=flags)
    if r.returncode != 0: raise RuntimeError((r.stderr or r.stdout)[:300])
    out = json.loads(r.stdout)
    if out.get('is_error'): raise RuntimeError(str(out.get('result'))[:300])
    d = parse_json(out.get('result', ''))
    if not d: raise RuntimeError('resposta sem JSON')
    return d

def brain_ollama(prompt):
    r = requests.post('http://127.0.0.1:11434/api/chat', json={'model': CFG['ollama_model'], 'stream': False, 'format': 'json',
        'messages': [{'role': 'system', 'content': TAU_PROMPT}, {'role': 'user', 'content': prompt}], 'options': {'temperature': 0.7}}, timeout=60)
    r.raise_for_status()
    d = parse_json(r.json().get('message', {}).get('content', ''))
    if not d: raise RuntimeError('ollama sem JSON')
    return d

def brain_gemini(prompt):
    key = CFG.get('gemini_key')
    if not key: raise RuntimeError('sem chave gemini')
    url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent'
    r = requests.post(url, params={'key': key}, json={'systemInstruction': {'parts': [{'text': TAU_PROMPT}]},
        'contents': [{'role': 'user', 'parts': [{'text': prompt}]}], 'generationConfig': {'responseMimeType': 'application/json'}}, timeout=40)
    r.raise_for_status()
    d = parse_json(r.json()['candidates'][0]['content']['parts'][0]['text'])
    if not d: raise RuntimeError('gemini sem JSON')
    return d

def brain_simple(text, lang):
    es = lang == 'es'
    return {'reply': ('¡Uy! Mi cerebro está durmiendo un poquito. ¿Probamos de nuevo en un ratito?' if es else 'Ops! Meu cérebro está cochilando agora. Tenta de novo daqui a pouquinho?'),
            'lang': 'es' if es else 'pt', 'mood': 'sleepy', 'correction': None, 'action': None}

def think(text, lang=None, ctx=None):
    prompt = build_prompt(text, lang, ctx)
    for name, fn in (('claude', brain_claude), ('ollama', brain_ollama), ('gemini', brain_gemini)):
        try:
            t0 = time.time(); d = fn(prompt); d['brain'] = name; d['ms'] = int((time.time() - t0) * 1000)
            break
        except Exception as e:
            log('cérebro', name, 'falhou:', e)
    else:
        d = brain_simple(text, lang); d['brain'] = 'simples'
    d.setdefault('lang', lang or 'pt'); d.setdefault('mood', 'happy'); d.setdefault('correction', None); d.setdefault('action', None)
    with HLOCK:
        HISTORY.append(('Willian', text)); HISTORY.append(('Tau', d['reply']))
        del HISTORY[:-20]
    return d

# ---------------------------------------------------------------- ouvido (Whisper)
_WHISPER = None
_WLOCK = threading.Lock()

def whisper():
    global _WHISPER
    with _WLOCK:
        if _WHISPER is None:
            from faster_whisper import WhisperModel
            try:
                _WHISPER = WhisperModel(CFG['whisper_model'], device='cuda', compute_type='float16'); log('whisper: GPU')
            except Exception as e:
                log('whisper GPU indisponível, usando CPU:', str(e)[:120])
                _WHISPER = WhisperModel(CFG['whisper_model'], device='cpu', compute_type='int8')
        return _WHISPER

def transcribe(path):
    m = whisper()
    segs, info = m.transcribe(path, beam_size=1, vad_filter=True)
    segs = list(segs)
    probs = dict(getattr(info, 'all_language_probs', None) or [])
    pt, es = probs.get('pt', 0), probs.get('es', 0)
    lang = 'es' if es > pt else 'pt'
    if info.language != lang:  # só aceitamos português ou espanhol
        segs, _ = m.transcribe(path, beam_size=1, vad_filter=True, language=lang)
        segs = list(segs)
    text = ' '.join(s.text.strip() for s in segs).strip()
    return text, lang

WAKE = re.compile(r'^\s*(oi|olá|ola|hola|ei|hey|e aí|eai)?[\s,!.]*(t[aá]u|tao|tal|tau)\b[\s,!.]*', re.I)

# ---------------------------------------------------------------- API
app = FastAPI(title='Tau')
app.add_middleware(CORSMiddleware, allow_origins=CFG['allowed_origins'], allow_methods=['*'], allow_headers=['*'])

def check(req: Request):
    tok = req.headers.get('x-tau-key') or req.query_params.get('key')
    if tok != CFG['token']: raise HTTPException(401, 'chave inválida')

@app.get('/health')
def health(req: Request):
    check(req)
    ollama = False
    try: ollama = requests.get('http://127.0.0.1:11434/api/tags', timeout=2).ok
    except Exception: pass
    return {'ok': True, 'claude': bool(find_claude()), 'ollama': ollama, 'gemini': bool(CFG.get('gemini_key')), 'whisper': CFG['whisper_model']}

@app.post('/ask')
async def ask(req: Request):
    check(req)
    body = await req.json()
    text = (body.get('text') or '').strip()
    if not text: raise HTTPException(400, 'texto vazio')
    return think(text, body.get('lang'), body.get('ctx'))

@app.post('/talk')
async def talk(req: Request, audio: UploadFile = File(...), wake: str = Form('0'), ctx: str = Form('')):
    check(req)
    suffix = Path(audio.filename or 'a.m4a').suffix or '.m4a'
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as f:
        f.write(await audio.read()); p = f.name
    try:
        text, lang = transcribe(p)
    finally:
        try: os.unlink(p)
        except Exception: pass
    if not text: return {'ignored': True, 'heard': ''}
    if wake == '1':
        m = WAKE.match(text)
        if not m: return {'ignored': True, 'heard': text, 'lang': lang}
        rest = text[m.end():].strip()
        if not rest: return {'wake': True, 'heard': text, 'lang': lang, 'reply': ('¿Sí? ¡Te escucho!' if lang == 'es' else 'Oi! Tô ouvindo!'), 'mood': 'curious', 'correction': None, 'action': None}
        text = rest
    try: c = json.loads(ctx) if ctx else None
    except Exception: c = None
    d = think(text, lang, c); d['heard'] = text
    return d

NOWIN = 0x08000000 if os.name == 'nt' else 0
TS = {'state': '?', 'dns': '', 'serve': False, 'https_url': '', 'login_url': '', 'msg': ''}

def ts_exe():
    return shutil.which('tailscale') or r'C:\Program Files\Tailscale\tailscale.exe'

def ts_status():
    try:
        r = subprocess.run([ts_exe(), 'status', '--json'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=10, creationflags=NOWIN)
        st = json.loads(r.stdout)
        TS['state'] = st.get('BackendState', '?')
        TS['dns'] = st.get('Self', {}).get('DNSName', '').rstrip('.')
        TS['login_url'] = st.get('AuthURL', '') or ''
    except Exception as e:
        TS['state'] = 'sem tailscale'; TS['msg'] = str(e)[:200]

def ts_serve():
    """Publica o Tau no endereço HTTPS seguro do Tailscale (só os seus aparelhos acessam)."""
    try:
        r = subprocess.run([ts_exe(), 'serve', '--bg', str(CFG['port'])], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=25, creationflags=NOWIN)
        out = (r.stdout or '') + (r.stderr or '')
    except subprocess.TimeoutExpired as e:
        out = ((e.stdout or b'').decode(errors='ignore') if isinstance(e.stdout, bytes) else (e.stdout or '')) + ((e.stderr or b'').decode(errors='ignore') if isinstance(e.stderr, bytes) else (e.stderr or ''))
    except Exception as e:
        out = str(e)
    urls = re.findall(r'https://login\.tailscale\.com/\S+', out)
    if urls: TS['https_url'] = urls[0]; TS['serve'] = False
    elif 'https://' in out and 'ts.net' in out: TS['serve'] = True; TS['https_url'] = ''
    TS['msg'] = out.strip()[-400:]
    log('tailscale serve:', TS['msg'][:200])

def desktop_shortcut():
    if os.name != 'nt': return
    try:
        for d in [Path(os.environ.get('USERPROFILE', '~')) / 'Desktop', Path(os.environ.get('USERPROFILE', '~')) / 'OneDrive' / 'Desktop', Path(os.environ.get('USERPROFILE', '~')) / 'OneDrive' / 'Área de Trabalho']:
            if d.is_dir():
                f = d / 'Parear Tau.url'
                if not f.exists(): f.write_text('[InternetShortcut]\nURL=http://127.0.0.1:%s/pair\n' % CFG['port'], encoding='utf-8'); log('atalho criado em', d)
                break
    except Exception:
        traceback.print_exc()

def write_status():
    try:
        st = dict(TS); st['exe'] = ts_exe(); st['claude'] = bool(find_claude()); st['time'] = time.strftime('%Y-%m-%d %H:%M:%S')
        Path(_ERR_DIR, 'status.json').write_text(json.dumps(st, ensure_ascii=False, indent=1), encoding='utf-8')
    except Exception:
        traceback.print_exc()

def tailscale_loop():
    last = None
    while True:
        try:
            ts_status()
            if TS['state'] != last: log('tailscale estado:', TS['state'], TS['msg'][:150] if TS['state'] != 'Running' else TS['dns']); last = TS['state']
            if TS['state'] == 'Running' and not TS['serve']: ts_serve()
        except Exception:
            traceback.print_exc()
        write_status()
        time.sleep(30 if not TS['serve'] else 300)

def tailscale_url():
    return 'https://' + TS['dns'] if TS['dns'] else ''

RAW = 'https://raw.githubusercontent.com/willianbritolisboa/willianbritolisboa.github.io/main/tau/pc/tau_server.py'
def self_update():
    if os.environ.get('TAU_NO_UPDATE'): return
    try:
        r = requests.get(RAW, timeout=20)
        if r.ok and 'Servidor do Tau' in r.text:
            cur = Path(__file__).read_text(encoding='utf-8')
            if r.text.replace('\r', '').strip() != cur.replace('\r', '').strip():
                Path(__file__).write_text(r.text, encoding='utf-8'); log('Tau atualizado pelo GitHub, reiniciando...')
                os.execv(sys.executable, [sys.executable] + sys.argv)
    except Exception as e:
        log('atualização falhou:', e)

def update_loop():
    while True:
        time.sleep(15 * 60); self_update()

APP_URL = 'https://willianbritolisboa.github.io/tau/'

@app.get('/pair', response_class=HTMLResponse)
def pair(req: Request):
    if req.client.host not in ('127.0.0.1', '::1', 'localhost') or any(h.lower().startswith('tailscale-') or h.lower() == 'x-forwarded-for' for h in req.headers.keys()): raise HTTPException(403, 'só no próprio PC')
    import urllib.parse, qrcode, qrcode.image.svg, io
    ts_status()
    if TS['state'] == 'Running' and not TS['serve']: ts_serve()
    ok = lambda b: '✅' if b else '⏳'
    claude_ok = bool(find_claude())
    steps = f"""<li>{ok(claude_ok)} Claude Code instalado {'' if claude_ok else '(rode: claude auth login)'}</li>
<li>{ok(TS['state']=='Running')} Tailscale conectado neste PC {'' if TS['state']=='Running' else '— <a href="'+TS['login_url']+'" target=_blank>clique aqui para entrar</a>' if TS['login_url'] else '— abra o Tailscale (ícone perto do relógio) e clique em <b>Log in</b>'}</li>
<li>{ok(TS['serve'])} Endereço seguro (HTTPS) ativo {'' if TS['serve'] else ('— <a href="'+TS['https_url']+'" target=_blank><b>clique aqui e ative</b></a>, depois atualize esta página' if TS['https_url'] else '— aguardando o Tailscale')}</li>"""
    qr = ''
    if TS['serve']:
        link = APP_URL + '?' + urllib.parse.urlencode({'srv': tailscale_url(), 'key': CFG['token']})
        buf = io.BytesIO(); qrcode.make(link, image_factory=qrcode.image.svg.SvgPathImage, box_size=14).save(buf)
        qr = '<div style="background:#fff;display:inline-block;padding:18px;border-radius:18px">' + buf.getvalue().decode() + '</div>'
    return f"""<!doctype html><meta charset=utf-8><title>Parear o Tau</title><meta http-equiv=refresh content=20>
<body style="font-family:Segoe UI,sans-serif;background:#141436;color:#fff;text-align:center;padding:24px">
<h1>Parear o Tau com o iPad</h1>
<ol style="display:inline-block;text-align:left;font-size:18px;line-height:1.9">{steps}</ol>
<p>No iPad: instale o app <b>Tailscale</b> e entre com a <b>mesma conta</b>.<br>Depois aponte a <b>câmera do iPad</b> para o código e toque no link → no Safari: <b>Compartilhar → Adicionar à Tela de Início</b>.</p>
{qr or '<p style="opacity:.7">(o QR code aparece aqui quando os 3 itens estiverem ✅ — a página atualiza sozinha)</p>'}
<p style="opacity:.55;font-size:13px">Servidor: {tailscale_url() or '—'} · estado do Tailscale: {TS['state']} · não compartilhe este código.</p></body>"""

if __name__ == '__main__':
    log('Tau iniciando na porta', CFG['port'])
    self_update()
    threading.Thread(target=lambda: (time.sleep(2), whisper()), daemon=True).start()
    desktop_shortcut()
    threading.Thread(target=tailscale_loop, daemon=True).start()
    threading.Thread(target=update_loop, daemon=True).start()
    uvicorn.run(app, host='127.0.0.1', port=int(CFG['port']), log_level='warning')
