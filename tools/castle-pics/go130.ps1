# [2026-12-10 Claude] castle-130 local generation: cards -> jobs -> run (round l1: new keys x4, round l2: finishes/peaks/dislikes x3)
$b = 'C:\Users\stk01\Documents\disc\castle\big3'; Set-Location $b
$py = 'C:\ComfyUI\.venv\Scripts\python.exe'
New-Item -ItemType Directory -Force run\l1, run\l2 | Out-Null
& $py -X utf8 build.py plan_130.txt frames=4 seed=9130000 | Out-File -Encoding utf8 run\l1\jobs.json
& $py -X utf8 build.py plan_130b.txt frames=3 seed=9131000 | Out-File -Encoding utf8 run\l2\jobs.json
& $py -X utf8 run_local.py l1
& $py -X utf8 run_local.py l2
