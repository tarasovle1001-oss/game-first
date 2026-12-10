# [2026-12-10 Claude] castle-130 round l3: grope_ass variant v1 (after l2)
$b = 'C:\Users\stk01\Documents\disc\castle\big3'; Set-Location $b
$py = 'C:\ComfyUI\.venv\Scripts\python.exe'
New-Item -ItemType Directory -Force run\l3 | Out-Null
& $py -X utf8 build.py plan_130c.txt frames=4 seed=9132000 | Out-File -Encoding utf8 run\l3\jobs.json
& $py -X utf8 run_local.py l3
