"""Generate phone-style photos of each Showcase Product's back-of-pack label (no logos or brand artwork).

The label text comes from eval/label-photos/labels.json (exported from src/showcase/catalog.ts).
Usage: GEMINI_API_KEY=... python3 scripts/generate-label-photos.py [id ...]
Check each photo by eye (image models sometimes misprint text), then resize to 1600px.
"""
import base64, json, os, sys, urllib.request, concurrent.futures as cf
S=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'eval', 'label-photos')
labels=json.load(open(f'{S}/labels.json'))
NUT_NAMES=[("energyKcal","Calories",""),("fat","Total Fat","g"),("saturates","Saturated Fat","g"),("sodiumMg","Sodium","mg"),("salt","Salt","g"),("carbs","Total Carbohydrate","g"),("fibre","Dietary Fiber","g"),("sugars","Total Sugars","g"),("protein","Protein","g")]
SCENES={
 "pringles-original":"the back of a tall cylindrical cardboard snack tube, curved surface, held in one hand",
 "ranch":"the back label of a plastic salad dressing bottle, slightly curved, on a kitchen counter",
 "coffee-mate-french-vanilla":"the back label of a plastic liquid creamer bottle, held in a hand in front of a fridge",
 "coke-zero":"the side of an aluminium drink can, curved and slightly reflective, on a table",
 "whole-milk":"the side panel of a plastic milk jug, held up in a kitchen",
 "nutella":"the back label of a glass jar of spread, curved, on a breakfast table",
}
def nutrition_text(n):
    if not n: return ""
    per = "per 100 g" if n["per"]["kind"]=="100g" else f"per serving ({n['per']['grams']:g}g)"
    rows=[f"{name} {n[k]:g}{unit}" for k,name,unit in NUT_NAMES if k in n]
    return f' Beside it, a black-and-white nutrition facts panel {per} that reads exactly: ' + "; ".join(rows) + "."
def gen(pid):
    l=labels[pid]
    prompt=(f"A realistic, slightly imperfect smartphone photo of {SCENES[pid]}. The photo is taken at a slight angle with "
      f"natural indoor kitchen light and a little glare. The plain white label panel shows, in small black printed text, an ingredients "
      f"list that reads exactly, word for word: \"{l['ingredients']}\".{nutrition_text(l['nutrition'])} "
      f"No brand names, no logos, no product artwork anywhere: only the plain information panel. The text must be sharp and legible.")
    body={"contents":[{"parts":[{"text":prompt}]}],"generationConfig":{"responseModalities":["IMAGE"],"imageConfig":{"aspectRatio":"3:4"}}}
    req=urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image:generateContent",
      data=json.dumps(body).encode(),headers={"x-goog-api-key":os.environ["GEMINI_API_KEY"],"content-type":"application/json"})
    try:
        d=json.load(urllib.request.urlopen(req,timeout=240))
        for p in d["candidates"][0]["content"]["parts"]:
            if "inlineData" in p:
                open(f"{S}/{pid}.jpg","wb").write(base64.b64decode(p["inlineData"]["data"])); return pid+" ok"
        return pid+" no image"
    except Exception as e: return f"{pid} error {e}"
ids=sys.argv[1:] or list(SCENES)
with cf.ThreadPoolExecutor(6) as ex:
    for r in ex.map(gen,ids): print(r,flush=True)
