#!/usr/bin/env python3
"""Build site/data/postcodes.json: one approximate location per Australian postcode, at build time.

Used only for "distance from your postcode" on study cards. Distances are worked out in the
visitor's browser, so their postcode never leaves their device.

Source: GeoNames postal code export for Australia (https://download.geonames.org/export/zip/AU.zip),
licensed CC BY 4.0 (https://www.geonames.org/about.html). Several places can share a postcode;
we average their coordinates and round to 2 decimal places (about 1 km), which is plenty for
"roughly how far is this hospital".

Output: {"generated": ISO date, "source": ..., "licence": ..., "p": {"2145": [-33.81, 150.94], ...}}
Any failure leaves the site working: cards simply don't show a distance.

Usage: python3 scripts/postcodes.py [--out site]
"""
import argparse, io, json, os, sys, urllib.request, zipfile
from collections import defaultdict
from datetime import datetime, timezone

URL = "https://download.geonames.org/export/zip/AU.zip"
UA = "TrialwiseBuild/1.0 (open-source static site; https://github.com/theRepublicus/trialwise)"

def build(raw: bytes) -> dict:
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        text = z.read("AU.txt").decode("utf-8")
    acc = defaultdict(list)
    for line in text.splitlines():
        f = line.split("\t")
        if len(f) < 11 or not f[1].isdigit() or len(f[1]) != 4:
            continue
        try:
            lat, lon = float(f[9]), float(f[10])
        except ValueError:
            continue
        if not (-45 < lat < -9 and 112 < lon < 155):   # mainland and Tasmania bounding box
            continue
        acc[f[1]].append((lat, lon))
    pts = {pc: [round(sum(a for a, _ in v) / len(v), 2), round(sum(b for _, b in v) / len(v), 2)] for pc, v in sorted(acc.items())}
    return {"generated": datetime.now(timezone.utc).date().isoformat(), "source": "GeoNames postal codes (AU)",
            "licence": "CC BY 4.0", "url": "https://www.geonames.org/", "p": pts}

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--out", default="site"); a = ap.parse_args()
    req = urllib.request.Request(URL, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = build(r.read())
    if len(data["p"]) < 1000:
        sys.exit(f"Only {len(data['p'])} postcodes parsed; not writing.")
    os.makedirs(os.path.join(a.out, "data"), exist_ok=True)
    path = os.path.join(a.out, "data", "postcodes.json")
    with open(path, "w") as fh:
        json.dump(data, fh, separators=(",", ":"))
    print(f"Wrote {len(data['p'])} postcodes to {path} ({os.path.getsize(path):,} bytes)")

if __name__ == "__main__":
    main()
