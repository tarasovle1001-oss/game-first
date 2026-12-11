# [2026-12-11 Claude] castle-140 local: duo-task moments (spar_pin, dust_tease, vial_press), 6 frames each, on the local ComfyUI
$b = 'C:\Users\stk01\Documents\disc\castle\big3'; Set-Location $b
$py = 'C:\ComfyUI\.venv\Scripts\python.exe'
$log = "$b\go140.log"
"$(Get-Date -Format HH:mm:ss) go140" | Add-Content $log
& $py -X utf8 -c "a=open('cards_n2.py',encoding='utf-8').read(); b=open('cards_n56.py',encoding='utf-8').read(); open('cards_n2.py','w',encoding='utf-8').write(a.rstrip()+'\n'+b) if 'castle-140: moments of the shared work' not in a else None"
$up = $false; try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8188/system_stats -TimeoutSec 3 | Out-Null; $up = $true } catch {}
if (-not $up) {
  Start-Process -FilePath C:\ComfyUI\.venv\Scripts\python.exe -ArgumentList "main.py","--port","8188","--listen","127.0.0.1" -WorkingDirectory C:\ComfyUI -WindowStyle Hidden -RedirectStandardOutput C:\ComfyUI\tc-comfy.log -RedirectStandardError C:\ComfyUI\tc-comfy.err.log
  for ($i = 0; $i -lt 120; $i++) { Start-Sleep 2; try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8188/system_stats -TimeoutSec 3 | Out-Null; $up = $true; break } catch {} }
}
"$(Get-Date -Format HH:mm:ss) comfy up=$up" | Add-Content $log
New-Item -ItemType Directory -Force run\l6 | Out-Null
& $py -X utf8 build.py plan_140.txt frames=6 seed=9140000 | Out-File -Encoding utf8 run\l6\jobs.json
& $py -X utf8 run_local.py l6 *>> $log
"$(Get-Date -Format HH:mm:ss) l6 done" | Add-Content $log
