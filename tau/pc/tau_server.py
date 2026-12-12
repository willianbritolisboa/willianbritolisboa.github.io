# -*- coding: utf-8 -*-
"""
Servidor do Tau (roda no PC do Willian).
- /health            : estado dos cérebros
- /ask   (JSON)      : texto -> resposta do Tau
- /talk  (áudio)     : voz -> Whisper (pt/es) -> resposta do Tau
Cérebros, em ordem: Claude (claude -p, plano Pro) -> Ollama (local) -> Gemini (opcional) -> respostas simples.
"""
TAU_VERSION = 12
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

CLAUDE_ERR = {'msg': '', 't': 0}
_LOGIN = {'t': 0}

def claude_login(force=False):
    """Abre uma janela com 'claude auth login': o navegador abre e o Willian só clica em Autorizar."""
    if os.name != 'nt': return False
    if not force and time.time() - _LOGIN['t'] < 1800: return False
    exe = find_claude()
    if not exe: return False
    _LOGIN['t'] = time.time(); log('claude: abrindo a janela de login (plano Pro)')
    env = dict(os.environ); env.pop('ANTHROPIC_API_KEY', None)
    cmd = 'title Login do Claude para o Tau && echo. && echo  O navegador vai abrir: entre na sua conta Claude e clique em Autorizar. && echo. && "%s" auth login --claudeai && echo. && echo  Pronto! Pode fechar esta janela. && timeout /t 15' % exe
    subprocess.Popen(['cmd', '/c', cmd], env=env, cwd=str(DATA), creationflags=0x00000010)  # CREATE_NEW_CONSOLE
    return True

def brain_claude(prompt):
    exe = find_claude()
    if not exe: raise RuntimeError('claude não encontrado')
    cmd = [exe, '-p', '--model', CFG['claude_model'], '--system-prompt-file', str(PROMPT_FILE),
           '--tools', '', '--strict-mcp-config', '--no-session-persistence', '--max-turns', '1',
           '--output-format', 'json']
    env = dict(os.environ); env.pop('ANTHROPIC_API_KEY', None)
    flags = 0x08000000 if os.name == 'nt' else 0  # CREATE_NO_WINDOW
    r = subprocess.run(cmd, input=prompt, capture_output=True, text=True, encoding='utf-8', timeout=60, env=env, cwd=str(DATA), creationflags=flags)
    try: out = json.loads(r.stdout)
    except Exception: out = None
    if out is None: raise RuntimeError('rc=%s %s' % (r.returncode, (r.stderr or r.stdout)[:300]))
    if out.get('is_error') or r.returncode != 0:
        CLAUDE_ERR['msg'] = str(out.get('result'))[:300]; CLAUDE_ERR['t'] = time.time()
        if re.search(r'not logged in|/login|authentication', CLAUDE_ERR['msg'], re.I): claude_login()
        raise RuntimeError('rc=%s %s' % (r.returncode, CLAUDE_ERR['msg']))
    CLAUDE_ERR['msg'] = ''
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

def remember_ctx(ctx):
    try:
        if isinstance(ctx, dict) and ctx.get('era_n') and int(ctx['era_n']) != CFG.get('era_n'):
            CFG['era_n'] = int(ctx['era_n']); CFG_PATH.write_text(json.dumps(CFG, indent=2, ensure_ascii=False), encoding='utf-8')
    except Exception: pass

def think(text, lang=None, ctx=None):
    remember_ctx(ctx)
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

def _cuda_dirs():
    """Põe na busca de DLLs as bibliotecas CUDA instaladas pelo pip (nvidia-cublas/cudnn)."""
    if os.name != 'nt': return
    try:
        import site
        for sp in site.getsitepackages() + [site.getusersitepackages()]:
            for bdir in glob.glob(os.path.join(sp, 'nvidia', '*', 'bin')):
                try: os.add_dll_directory(bdir)
                except Exception: pass
                os.environ['PATH'] = bdir + os.pathsep + os.environ.get('PATH', '')
    except Exception:
        traceback.print_exc()

def _try_gpu():
    from faster_whisper import WhisperModel
    import numpy as np
    _cuda_dirs()
    m = WhisperModel(CFG['whisper_model'], device='cuda', compute_type='float16')
    segs, _ = m.transcribe(np.zeros(16000, dtype=np.float32), beam_size=1, language='pt')
    list(segs)  # força carregar cublas/cudnn agora
    return m

def _cpu():
    from faster_whisper import WhisperModel
    return WhisperModel(CFG['whisper_model'], device='cpu', compute_type='int8')

WHISPER_DEV = {'dev': '?'}
def whisper():
    global _WHISPER
    with _WLOCK:
        if _WHISPER is None:
            try:
                _WHISPER = _try_gpu(); WHISPER_DEV['dev'] = 'gpu'; log('whisper: GPU (testada)')
            except Exception as e:
                log('whisper: GPU indisponível (%s), usando o processador' % str(e)[:120])
                _WHISPER = _cpu(); WHISPER_DEV['dev'] = 'cpu'
                threading.Thread(target=gpu_libs_install, daemon=True).start()
        return _WHISPER

def whisper_cpu_now():
    global _WHISPER
    with _WLOCK:
        if WHISPER_DEV['dev'] != 'cpu':
            log('whisper: trocando para o processador'); _WHISPER = _cpu(); WHISPER_DEV['dev'] = 'cpu'
            threading.Thread(target=gpu_libs_install, daemon=True).start()
        return _WHISPER

_GPU_INSTALL = threading.Lock()
def gpu_libs_install():
    """Baixa as bibliotecas CUDA (cuBLAS 12 + cuDNN 9) em segundo plano e volta para a placa de vídeo."""
    global _WHISPER
    if os.name != 'nt' or CFG.get('gpu_libs_tried') or not _GPU_INSTALL.acquire(blocking=False): return
    try:
        try:
            r = subprocess.run(['nvidia-smi'], capture_output=True, timeout=10, creationflags=NOWIN)
            if r.returncode != 0: return
        except Exception:
            return
        log('whisper: instalando bibliotecas da placa de vídeo (cuBLAS/cuDNN, ~1 GB, em segundo plano)...')
        r = subprocess.run([venv_python(), '-m', 'pip', 'install', '-q', 'nvidia-cublas-cu12', 'nvidia-cudnn-cu12==9.*'], capture_output=True, text=True, timeout=3600, creationflags=NOWIN)
        CFG['gpu_libs_tried'] = True; CFG_PATH.write_text(json.dumps(CFG, indent=2, ensure_ascii=False), encoding='utf-8')
        log('whisper: pip cuda', r.returncode, (r.stderr or '')[-200:])
        if r.returncode == 0:
            m = _try_gpu()
            with _WLOCK: _WHISPER = m; WHISPER_DEV['dev'] = 'gpu'
            log('whisper: voltou para a GPU 🚀')
    except Exception as e:
        log('whisper: GPU continua indisponível:', str(e)[:150])
    finally:
        _GPU_INSTALL.release()

def load_audio(path):
    """Abre m4a/webm/wav e devolve áudio mono 16 kHz (float32), sem depender da versão do PyAV."""
    import av, numpy as np
    out = []
    with av.open(path) as c:
        st = c.streams.audio[0]
        rs = av.AudioResampler(format='s16', layout='mono', rate=16000)
        def put(fr):
            if fr is None: return
            for f2 in (fr if isinstance(fr, list) else [fr]): out.append(f2.to_ndarray().reshape(-1))
        for fr in c.decode(st): put(rs.resample(fr))
        try: put(rs.resample(None))
        except Exception: pass
    if not out: return np.zeros(0, dtype=np.float32)
    return (np.concatenate(out).astype(np.float32) / 32768.0)

def transcribe(path):
    m = whisper()
    path = load_audio(path)
    if len(path) < 16000 * 0.3: return '', 'pt'
    try:
        segs, info = m.transcribe(path, beam_size=1, vad_filter=True)
        segs = list(segs)
    except RuntimeError as e:
        if not re.search(r'cublas|cudnn|cuda|CUDA', str(e)): raise
        m = whisper_cpu_now()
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
    except Exception as e:
        traceback.print_exc(); log('erro ao ouvir:', repr(e)[:200])
        return {'error': 'audio', 'detail': repr(e)[:200], 'reply': 'Ops, não consegui entender o áudio. Tenta de novo?', 'lang': 'pt', 'mood': 'sleepy', 'correction': None, 'action': None, 'heard': ''}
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

PET_DIR = DATA / 'pet'
GH = 'https://raw.githubusercontent.com/willianbritolisboa/willianbritolisboa.github.io/main/tau/pc/'
PET_FILES = ['tau_pet.py'] + ['sprites/%s.png' % n for n in ['tau_happy', 'tau_sleep', 'tau_angry', 'tau_umbrella'] + ['fam%d' % i for i in range(1, 9)]]

def venv_python(gui=False):
    d = Path(sys.executable).parent
    for n in (['pythonw.exe'] if gui else []) + ['python.exe', 'python3', 'python']:
        if (d / n).exists(): return str(d / n)
    return sys.executable

def pet_sync():
    changed = False
    for f in PET_FILES:
        try:
            r = requests.get(GH + f, timeout=20)
            if not r.ok: continue
            dst = PET_DIR / f; dst.parent.mkdir(parents=True, exist_ok=True)
            if not dst.exists() or dst.read_bytes() != r.content: dst.write_bytes(r.content); changed = True
        except Exception as e:
            log('amiguinho: download falhou', f, e)
    return changed

def pet_deps():
    try:
        import sounddevice  # noqa
        return True
    except Exception:
        pass
    log('amiguinho: instalando sounddevice...')
    r = subprocess.run([venv_python(), '-m', 'pip', 'install', '-q', 'sounddevice'], capture_output=True, text=True, timeout=600, creationflags=NOWIN)
    log('amiguinho: pip', r.returncode, (r.stderr or '')[-200:])
    return r.returncode == 0

PET_PROC = None
def pet_start(restart=False):
    global PET_PROC
    if not CFG.get('pet', True) or os.name != 'nt': return
    if PET_PROC and PET_PROC.poll() is None:
        if not restart: return
        try: PET_PROC.terminate()
        except Exception: pass
        time.sleep(1)
    script = PET_DIR / 'tau_pet.py'
    if script.exists():
        PET_PROC = subprocess.Popen([venv_python(gui=True), str(script)], cwd=str(PET_DIR), creationflags=NOWIN); log('amiguinho: aberto')

def pet_loop():
    time.sleep(5); pet_deps()
    while True:
        try:
            ch = pet_sync(); pet_start(restart=ch)
        except Exception:
            traceback.print_exc()
        time.sleep(15 * 60)

def claude_status():
    exe = find_claude()
    if not exe: return None
    try:
        env = dict(os.environ); env.pop('ANTHROPIC_API_KEY', None)
        r = subprocess.run([exe, 'auth', 'status'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=30, env=env, creationflags=NOWIN)
        return json.loads(r.stdout[r.stdout.index('{'):])
    except Exception:
        return None

def claude_boot_check():
    time.sleep(8); st = claude_status()
    if st is not None:
        log('claude: loggedIn=%s método=%s' % (st.get('loggedIn'), st.get('authMethod')))
        CLAUDE_ERR['logged'] = bool(st.get('loggedIn'))
        if not st.get('loggedIn'): claude_login()

@app.post('/claude/login')
def claude_login_ep(req: Request):
    check(req); return {'ok': claude_login(force=True)}

@app.post('/pet/close')
def pet_close(req: Request):
    check(req); CFG['pet'] = False; CFG_PATH.write_text(json.dumps(CFG, indent=2, ensure_ascii=False), encoding='utf-8'); return {'ok': True}

@app.post('/pet/open')
def pet_open(req: Request):
    check(req); CFG['pet'] = True; CFG_PATH.write_text(json.dumps(CFG, indent=2, ensure_ascii=False), encoding='utf-8'); pet_start(); return {'ok': True}

def write_status():
    try:
        st = dict(TS); st['exe'] = ts_exe(); st['claude'] = bool(find_claude()); st['claude_err'] = CLAUDE_ERR['msg']; st['whisper'] = WHISPER_DEV['dev']; st['time'] = time.strftime('%Y-%m-%d %H:%M:%S')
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
        m = re.search(r'^TAU_VERSION = (\d+)', r.text or '', re.M)
        if r.ok and 'Servidor do Tau' in r.text and m and int(m.group(1)) > TAU_VERSION:
            if True:
                Path(__file__).write_text(r.text, encoding='utf-8'); log('Tau atualizado pelo GitHub, reiniciando...')
                os.execv(sys.executable, [sys.executable] + sys.argv)
    except Exception as e:
        log('atualização falhou:', e)

def update_loop():
    """A cada 30 s: se o arquivo do servidor mudou no disco, reinicia. A cada 15 min: confere o GitHub."""
    me = Path(__file__); m0 = me.stat().st_mtime; n = 0
    while True:
        time.sleep(30); n += 1
        try:
            if me.stat().st_mtime != m0:
                log('Tau: arquivo novo no disco, reiniciando...'); time.sleep(1)
                os.execv(sys.executable, [sys.executable] + sys.argv)
        except Exception:
            traceback.print_exc()
        if n % 30 == 0: self_update()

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
    threading.Thread(target=pet_loop, daemon=True).start()
    threading.Thread(target=claude_boot_check, daemon=True).start()
    import socket
    for _ in range(60):
        try:
            with socket.socket() as so: so.bind(('127.0.0.1', int(CFG['port'])))
            break
        except OSError:
            time.sleep(1)
    uvicorn.run(app, host='127.0.0.1', port=int(CFG['port']), log_level='warning')
