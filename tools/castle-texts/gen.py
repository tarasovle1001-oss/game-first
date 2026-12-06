import json, importlib.util, sys
out = {}
import glob, os
for n in sorted(os.path.basename(f)[:-3] for f in glob.glob("tools/castle-texts/*.py") if not f.endswith("gen.py")):
    spec = importlib.util.spec_from_file_location(n, f"tools/castle-texts/{n}.py"); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    out.update(m.T)
lines = ["// Texts that change with the state (05.12, Alexey: thoughts and lines, different by states). Generated from tools/castle-texts/*.py - edit there or here.", "export const voiceRu: Record<string, string> = {"]
for k, v in out.items():
    lines.append(f"  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)},")
lines.append("};")
open("packages/castle/src/locale/voice.ts","w").write("\n".join(lines)+"\n")
print(len(out), "lines")
