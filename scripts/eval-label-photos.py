"""Scan every photo in eval/label-photos through a running app and compare with the hand-checked layers.

Usage: python3 scripts/eval-label-photos.py http://localhost:3000 [id ...]
Each Scan costs a Gemini read and counts against the daily limits. Also prints the badge, each Layer's
precision, and the Plausible Ranges shown in "How we estimated this". Tolerance: ±5 points for layers of
10% or more, ±2 below that (the same as the Scan Processor tests).
"""
import json, os, re, sys, time, subprocess, urllib.request, html
S=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'eval', 'label-photos'); BASE=sys.argv[1]
labels=json.load(open(f'{S}/labels.json'))
def post(pid):
    out=subprocess.run(["curl","-s","-F",f"ingredients=@{S}/{pid}.jpg;type=image/jpeg",f"{BASE}/api/scans"],capture_output=True,text=True).stdout
    return json.loads(out)["scanId"]
def status(sid): return json.load(urllib.request.urlopen(f"{BASE}/api/scans/{sid}"))
results={}
for pid in sys.argv[2:] or [k for k in labels if os.path.exists(f"{S}/{k}.jpg")]:
    t=time.time(); sid=post(pid)
    while True:
        st=status(sid)
        if st["state"] in ("done","failed","needs_retake"): break
        time.sleep(0.5)
    secs=time.time()-t
    got=st.get("layers",[])
    print(f"\n{pid}: {st['state']} in {secs:.0f}s  (scan {sid}) {st.get('reason') or ''}")
    ok=True
    for e in labels[pid]["expected"]:
        key=e.get("startsWith") if e.get("startsWith") is not None else e.get("name")
        m=(got[-1] if got else None) if key=="" else next((l for l in got if l["label"].lower().startswith(key.lower())),None)
        key=key or "(grouped rest)"
        tol=5 if e["percent"]>=10 else 2
        if m is None: print(f"   MISSING {key} (expected {e['percent']}%)"); ok=False; continue
        d=m["percent"]-e["percent"]; flag="ok " if abs(d)<=tol else "OFF"; ok&=abs(d)<=tol
        print(f"   {flag} {key:28} expected {e['percent']:>5}  got {m['percent']:>6.2f}  (±{tol})")
    if st.get("revealId"):
        page=urllib.request.urlopen(f"{BASE}/r/{st['revealId']}").read().decode()
        badge=re.search(r'badge badge-(\w+)',page)
        text=html.unescape(re.sub(r'<!--.*?-->|<[^>]+>',' ',page))
        print(f"   badge: {badge.group(1) if badge else '?'}")
        print("   layers:", ", ".join(f"{l['label']} {'~' if l.get('precision')=='approximate' else ''}{l['percent']:.0f}%{' (merged)' if l.get('merged') else ''}" for l in got))
        for name,share,lo,hi in re.findall(r'([A-Z][\w ,&()\-]+?) · (~?[\d.]+%)[^·]*?The label allows anywhere from ([\d.]+%) to ([\d.]+%)',text)[:8]:
            print(f"     {name.strip():28} {share:>6}  range {lo}–{hi}")
    print("   other layers:", [l["label"] for l in got if not any((e.get('startsWith') or '') and l["label"].lower().startswith(e['startsWith'].lower()) for e in labels[pid]["expected"])])
    results[pid]={"ok":ok,"secs":round(secs),"scanId":sid}
print("\nPASS" if all(r["ok"] for r in results.values()) else "\nSOME OFF", {k:v["ok"] for k,v in results.items()})
