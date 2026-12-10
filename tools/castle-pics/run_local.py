# [2026-12-10 Claude] castle-130: run a big3 jobs.json on the local ComfyUI (RTX 4050, 127.0.0.1:8188), one frame at a time.
#   python run_local.py <round>      (reads run\<round>\jobs.json; frames -> out\<round>\<key>~<i>.png; run\<round>\frames.json for lay.py; progress -> run\<round>\progress.log)
# Skips frames already on disk, so it can be stopped and started again.
import json, os, sys, time, urllib.request, shutil, glob
HERE = os.path.dirname(os.path.abspath(__file__)); RND = sys.argv[1]
RUN = os.path.join(HERE, 'run', RND); OUT = os.path.join(HERE, 'out', RND); os.makedirs(OUT, exist_ok=True)
API = 'http://127.0.0.1:8188'; COMFY_OUT = r'C:\ComfyUI\output'
jobs = json.load(open(os.path.join(RUN, 'jobs.json'), encoding='utf-8-sig'))
def post(path, data):
    r = urllib.request.Request(API + path, data=json.dumps(data).encode(), headers={'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(r))
def get(path): return json.load(urllib.request.urlopen(API + path))
def wf(pos, neg, seed, prefix):
    return {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "anima-turbo-v1.1.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_06b_base.safetensors", "type": "stable_diffusion"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_vae.safetensors"}},
        "4": {"class_type": "LoraLoader", "inputs": {"model": ["1", 0], "clip": ["2", 0], "lora_name": "tc_anima_v2-000006.safetensors", "strength_model": 1.0, "strength_clip": 1.0}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["4", 1], "text": pos}},
        "6": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["4", 1], "text": neg}},
        "7": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 832, "height": 1216, "batch_size": 1}},
        "8": {"class_type": "KSampler", "inputs": {"model": ["4", 0], "positive": ["5", 0], "negative": ["6", 0], "latent_image": ["7", 0], "seed": seed, "steps": 10, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0}},
        "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
        "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": prefix}},
    }
def log(s):
    with open(os.path.join(RUN, 'progress.log'), 'a', encoding='utf-8') as f: f.write(time.strftime('%H:%M:%S ') + s + '\n')
    print(s, flush=True)
frames, count, t0 = {}, {}, time.time()
log(f'start {RND}: {len(jobs)} frames')
for n, j in enumerate(jobs, 1):
    i = count.get(j['name'], 0) + 1; count[j['name']] = i
    dst = os.path.join(OUT, f"{j['name'].replace('~', '-')}~{i}.png")
    frames.setdefault(j['name'], []).append(dst)
    if os.path.exists(dst): continue
    t = time.time(); prefix = f"castle_{RND}/{n:04d}"
    pid = post('/prompt', {"prompt": wf(j['prompt'], j['neg'], j['seed'], prefix)})['prompt_id']
    while True:
        time.sleep(1)
        h = get(f'/history/{pid}')
        if pid in h and h[pid].get('outputs'): break
        if pid in h and h[pid].get('status', {}).get('status_str') == 'error': log(f'ERROR {j["name"]}'); break
    for o in h.get(pid, {}).get('outputs', {}).values():
        for im in o.get('images', []): shutil.copy(os.path.join(COMFY_OUT, im.get('subfolder', ''), im['filename']), dst)
    left = (time.time() - t0) / n * (len(jobs) - n)
    log(f"{n}/{len(jobs)} {j['name']} #{i} {time.time() - t:.0f}s, left ~{left / 60:.0f} min")
    json.dump(frames, open(os.path.join(RUN, 'frames.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump(frames, open(os.path.join(RUN, 'frames.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
log(f'done {RND} in {(time.time() - t0) / 60:.0f} min')
