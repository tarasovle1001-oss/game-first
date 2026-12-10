# [2026-12-10 Claude] castle-130 round l4: cum_pants (after l3)
$b = 'C:\Users\stk01\Documents\disc\castle\big3'; Set-Location $b
$py = 'C:\ComfyUI\.venv\Scripts\python.exe'
while (-not (Select-String -Path start130.log -Pattern "l3 done" -Quiet)) { Start-Sleep 15 }
$a = Get-Content cards_n2.py -Raw -Encoding utf8; if ($a -notmatch "round l4: he came") { & $py -X utf8 -c "a=open('cards_n2.py',encoding='utf-8').read(); b=open('cards_n39c.py',encoding='utf-8').read(); open('cards_n2.py','w',encoding='utf-8').write(a.rstrip()+'\n'+b)" }
New-Item -ItemType Directory -Force run\l4 | Out-Null
& $py -X utf8 build.py plan_130d.txt frames=4 seed=9133000 | Out-File -Encoding utf8 run\l4\jobs.json
& $py -X utf8 run_local.py l4 *>> start130.log
Add-Content start130.log "l4 done"
