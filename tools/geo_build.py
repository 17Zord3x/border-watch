#!/usr/bin/env python3
"""Build a Border Watch "geo" block (real coast, roads, towns, seas, border) for a real place from OpenStreetMap.

Usage:
  python tools/geo_build.py spec.json out.json
  python tools/geo_build.py --id tainan --name "Tainan coast and Penghu" --bbox 119.3,22.75,120.45,23.75 out.json

spec.json (all but id/name/bbox optional):
  {"id": "penghu25", "name": "Tainan coast and Penghu", "bbox": [w, s, e, n],
   "home": [lon, lat],                 # a point on the land the "distance to …" chip measures to
   "big": [["TAIWAN", 120.35, 23.3]],  # large country / island labels
   "line": {"lbl": "CABLE ZONE", "pts": [[lon, lat], ...]}   # optional line instead of the real border
   "line_label": "ECUADOR BORDER",     # label for the real national border, if the box has one
   "bases": {"frigate": [lon, lat], "cga": [lon, lat], "destroyer": [lon, lat]},
   "cables": [{"n": "PENGHU CABLE", "pts": [[lon, lat], ...]}],
   "roads": 8, "places": 10}

Only the Python standard library is used. Map data: (c) OpenStreetMap contributors, ODbL.
"""
import json, math, sys, time, urllib.parse, urllib.request

OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
UA = "python-urllib geo script"  # generic on purpose: never name the project or its owner here


def fetch(bbox):
    w, s, e, n = bbox
    b = f"{s},{w},{n},{e}"
    q = f"""[out:json][timeout:120];
(
  way["natural"="coastline"]({b});
  way["highway"~"^(motorway|trunk|primary)$"]({b});
  node["place"~"^(city|town)$"]({b});
  node["place"~"^(sea|ocean|bay|strait|island)$"]({b});
  way["boundary"="administrative"]["admin_level"="2"]({b});
);
out geom;"""
    last = None
    for url in OVERPASS:
        for attempt in range(2):
            try:
                req = urllib.request.Request(url, data=urllib.parse.urlencode({"data": q}).encode(), headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=180) as r:
                    return json.loads(r.read().decode("utf-8"))
            except Exception as ex:  # busy server: wait and try again, then the mirror
                last = ex
                time.sleep(5 + attempt * 10)
    raise SystemExit(f"Overpass failed: {last}")


# ---------- geometry ----------
def clip_seg(p, q, bb):
    """Liang-Barsky: part of segment p->q inside bbox, as (a, b, ta, tb) or None."""
    w, s, e, n = bb
    x0, y0 = p; dx, dy = q[0] - x0, q[1] - y0
    t0, t1 = 0.0, 1.0
    for pp, qq in ((-dx, x0 - w), (dx, e - x0), (-dy, y0 - s), (dy, n - y0)):
        if pp == 0:
            if qq < 0: return None
        else:
            t = qq / pp
            if pp < 0:
                if t > t1: return None
                t0 = max(t0, t)
            else:
                if t < t0: return None
                t1 = min(t1, t)
    return (x0 + dx * t0, y0 + dy * t0), (x0 + dx * t1, y0 + dy * t1), t0, t1


def clip_line(pts, bb):
    runs, cur = [], None
    for p, q in zip(pts, pts[1:]):
        c = clip_seg(p, q, bb)
        if c is None:
            if cur: runs.append(cur); cur = None
            continue
        a, b, ta, tb = c
        if cur is None or ta > 0:
            if cur: runs.append(cur)
            cur = [a]
        cur.append(b)
        if tb < 1: runs.append(cur); cur = None
    if cur: runs.append(cur)
    return [r for r in runs if len(r) >= 2]


def inside(p, bb):
    return bb[0] <= p[0] <= bb[2] and bb[1] <= p[1] <= bb[3]


def snap_edge(p, bb):
    w, s, e, n = bb
    d = [(abs(p[1] - s), (p[0], s)), (abs(p[0] - e), (e, p[1])), (abs(p[1] - n), (p[0], n)), (abs(p[0] - w), (w, p[1]))]
    return min(d)[1]


def perim(p, bb):
    w, s, e, n = bb; W, H = e - w, n - s; x, y = p
    m = min(abs(y - s), abs(x - e), abs(y - n), abs(x - w))
    if abs(y - s) == m: return x - w
    if abs(x - e) == m: return W + (y - s)
    if abs(y - n) == m: return W + H + (e - x)
    return 2 * W + H + (n - y)


def stitch(ways):
    """Join ways (lists of (node_id, (lon, lat))) end to end into chains."""
    chains = [list(w) for w in ways if len(w) >= 2]
    changed = True
    while changed:
        changed = False
        ends = {}
        for i, c in enumerate(chains):
            ends.setdefault(c[0][0], []).append(i)
        for i, c in enumerate(chains):
            if c is None or c[0][0] == c[-1][0]: continue
            for j in ends.get(c[-1][0], []):
                if j != i and chains[j] is not None and chains[j][0][0] == c[-1][0]:
                    chains[i] = c + chains[j][1:]; chains[j] = None; changed = True; break
            if changed: break
        chains = [c for c in chains if c is not None]
    return [[p for _, p in c] for c in chains], [c[0][0] == c[-1][0] for c in chains]


def land_polys(coast_ways, bb, has_towns):
    chains, closed = stitch(coast_ways)
    rings, runs = [], []
    for c, cl in zip(chains, closed):
        if cl:
            out = [i for i, p in enumerate(c) if not inside(p, bb)]
            if not out: rings.append(c); continue
            k = out[0]; c = c[k:-1] + c[:k + 1]  # start outside so a run never wraps
        rs = clip_line(c, bb)
        for r in rs:
            if inside(c[0], bb) and r[0] == c[0]: r[0] = snap_edge(r[0], bb)
            if inside(c[-1], bb) and r[-1] == c[-1]: r[-1] = snap_edge(r[-1], bb)
        runs += rs
    w, s, e, n = bb; W, H = e - w, n - s; P_ = 2 * (W + H)
    corners = [(W, (e, s)), (W + H, (e, n)), (2 * W + H, (w, n)), (0.0, (w, s))]
    used, polys = set(), []
    for i in range(len(runs)):
        if i in used: continue
        poly, j = [], i
        for _ in range(len(runs) + 1):
            used.add(j); poly += runs[j]
            tx = perim(runs[j][-1], bb)
            cand = [k for k in range(len(runs)) if k not in used or k == i]
            k = min(cand, key=lambda k: (perim(runs[k][0], bb) - tx) % P_ or P_)
            te = (perim(runs[k][0], bb) - tx) % P_
            for pc, cp in sorted(corners, key=lambda c: (c[0] - tx) % P_):
                if 0 < (pc - tx) % P_ < te: poly.append(cp)
            if k == i: break
            j = k
        polys.append(poly)
    polys += rings
    if not polys and has_towns:  # no coast at all, towns present: the whole box is land
        polys = [[(w, s), (e, s), (e, n), (w, n)]]
    return polys


def dp(pts, tol, cos):
    if len(pts) < 3: return pts
    def d(p, a, b):
        ax, ay, bx, by, px, py = a[0] * cos, a[1], b[0] * cos, b[1], p[0] * cos, p[1]
        L = math.hypot(bx - ax, by - ay)
        if L == 0: return math.hypot(px - ax, py - ay)
        return abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / L
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop(); best, bi = 0, None
        for k in range(i + 1, j):
            dd = d(pts[k], pts[i], pts[j])
            if dd > best: best, bi = dd, k
        if bi is not None and best > tol:
            keep.add(bi); stack += [(i, bi), (bi, j)]
    return [pts[k] for k in sorted(keep)]


def area(poly, cos):
    return abs(sum((a[0] * cos) * b[1] - (b[0] * cos) * a[1] for a, b in zip(poly, poly[1:] + poly[:1]))) / 2


def in_poly(p, poly):
    c = False
    for a, b in zip(poly, poly[-1:] + poly[:-1]):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]: c = not c
    return c


def clean(name):
    keep = "".join(ch for ch in name if ch.isalnum() or ch in " .,'’()-–/&·")
    return keep.strip()[:40]


def label(tags):
    return clean(tags.get("name:en") or tags.get("int_name") or tags.get("name") or "")


def fit_box(bb):
    """Widen the box to the game map's shape (900 x 470), keeping its centre, so land never ends at an invisible edge."""
    w, s, e, n = bb; cos = math.cos((s + n) / 2 * math.pi / 180); R = 900 / 470
    W, H = (e - w) * cos, n - s
    if W / H < R: d = (H * R / cos - (e - w)) / 2; w, e = w - d, e + d
    else: d = (W / R - H) / 2; s, n = s - d, n + d
    return [round(w, 4), round(s, 4), round(e, 4), round(n, 4)]


def build(spec, data=None):
    bb = fit_box([float(v) for v in spec["bbox"]])
    w, s, e, n = bb
    cos = math.cos((s + n) / 2 * math.pi / 180)
    unit = max((e - w) * cos / 860, (n - s) / 440)          # degrees (cos-scaled) per map unit
    data = data or fetch(bb)
    coast, roads, places, seas, islands, border = [], {}, [], [], [], []
    for el in data.get("elements", []):
        t = el.get("tags", {})
        if el["type"] == "way":
            geom = [(g["lon"], g["lat"]) for g in el.get("geometry", []) if g]
            ids = el.get("nodes") or list(range(len(geom)))
            if t.get("natural") == "coastline":
                coast.append(list(zip(ids, geom)))
            elif "highway" in t:
                key = clean(t.get("ref") or "") or label(t) or "road"
                rank = {"motorway": 3, "trunk": 2, "primary": 1}.get(t["highway"], 0)
                r = roads.setdefault(key, {"ways": [], "rank": 0}); r["ways"].append(list(zip(ids, geom))); r["rank"] = max(r["rank"], rank)
            elif t.get("boundary") == "administrative" and t.get("maritime") != "yes":
                border.append(list(zip(ids, geom)))
        elif el["type"] == "node":
            p, pl = (el["lon"], el["lat"]), t.get("place")
            nm = label(t)
            if not nm: continue
            if pl in ("city", "town"):
                try: pop = int(str(t.get("population", "0")).replace(",", "").split()[0])
                except Exception: pop = 0
                places.append((2 if pl == "city" else 1, pop, nm, p))
            elif pl == "island": islands.append((nm, p))
            else: seas.append((nm, p))
    # land
    polys = land_polys(coast, bb, bool(places))
    land, tol = {}, unit * 1.2
    polys = [dp(pl, tol, cos) for pl in polys]
    polys = [pl for pl in polys if len(pl) >= 3 and area(pl, cos) / unit ** 2 > 25]
    polys.sort(key=lambda pl: -area(pl, cos))
    home_pt = spec.get("home")
    home = None
    for i, pl in enumerate(polys[:60]):
        k = "l%d" % i
        land[k] = [[round(x, 4), round(y, 4)] for x, y in pl]
        if home is None and home_pt and in_poly(home_pt, pl): home = k
    if home is None and land: home = "l0"
    # roads: the most important, longest few
    rl = []
    for key, r in roads.items():
        chains, _ = stitch(r["ways"])
        runs = [dp(run, tol, cos) for c in chains for run in clip_line(c, bb)]
        runs = [x for x in runs if len(x) >= 2]
        kept = []   # a dual carriageway is two ways side by side: keep one
        for run in sorted(runs, key=len, reverse=True):
            near = sum(1 for p in run if any(math.hypot((p[0] - q[0]) * cos, p[1] - q[1]) < unit * 6 for k in kept for q in k))
            if near < len(run) * 0.6: kept.append(run)
        runs = kept
        L = sum(math.hypot((b[0] - a[0]) * cos, b[1] - a[1]) for run in runs for a, b in zip(run, run[1:]))
        if runs: rl.append((r["rank"], L, key, runs))
    rl.sort(key=lambda x: (-x[0], -x[1]))
    out_roads, nr = [], int(spec.get("roads", 8))
    for rank, L, key, runs in rl[:nr]:
        longest = max(runs, key=len)
        for i, run in enumerate(sorted(runs, key=len, reverse=True)[:4]):
            rd = {"k": "road", "pts": [[round(x, 4), round(y, 4)] for x, y in run]}
            if i == 0 and key != "road" and L / unit > 60:
                mid = longest[len(longest) // 2]; rd["n"] = ("HWY " + key) if key.replace("-", "").isdigit() else key.upper(); rd["lp"] = [round(mid[0], 4), round(mid[1] + unit * 8, 4)]
            out_roads.append(rd)
    # towns
    places.sort(key=lambda x: (-x[0], -x[1]))
    out_places = []
    for nm, lon, lat in spec.get("add_places", []):
        places.insert(0, (9, 0, nm, (lon, lat)))
    for _, _, nm, p in places:
        if len(out_places) >= int(spec.get("places", 10)): break
        if any(math.hypot((p[0] - q[1]) * cos, p[1] - q[2]) < unit * 45 for q in out_places): continue   # keep labels apart
        for suf in (" District", " Township", " City", " Municipality"):
            if nm.endswith(suf): nm = nm[: -len(suf)]
        fx = (p[0] - w) / (e - w)
        out_places.append([nm.upper(), round(p[0], 4), round(p[1], 4), "end" if fx > 0.8 else "start"])
    for nm, p in islands[:5]:
        out_places.append([nm.upper(), round(p[0], 4), round(p[1], 4), "middle"])
    out_seas = [[nm.upper(), round(p[0], 4), round(p[1], 4)] for nm, p in seas[:4]] + [[a.upper(), b, c] for a, b, c in spec.get("seas", [])]
    geo = {"id": spec["id"], "name": spec["name"], "bbox": bb, "land": land, "home": home,
           "places": out_places, "seas": out_seas, "big": spec.get("big", []), "roads": out_roads,
           "src": "OpenStreetMap contributors (ODbL)"}
    if spec.get("line"):
        geo["line"] = spec["line"]
    elif border and spec.get("line_label"):
        chains, _ = stitch(border)
        runs = [run for c in chains for run in clip_line(c, bb)]
        if runs:
            best = max(runs, key=lambda r: sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(r, r[1:])))
            best = dp(best, tol, cos)
            geo["line"] = {"lbl": spec["line_label"], "pts": [[round(x, 4), round(y, 4)] for x, y in best]}
    for k in ("bases", "cables"):
        if spec.get(k): geo[k] = spec[k]
    return geo


def main(argv):
    if len(argv) >= 3 and argv[1].endswith(".json") and not argv[1].startswith("--"):
        spec = json.load(open(argv[1], encoding="utf-8")); out = argv[2]
    else:
        a = dict(zip(argv[1:-1:2], argv[2:-1:2])); out = argv[-1]
        spec = {"id": a["--id"], "name": a["--name"], "bbox": [float(v) for v in a["--bbox"].split(",")]}
    geo = build(spec)
    with open(out, "w", encoding="utf-8") as f:
        json.dump(geo, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{out}: {len(geo['land'])} land shapes ({sum(len(r) for r in geo['land'].values())} points), "
          f"{len(geo['roads'])} road lines, {len(geo['places'])} places, line: {'yes' if geo.get('line') else 'no'}")


if __name__ == "__main__":
    main(sys.argv)
