# -*- coding: utf-8 -*-
"""
Tau no PC: o amiguinho que fica no canto da tela, em cima do papel de parede.
- Clique no Tau: fala com ele (microfone do PC). Arraste: muda de lugar.
- Botão direito: menu (escrever, abrir painel, silenciar, esconder, sair).
Conversa com o servidor do Tau neste mesmo PC (http://127.0.0.1:8765).
"""
import io, json, os, random, socket, subprocess, sys, threading, time, wave, webbrowser
import tkinter as tk
from pathlib import Path
from urllib import request as urlreq
import urllib.parse

HERE = Path(__file__).resolve().parent
DATA = Path(os.environ.get('LOCALAPPDATA', str(HERE.parent))) / 'Tau'
CFG_PATH = DATA / 'config.json'
PET_CFG = DATA / 'pet.json'
KEY = '#ff00fe'           # cor transparente da janela
SCALE = 5                 # tamanho do pixel
NOWIN = 0x08000000 if os.name == 'nt' else 0
APP_URL = 'https://willianbritolisboa.github.io/tau/'

# ---------------------------------------------------------------- uma instância só
_lock = socket.socket()
try:
    _lock.bind(('127.0.0.1', 8766))
except OSError:
    sys.exit(0)

def cfg():
    try: return json.loads(CFG_PATH.read_text(encoding='utf-8'))
    except Exception: return {'port': 8765, 'token': ''}

def pet_cfg():
    try: return json.loads(PET_CFG.read_text(encoding='utf-8'))
    except Exception: return {}

def pet_save(**kw):
    d = pet_cfg(); d.update(kw)
    try: PET_CFG.write_text(json.dumps(d), encoding='utf-8')
    except Exception: pass

def server(path, data=None, files=None, timeout=90):
    c = cfg(); url = 'http://127.0.0.1:%s%s' % (c.get('port', 8765), path)
    headers = {'x-tau-key': c.get('token', '')}
    if files:
        bnd = '----tau%d' % random.randint(10**8, 10**9); body = io.BytesIO()
        for k, v in (data or {}).items():
            body.write(('--%s\r\nContent-Disposition: form-data; name="%s"\r\n\r\n%s\r\n' % (bnd, k, v)).encode())
        for k, (fn, blob, ct) in files.items():
            body.write(('--%s\r\nContent-Disposition: form-data; name="%s"; filename="%s"\r\nContent-Type: %s\r\n\r\n' % (bnd, k, fn, ct)).encode()); body.write(blob); body.write(b'\r\n')
        body.write(('--%s--\r\n' % bnd).encode()); payload = body.getvalue(); headers['Content-Type'] = 'multipart/form-data; boundary=' + bnd
    elif data is not None:
        payload = json.dumps(data).encode(); headers['Content-Type'] = 'application/json'
    else:
        payload = None
    req = urlreq.Request(url, data=payload, headers=headers, method='POST' if payload is not None else 'GET')
    with urlreq.urlopen(req, timeout=timeout) as r: return json.loads(r.read().decode('utf-8'))

# ---------------------------------------------------------------- voz (Windows SAPI, sem instalar nada)
SPEAK_PS = r"""
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$want = $env:TAU_LANG
$v = $s.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -like "$want*" } | Select-Object -First 1
if ($v) { $s.SelectVoice($v.VoiceInfo.Name) }
$s.Rate = 1
$s.Speak($env:TAU_TXT)
"""
_speak_proc = None
def speak(text, lang='pt'):
    global _speak_proc
    if pet_cfg().get('mute'): return
    try:
        if _speak_proc and _speak_proc.poll() is None: _speak_proc.kill()
        env = dict(os.environ, TAU_TXT=''.join(ch for ch in text if ord(ch) < 0x2190 or ch in 'ñáéíóúãõç'), TAU_LANG='es' if lang == 'es' else 'pt')
        _speak_proc = subprocess.Popen(['powershell', '-NoProfile', '-NonInteractive', '-Command', SPEAK_PS], env=env, creationflags=NOWIN)
    except Exception:
        pass

# ---------------------------------------------------------------- microfone
def record(on_level=None, max_s=12):
    import numpy as np, sounddevice as sd
    sr = 16000; buf = []; t0 = time.time(); last_voice = time.time(); spoke = False
    with sd.InputStream(samplerate=sr, channels=1, dtype='int16', blocksize=1600) as st:
        while True:
            data, _ = st.read(1600); buf.append(data.copy())
            lv = float(np.sqrt(np.mean((data.astype(np.float32) / 32768) ** 2)))
            if on_level: on_level(lv)
            if lv > 0.02: spoke = True; last_voice = time.time()
            now = time.time()
            if (spoke and now - last_voice > 1.2) or now - t0 > max_s or (not spoke and now - t0 > 6): break
    if not spoke: return None
    pcm = np.concatenate(buf).tobytes(); out = io.BytesIO()
    with wave.open(out, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm)
    return out.getvalue()

# ---------------------------------------------------------------- falas da família
FAM = ['Keraná', 'Teju Jagua', "Mbói Tu'ĩ", 'Moñái', 'Jasy Jatere', 'Kurupi', 'Ao Ao', 'Luisõ']
GUARANI = [("Mba'éichapa", 'como vai?'), ('Aguyje', 'obrigado'), ('Kuarahy', 'sol'), ('Jasy', 'lua'), ('Mbyja', 'estrela'), ('Ama', 'chuva'), ('Y', 'água'), ("Ka'aguy", 'mata'), ('Porã', 'bonito, bom'), ("Vy'a", 'alegria'), ('Guyra', 'pássaro'), ('Yvoty', 'flor')]
def family_line(k, h):
    return {
        0: 'Já está tarde... que tal descansar? 💤' if h >= 22 or h < 6 else 'Passei só pra dar um oi! 💜',
        1: 'Hora do lanche! Uma fruta cai bem 🍎',
        2: 'Ei! Bebeu água nas últimas horas? 💧',
        3: 'Curiosidade: o nome Iguaçu vem do guarani e quer dizer “água grande”.',
        4: 'Uma pausinha de 5 minutos faz bem pros olhos 😴',
        5: 'Abre a janela e respira um ar puro 🌿',
        6: 'Bora comemorar cada tarefa feita hoje! 🎉',
        7: 'Estou de vigia esta noite. Pode ficar tranquilo 🌙' if h >= 19 or h < 6 else 'Psiu... à noite eu cuido da cidade 🌙',
    }[k]

# ---------------------------------------------------------------- janela
class Pet:
    W, H = 380, 330
    def __init__(self):
        self.root = r = tk.Tk(); r.title('Tau'); r.overrideredirect(True); r.attributes('-topmost', True)
        try: r.attributes('-transparentcolor', KEY)
        except Exception: pass
        r.configure(bg=KEY)
        sw, sh = r.winfo_screenwidth(), r.winfo_screenheight()
        pc = pet_cfg(); x, y = pc.get('x', sw - self.W - 10), pc.get('y', sh - self.H - 52)
        x = min(max(0, x), sw - 120); y = min(max(0, y), sh - 120)
        r.geometry('%dx%d+%d+%d' % (self.W, self.H, x, y))
        self.cv = tk.Canvas(r, width=self.W, height=self.H, bg=KEY, highlightthickness=0); self.cv.pack()
        self.img = {}
        for n in ['tau_happy', 'tau_sleep', 'tau_angry', 'tau_umbrella'] + ['fam%d' % i for i in range(1, 9)]:
            p = HERE / 'sprites' / (n + '.png')
            if p.exists():
                im = tk.PhotoImage(file=str(p)); self.img[n] = im.zoom(SCALE if n.startswith('tau') else 4)
        self.state = 'idle'; self.bub = None; self.bub_until = 0; self.visit = None; self.visit_until = 0; self.rain = False
        self.t = 0; self.blink = 0; self.level = 0
        self.tx, self.ty = self.W - 36 * SCALE - 4, self.H - 36 * SCALE + 6
        self.sprite = self.cv.create_image(self.tx, self.ty, anchor='nw', image=self.img.get('tau_happy'))
        self.vis = self.cv.create_image(self.tx - 120, self.H - 36 * 4 + 4, anchor='nw')
        self.zz = self.cv.create_text(self.W - 40, self.ty + 30, text='', fill='#cfd8ff', font=('Segoe UI', 16, 'bold'))
        self.ring = None
        for ev, fn in (('<ButtonPress-1>', self.down), ('<B1-Motion>', self.drag), ('<ButtonRelease-1>', self.up), ('<Button-3>', self.menu)):
            self.cv.tag_bind(self.sprite, ev, fn)
        self.cv.tag_bind(self.vis, '<Button-1>', lambda e: self.hide_visit())
        self.mk_menu()
        h = time.localtime().tm_hour
        self.say('Oi, Willian! Tô aqui no cantinho 💜 Clique em mim pra conversar.' if 6 <= h < 22 else 'Oi! Tô de olho na cidade enquanto você trabalha 🌙', speak_it=False, secs=12)
        self.next_talk = time.time() + 25 * 60; self.next_visit = time.time() + random.randint(8, 18) * 60
        threading.Thread(target=self.weather_loop, daemon=True).start()
        self.tick()

    # ---- balão
    def say(self, text, who='Tau', mood=None, secs=14, speak_it=True, lang='pt'):
        if self.bub:
            for i in self.bub: self.cv.delete(i)
        pad, wmax = 12, self.W - 30
        t = self.cv.create_text(0, 0, text=text, width=wmax - 2 * pad, font=('Segoe UI', 11), fill='#24203d', anchor='nw')
        x0, y0, x1, y1 = self.cv.bbox(t); w, h = x1 - x0, y1 - y0
        bx = max(4, self.W - w - 2 * pad - 20); by = max(4, self.ty - h - 2 * pad - 26)
        name = self.cv.create_text(bx + pad, by + 7, text=who.upper(), font=('Segoe UI', 8, 'bold'), fill='#7a5cff', anchor='nw')
        self.cv.coords(t, bx + pad, by + pad + 12)
        r = self.round_rect(bx, by, bx + w + 2 * pad, by + h + 2 * pad + 12, 14, fill='#fffdf5', outline='#d9cfff' if mood != 'angry' else '#ff7a8a', width=2)
        tail = self.cv.create_polygon(self.W - 120, by + h + 2 * pad + 11, self.W - 96, by + h + 2 * pad + 11, self.W - 90, by + h + 2 * pad + 26, fill='#fffdf5', outline='')
        self.cv.tag_raise(name); self.cv.tag_raise(t)
        self.bub = [r, tail, name, t]; self.bub_until = time.time() + secs
        for i in self.bub: self.cv.tag_bind(i, '<Button-1>', lambda e: self.clear_bubble())
        if speak_it: speak(text, lang)

    def round_rect(self, x0, y0, x1, y1, rad, **kw):
        pts = [x0 + rad, y0, x1 - rad, y0, x1, y0, x1, y0 + rad, x1, y1 - rad, x1, y1, x1 - rad, y1, x0 + rad, y1, x0, y1, x0, y1 - rad, x0, y0 + rad, x0, y0]
        return self.cv.create_polygon(pts, smooth=True, **kw)

    def clear_bubble(self):
        if self.bub:
            for i in self.bub: self.cv.delete(i)
        self.bub = None

    # ---- visitas da família (só quem já mora na cidade)
    def family_visit(self):
        era = int(cfg().get('era_n', 1) or 1)
        unlocked = list(range(0, min(8, max(0, era - 1))))
        if not unlocked: return
        k = random.choice(unlocked); h = time.localtime().tm_hour
        self.cv.itemconfigure(self.vis, image=self.img.get('fam%d' % (k + 1))); self.visit_until = time.time() + 70
        self.say(family_line(k, h), who=FAM[k], secs=16, speak_it=pet_cfg().get('speak_family', False))

    def hide_visit(self):
        self.cv.itemconfigure(self.vis, image=''); self.visit_until = 0

    # ---- animação
    def tick(self):
        self.t += 1; now = time.time(); h = time.localtime().tm_hour
        night = (h >= 23 or h < 6) and self.state == 'idle'
        frame = 'tau_happy'
        if self.state == 'angry': frame = 'tau_angry'
        elif night: frame = 'tau_sleep'
        elif self.rain and self.state == 'idle': frame = 'tau_umbrella'
        if self.state == 'idle' and not night:
            self.blink -= 1
            if self.blink <= 0 and random.random() < 0.02: self.blink = 3
            if 0 < self.blink <= 3 and frame == 'tau_happy': frame = 'tau_sleep'
        bob = 0
        if self.state == 'listening': bob = -int(min(1, self.level * 12) * 3) * SCALE
        elif self.state == 'thinking': bob = (-SCALE if (self.t // 4) % 2 else 0)
        elif not night: bob = -SCALE if (self.t // 12) % 2 else 0
        self.cv.itemconfigure(self.sprite, image=self.img.get(frame)); self.cv.coords(self.sprite, self.tx, self.ty + bob)
        self.cv.itemconfigure(self.zz, text=('z' if (self.t // 10) % 3 == 0 else 'z z' if (self.t // 10) % 3 == 1 else 'z z z') if night else '')
        if self.ring: self.cv.delete(self.ring); self.ring = None
        if self.state == 'listening':
            rr = 92 + int(min(1, self.level * 10) * 16); cx, cy = self.tx + 18 * SCALE, self.ty + 22 * SCALE
            self.ring = self.cv.create_oval(cx - rr, cy - rr * 0.35 + 70, cx + rr, cy + rr * 0.35 + 70, outline='#ff5cc8', width=3); self.cv.tag_lower(self.ring)
        if self.bub and now > self.bub_until: self.clear_bubble()
        if self.visit_until and now > self.visit_until: self.hide_visit()
        if self.state == 'idle' and not pet_cfg().get('quiet') and not (h >= 23 or h < 7):
            if now > self.next_visit: self.next_visit = now + random.randint(20, 40) * 60; self.family_visit()
            elif now > self.next_talk:
                self.next_talk = now + random.randint(30, 50) * 60; g = GUARANI[int(now // 86400) % len(GUARANI)]
                self.say(random.choice([f'Palavra guarani do dia: {g[0]}, que quer dizer “{g[1]}”.', 'Já levantou para esticar as pernas? 🚶', 'Se precisar, é só clicar em mim 💜']), speak_it=False)
        if pet_cfg().get('hide_until', 0) > now: self.root.withdraw()
        elif self.root.state() == 'withdrawn': self.root.deiconify()
        self.root.after(80, self.tick)

    def weather_loop(self):
        while True:
            try:
                with urlreq.urlopen('https://api.open-meteo.com/v1/forecast?latitude=-25.5097&longitude=-54.6111&current=weather_code', timeout=20) as r:
                    self.rain = json.loads(r.read())['current']['weather_code'] >= 51
            except Exception: pass
            time.sleep(1800)

    # ---- mouse
    def down(self, e): self.drag0 = (e.x_root, e.y_root, self.root.winfo_x(), self.root.winfo_y()); self.moved = False
    def drag(self, e):
        dx, dy = e.x_root - self.drag0[0], e.y_root - self.drag0[1]
        if abs(dx) + abs(dy) > 6: self.moved = True
        if self.moved: self.root.geometry('+%d+%d' % (self.drag0[2] + dx, self.drag0[3] + dy))
    def up(self, e):
        if self.moved: pet_save(x=self.root.winfo_x(), y=self.root.winfo_y()); return
        self.talk()

    # ---- conversa
    def talk(self):
        if self.state != 'idle': return
        self.state = 'listening'; self.say('Tô ouvindo... pode falar! 🎙️', speak_it=False, secs=15)
        threading.Thread(target=self._talk, daemon=True).start()
    def _talk(self):
        try:
            wav = record(on_level=lambda lv: setattr(self, 'level', lv))
        except Exception as e:
            self.state = 'idle'; self.root.after(0, lambda: self.say('Não achei o microfone do PC 😕 Você pode me escrever (botão direito → Escrever).', speak_it=False)); return
        if not wav:
            self.state = 'idle'; self.root.after(0, lambda: self.say('Não ouvi nada... tenta de novo?', speak_it=False)); return
        self.state = 'thinking'; self.root.after(0, lambda: self.say('Hmm, deixa eu pensar...', speak_it=False, secs=60))
        try: d = server('/talk', data={'wake': '0', 'ctx': json.dumps(self.ctx())}, files={'audio': ('pc.wav', wav, 'audio/wav')})
        except Exception as e: d = {'reply': 'Ops, não consegui falar com o meu cérebro aqui no PC. O servidor do Tau está ligado?', 'mood': 'sleepy'}
        self.answer(d)
    def write(self):
        top = tk.Toplevel(self.root); top.title('Escrever para o Tau'); top.attributes('-topmost', True); top.configure(bg='#1d1a4a')
        top.geometry('+%d+%d' % (self.root.winfo_x() + 20, self.root.winfo_y() + 40))
        tk.Label(top, text='Escreva para o Tau (português ou espanhol):', bg='#1d1a4a', fg='#ffffff', font=('Segoe UI', 10, 'bold')).pack(padx=12, pady=(10, 4), anchor='w')
        ent = tk.Entry(top, width=46, font=('Segoe UI', 12)); ent.pack(padx=12, pady=4); ent.focus_set()
        def go(*_):
            t = ent.get().strip(); top.destroy()
            if not t: return
            self.state = 'thinking'; self.say('Hmm, deixa eu pensar...', speak_it=False, secs=60)
            def run():
                try: d = server('/ask', data={'text': t, 'ctx': self.ctx()}); d['heard'] = t
                except Exception: d = {'reply': 'Ops, não consegui falar com o meu cérebro aqui no PC.', 'mood': 'sleepy'}
                self.answer(d)
            threading.Thread(target=run, daemon=True).start()
        ent.bind('<Return>', go); tk.Button(top, text='Enviar', command=go, bg='#7a5cff', fg='#fff', relief='flat', font=('Segoe UI', 10, 'bold')).pack(padx=12, pady=(4, 12), anchor='e')
    def answer(self, d):
        def ui():
            mood = d.get('mood'); self.state = 'angry' if mood == 'angry' else 'idle'
            txt = d.get('reply') or '...'
            c = d.get('correction')
            if c and c.get('right'): txt += f"\n\n✅ {c.get('right')}" + (f"\n💡 {c.get('tip')}" if c.get('tip') else '')
            self.say(txt, mood=mood, secs=25 if c else 18, lang=d.get('lang', 'pt'))
            a = d.get('action') or {}
            if a.get('type') == 'show': self.open_panel()
            if self.state == 'angry': self.root.after(6000, lambda: setattr(self, 'state', 'idle'))
        self.root.after(0, ui)
    def ctx(self):
        return {'hora': time.strftime('%H:%M'), 'data': time.strftime('%d/%m/%Y'), 'onde': 'computador Windows do Willian (amiguinho no canto da tela)', 'idioma_preferido': 'pt'}

    # ---- menu
    def mk_menu(self):
        m = self.m = tk.Menu(self.root, tearoff=0, font=('Segoe UI', 10))
        m.add_command(label='🎙️  Falar com o Tau', command=self.talk)
        m.add_command(label='⌨️  Escrever para o Tau', command=self.write)
        m.add_command(label='🏙️  Abrir o painel (cidade)', command=self.open_panel)
        m.add_separator()
        m.add_command(label='🔇  Voz ligada/desligada', command=lambda: (pet_save(mute=not pet_cfg().get('mute')), self.say('Voz desligada 🤐' if pet_cfg().get('mute') else 'Voz ligada! 🗣️', speak_it=False, secs=5)))
        m.add_command(label='🤫  Sem lembretes / com lembretes', command=lambda: (pet_save(quiet=not pet_cfg().get('quiet')), self.say('Ok, fico quietinho 🤫' if pet_cfg().get('quiet') else 'Voltei a dar lembretes 💜', speak_it=False, secs=5)))
        m.add_command(label='🙈  Esconder por 1 hora', command=lambda: pet_save(hide_until=time.time() + 3600))
        m.add_command(label='↩️  Voltar para o canto', command=self.reset_pos)
        m.add_separator()
        m.add_command(label='👋  Fechar o Tau do PC', command=self.quit)
    def menu(self, e):
        try: self.m.tk_popup(e.x_root, e.y_root)
        finally: self.m.grab_release()
    def reset_pos(self):
        sw, sh = self.root.winfo_screenwidth(), self.root.winfo_screenheight(); x, y = sw - self.W - 10, sh - self.H - 52
        self.root.geometry('+%d+%d' % (x, y)); pet_save(x=x, y=y)
    def open_panel(self):
        c = cfg(); webbrowser.open(APP_URL + '?' + urllib.parse.urlencode({'srv': 'http://127.0.0.1:%s' % c.get('port', 8765), 'key': c.get('token', '')}))
    def quit(self):
        try: server('/pet/close', data={}, timeout=3)
        except Exception: pass
        self.root.destroy()

if __name__ == '__main__':
    Pet().root.mainloop()
