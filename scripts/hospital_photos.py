#!/usr/bin/env python3
"""Collect freely licensed hospital photos for the result cards, at build time.

Why build time: the site shows a photo of each recruiting hospital so patients can
recognise where a study runs. Looking photos up in the visitor's browser would send
hospital names (and so a hint about their cancer search) to Wikipedia. This script
does the lookup once, in CI, and writes same-origin files:

  site/data/hospital-photos.json   {"generated": ..., "photos": {key: {src, credit, page}}}
  site/img/hospitals/<slug>.jpg    640px thumbnails

Only Wikimedia Commons files under a free licence (CC0, public domain, CC BY, CC BY-SA)
are used, with the author and licence kept for the on-card credit. Any failure leaves
the site working: cards fall back to a plain gradient.

Usage: python3 scripts/hospital_photos.py [--limit 300] [--out site]
"""
import argparse, html, json, os, re, sys, time, urllib.parse, urllib.request
from datetime import datetime, timezone

UA = "TrialwiseBuild/1.0 (open-source static site; https://github.com/theRepublicus/trialwise)"
CTGOV = "https://clinicaltrials.gov/api/v2/studies"
WIKI = "https://en.wikipedia.org/w/api.php"
COMMONS = "https://commons.wikimedia.org/w/api.php"
HOSP = re.compile(r"hospital|cancer|oncology|medical|health|clinic|centre|center|institute|infirmary|haematology|radiation|lifehouse", re.I)
GENERIC = re.compile(r"^(research site|site|investigational site|study site|clinical site|local institution)\b", re.I)
STOP = re.compile(r"hospital|centre|center|health|cancer|medical|institute|clinical|research|private|public|service|services|the")
FREE = re.compile(r"^(cc0|public domain|pd|cc by(-sa)?( \d\.\d)?)", re.I)


def key(name):
    """Must match photoKey() in site/index.html."""
    s = name.lower().replace("&", " and ")
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def get(url, params, pause=0.25):
    time.sleep(pause)
    req = urllib.request.Request(url + "?" + urllib.parse.urlencode(params), headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def facilities(limit):
    """Australian sites of recruiting or soon-recruiting cancer studies, most common first."""
    seen = {}
    token = None
    for _ in range(6):
        params = {"query.cond": "cancer", "query.locn": "Australia", "filter.overallStatus": "RECRUITING,NOT_YET_RECRUITING",
                  "fields": "protocolSection.contactsLocationsModule.locations", "pageSize": 1000}
        if token:
            params["pageToken"] = token
        j = get(CTGOV, params)
        for st in j.get("studies", []):
            for loc in st.get("protocolSection", {}).get("contactsLocationsModule", {}).get("locations", []) or []:
                f = (loc.get("facility") or "").strip()
                if loc.get("country") != "Australia" or not f or GENERIC.search(f):
                    continue
                k = key(f)
                n, name, city = seen.get(k, (0, f, ""))
                seen[k] = (n + 1, name, city or loc.get("city") or "")
        token = j.get("nextPageToken")
        if not token:
            break
    ranked = sorted(seen.items(), key=lambda kv: -kv[1][0])
    return [(k, v[1], v[2]) for k, v in ranked[:limit]]


def find_photo(name, city):
    q = {"action": "query", "format": "json", "generator": "search", "gsrnamespace": 0, "gsrlimit": 4,
         "gsrsearch": f"{name} {city}".strip(), "prop": "pageimages|description", "piprop": "name"}
    pages = sorted(get(WIKI, q).get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 99))
    words = [w for w in re.split(r"\W+", name.lower()) if len(w) > 3 and not STOP.fullmatch(w)]
    for pg in pages:
        title = pg.get("title", "")
        if not pg.get("pageimage") or not HOSP.search(title + " " + pg.get("description", "")):
            continue
        if words and not any(w in title.lower() for w in words):
            continue
        info = get(COMMONS, {"action": "query", "format": "json", "titles": "File:" + pg["pageimage"], "prop": "imageinfo",
                              "iiprop": "url|extmetadata", "iiurlwidth": 640}).get("query", {}).get("pages", {})
        ii = next(iter(info.values()), {}).get("imageinfo", [{}])[0]
        meta = ii.get("extmetadata", {})
        lic = (meta.get("LicenseShortName", {}).get("value") or "").strip()
        if not ii.get("thumburl") or not FREE.match(lic):
            continue  # not on Commons, or not freely licensed (e.g. fair-use logos)
        artist = re.sub(r"<[^>]+>", "", html.unescape(meta.get("Artist", {}).get("value") or "")).strip() or "Unknown author"
        return {"thumb": ii["thumburl"], "credit": f"{artist[:60]}, {lic}", "page": ii.get("descriptionurl"), "article": title}
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=300)
    ap.add_argument("--out", default="site")
    a = ap.parse_args()
    img_dir = os.path.join(a.out, "img", "hospitals")
    os.makedirs(img_dir, exist_ok=True)
    os.makedirs(os.path.join(a.out, "data"), exist_ok=True)
    photos, tried = {}, 0
    for k, name, city in facilities(a.limit):
        tried += 1
        try:
            ph = find_photo(name, city)
        except Exception as e:  # one bad lookup shouldn't stop the rest
            print(f"skip {name}: {e}", file=sys.stderr)
            continue
        if not ph:
            continue
        slug = re.sub(r"\s+", "-", k)[:80] + ".jpg"
        try:
            req = urllib.request.Request(ph["thumb"], headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=30) as r, open(os.path.join(img_dir, slug), "wb") as out:
                out.write(r.read())
            time.sleep(0.25)
        except Exception as e:
            print(f"download failed {name}: {e}", file=sys.stderr)
            continue
        photos[k] = {"src": f"img/hospitals/{slug}", "credit": ph["credit"], "page": ph["page"], "facility": name}
    with open(os.path.join(a.out, "data", "hospital-photos.json"), "w") as f:
        json.dump({"generated": datetime.now(timezone.utc).isoformat(timespec="seconds"), "checked": tried, "photos": photos}, f, indent=1)
    print(f"{len(photos)} free-licence photos for {tried} Australian trial sites")


if __name__ == "__main__":
    main()
