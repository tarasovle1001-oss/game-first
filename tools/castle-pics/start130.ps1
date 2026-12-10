# [2026-12-10 Claude] castle-130: start ComfyUI if it is down, wait for it, then run go130.ps1 (resumes: frames on disk are skipped). Run from Task Scheduler so it survives the Claude app.
$log = 'C:\Users\stk01\Documents\disc\castle\big3\start130.log'
"$(Get-Date -Format HH:mm:ss) start130" | Add-Content $log
$up = $false; try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8188/system_stats -TimeoutSec 3 | Out-Null; $up = $true } catch {}
if (-not $up) {
  Start-Process -FilePath C:\ComfyUI\.venv\Scripts\python.exe -ArgumentList "main.py","--port","8188","--listen","127.0.0.1" -WorkingDirectory C:\ComfyUI -WindowStyle Hidden -RedirectStandardOutput C:\ComfyUI\tc-comfy.log -RedirectStandardError C:\ComfyUI\tc-comfy.err.log
  for ($i = 0; $i -lt 90; $i++) { Start-Sleep 2; try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8188/system_stats -TimeoutSec 3 | Out-Null; $up = $true; break } catch {} }
}
"$(Get-Date -Format HH:mm:ss) comfy up=$up" | Add-Content $log
& powershell.exe -ExecutionPolicy Bypass -File C:\Users\stk01\Documents\disc\castle\big3\go130.ps1 *>> $log
"$(Get-Date -Format HH:mm:ss) all done" | Add-Content $log
