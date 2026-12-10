import re
s=open("lay.py",encoding="utf-8").read()
if "~hot'):" not in s:
    s=s.replace("    if key.endswith('~cum'): b = key[:-4]; return [f'{b}~cum.png', f'{b}~cum2.png']","    if key.endswith('~cum'): b = key[:-4]; return [f'{b}~cum.png', f'{b}~cum2.png']\n    if key.endswith('~hot'): b = key[:-4]; return [f'{b}~hot.png', f'{b}~hot2.png']  # [10.12 castle-130]")
    open("lay.py","w",encoding="utf-8").write(s); print("patched")
