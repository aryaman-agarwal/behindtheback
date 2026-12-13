"""Regenerate the photoreal layer textures (see docs/adr/0004-composed-photoreal-layers.md).

Usage: GEMINI_API_KEY=... python3 scripts/generate-textures.py gemini-3-pro-image /tmp/textures [material ...]
Then review each image by eye and save the keepers as 480px JPEGs in public/textures/<material>.jpg.
"""
import base64, json, os, sys, urllib.request, concurrent.futures as cf
KEY = os.environ["GEMINI_API_KEY"]
MODEL = sys.argv[1]
OUT = sys.argv[2]
BASE = ("Full-bleed macro photograph of a material, filling the entire square frame edge to edge, "
        "flat and uniform with even soft studio lighting. No container, no glass, no jar walls, no surface line, "
        "no meniscus, no horizon, no repeating stripes, no objects, no text, no logos, no vignette. Material: ")
SUBJECTS = {
  "oil": "clear golden sunflower oil seen straight through, an even translucent warm amber tone across the whole frame with very soft vertical light gradients, perfectly still, no swirls, no rim, no bubbles",
  "water": "sparkling water seen straight through against a dark background: dark blue-grey clear liquid with many small bright carbonation bubbles of varied sizes scattered evenly across the whole frame",
  "sugar": "white granulated sugar crystals packed together, sparkling facets",
  "salt": "fine white table salt grains packed together, slightly grey-white",
  "starch": "pale cream potato flakes and flour, soft powdery dry texture",
  "protein": "light tan protein powder, fine and matte",
  "fibre": "brown wheat bran flakes and fibre, coarse",
  "cocoa": "dark brown cocoa powder, fine, rich",
  "dairy": "creamy white milk powder, soft and matte, very slightly yellow-white",
  "nut": "finely chopped roasted hazelnut pieces, golden brown",
  "mineral": "fine grey-white mineral powder, chalky",
  "additive": "a fine powder blend of pale lilac-white crystals, sterile and lab-like",
  "mixed": "a fine, clean blend of white, cream and pale grey food powders and tiny granules mixed together, like a spice-free seasoning blend, light and neutral in tone",
}
def gen(name):
    body = {"contents":[{"parts":[{"text": BASE + SUBJECTS[name]}]}],
            "generationConfig":{"responseModalities":["IMAGE"],"imageConfig":{"aspectRatio":"1:1"}}}
    req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
        data=json.dumps(body).encode(), headers={"x-goog-api-key":KEY,"content-type":"application/json"})
    try:
        d = json.load(urllib.request.urlopen(req, timeout=180))
        for p in d["candidates"][0]["content"]["parts"]:
            if "inlineData" in p:
                ext = "png" if "png" in p["inlineData"]["mimeType"] else "jpg"
                open(f"{OUT}/{name}.{ext}","wb").write(base64.b64decode(p["inlineData"]["data"]))
                return f"{name} ok"
        return f"{name} no image: {str(d)[:200]}"
    except Exception as e:
        return f"{name} error {getattr(e,'read',lambda:b'')()[:300]!r} {e}"
names = sys.argv[3:] or list(SUBJECTS)
with cf.ThreadPoolExecutor(6) as ex:
    for r in ex.map(gen, names): print(r, flush=True)
