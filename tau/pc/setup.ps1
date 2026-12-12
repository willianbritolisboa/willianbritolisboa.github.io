# Instalador do servidor do Tau (Windows). Rode no PowerShell:
#   irm https://raw.githubusercontent.com/willianbritolisboa/willianbritolisboa.github.io/main/tau/pc/setup.ps1 | iex
$ErrorActionPreference = 'Continue'
$App  = Join-Path $env:LOCALAPPDATA 'Tau'
$Raw  = 'https://raw.githubusercontent.com/willianbritolisboa/willianbritolisboa.github.io/main/tau/pc'
New-Item -ItemType Directory -Force $App | Out-Null
Invoke-WebRequest "$Raw/tau_server.py" -OutFile "$App\tau_server.py" -UseBasicParsing
function Refresh-Path { $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') + ";$env:USERPROFILE\.local\bin" }
function Step($t) { Write-Host ''; Write-Host "==== $t ====" -ForegroundColor Cyan }
$WG = '--accept-package-agreements','--accept-source-agreements','--silent','-e'

Step '1/6 Python 3.12'
$Py = Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe'
if (-not (Test-Path $Py)) { winget install --id Python.Python.3.12 --scope user @WG; Refresh-Path }
if (-not (Test-Path $Py)) { Write-Host 'ERRO: Python nao instalou' -ForegroundColor Red; exit 1 }
& $Py --version

Step '2/6 Bibliotecas do Tau (FastAPI + Whisper)'
if (-not (Test-Path "$App\venv\Scripts\python.exe")) { & $Py -m venv "$App\venv" }
$VPy = "$App\venv\Scripts\python.exe"
& $VPy -m pip install --upgrade pip -q
& $VPy -m pip install -q fastapi "uvicorn[standard]" python-multipart requests faster-whisper qrcode
Write-Host 'Baixando o modelo de voz (Whisper small, ~500 MB)...'
& $VPy -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8'); print('Whisper OK')"

Step '3/6 Ollama (cerebro local de reserva)'
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) { winget install --id Ollama.Ollama @WG; Refresh-Path }
try { Invoke-RestMethod http://127.0.0.1:11434/api/tags -TimeoutSec 3 | Out-Null } catch { Start-Process ollama -ArgumentList 'serve' -WindowStyle Hidden; Start-Sleep 5 }
ollama pull qwen2.5:3b

Step '4/6 Claude Code'
if (-not (Test-Path "$env:USERPROFILE\.local\bin\claude.exe") -and -not (Get-Command claude -ErrorAction SilentlyContinue)) { irm https://claude.ai/install.ps1 | iex; Refresh-Path }
claude --version

Step '5/6 Tailscale'
if (-not (Test-Path 'C:\Program Files\Tailscale\tailscale.exe')) { winget install --id Tailscale.Tailscale @WG }

Step '6/6 Iniciar o Tau com o Windows'
$Startup = [Environment]::GetFolderPath('Startup')
$W = New-Object -ComObject WScript.Shell
$S = $W.CreateShortcut((Join-Path $Startup 'Tau.lnk'))
$S.TargetPath = "$App\venv\Scripts\pythonw.exe"; $S.Arguments = "`"$App\tau_server.py`""; $S.WorkingDirectory = $App; $S.Save()
Get-Process pythonw -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$App*" } | Stop-Process -Force
Start-Process "$App\venv\Scripts\pythonw.exe" -ArgumentList "`"$App\tau_server.py`"" -WorkingDirectory $App
Start-Sleep 6
$cfg = Get-Content "$App\config.json" | ConvertFrom-Json
try { $h = Invoke-RestMethod "http://127.0.0.1:$($cfg.port)/health" -Headers @{ 'x-tau-key' = $cfg.token } -TimeoutSec 10; Write-Host "Servidor OK: $($h | ConvertTo-Json -Compress)" -ForegroundColor Green } catch { Write-Host "Servidor ainda iniciando: $_" -ForegroundColor Yellow }
Write-Host ''
Write-Host 'PRONTO! Agora faca, nesta ordem:' -ForegroundColor Green
Write-Host '  1) claude auth login            (entre com sua conta Claude Pro no navegador)' -ForegroundColor Green
Write-Host '  2) Abra o Tailscale (icone perto do relogio) e clique em Log in' -ForegroundColor Green
Write-Host '  3) tailscale serve --bg 8765    (se aparecer um link para ativar HTTPS, abra e ative)' -ForegroundColor Green
Write-Host '  4) A pagina de pareamento vai abrir sozinha (http://127.0.0.1:8765/pair)' -ForegroundColor Green
Start-Process 'http://127.0.0.1:8765/pair'
