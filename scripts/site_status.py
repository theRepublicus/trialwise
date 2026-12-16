#!/usr/bin/env python3
"""Convert the site confirmation sheet (data/site-status.csv) into site/data/site-status.json.

One row per study site that someone has confirmed with the site or sponsor:
  trial_id      NCT or ACTRN number of the study
  facility      site name as the registry lists it (used to match the registry site)
  city, state   as the registry lists them; state as NSW, VIC, QLD, WA, SA, TAS, ACT, NT
  status        recruiting | not_yet | paused | closed
  source        site | sponsor            (who confirmed it)
  method        phone | email | sponsor_list
  confirmed_at  YYYY-MM-DD, the day it was confirmed (not in the future)
  notes         optional, shown to people (e.g. "Referral from your oncologist needed")

Rows that fail a check are dropped and reported; CI fails if any row is invalid, so a typo
never silently publishes a wrong status. The site ignores confirmations older than 60 days.
Usage: python3 scripts/site_status.py [data/site-status.csv] [--out=path.json] [--today=YYYY-MM-DD]
"""
import csv, datetime, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "data" / "site-status.json"
STATUSES = {"recruiting", "not_yet", "paused", "closed"}
SOURCES = {"site", "sponsor"}
METHODS = {"phone", "email", "sponsor_list"}
STATES = {"NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"}
ID_RE = re.compile(r"^(NCT\d{8}|ACTRN\d{14})$")


def norm(x):
    return re.sub(r"\s+", " ", (x or "").strip())


def check_row(row, today):
    r = {k: norm(row.get(k)) for k in ["trial_id", "facility", "city", "state", "status", "source", "method", "confirmed_at", "notes"]}
    r["trial_id"] = r["trial_id"].upper().replace(" ", "")
    r["state"] = r["state"].upper()
    r["status"], r["source"], r["method"] = r["status"].lower(), r["source"].lower(), r["method"].lower()
    errs = []
    if not ID_RE.match(r["trial_id"]): errs.append("trial_id must be NCT######## or ACTRN##############")
    if not r["facility"]: errs.append("facility is required")
    if r["state"] not in STATES: errs.append("state must be one of " + ", ".join(sorted(STATES)))
    if r["status"] not in STATUSES: errs.append("status must be one of " + ", ".join(sorted(STATUSES)))
    if r["source"] not in SOURCES: errs.append("source must be site or sponsor")
    if r["method"] not in METHODS: errs.append("method must be phone, email or sponsor_list")
    try:
        d = datetime.date.fromisoformat(r["confirmed_at"])
        if d > today: errs.append("confirmed_at is in the future")
    except ValueError:
        errs.append("confirmed_at must be YYYY-MM-DD")
    return r, errs


def convert(src, today):
    rows, bad, seen = [], [], {}
    with open(src, newline="", encoding="utf-8-sig") as f:
        for n, row in enumerate(csv.DictReader(f), start=2):
            if not any((v or "").strip() for v in row.values()):
                continue
            r, errs = check_row(row, today)
            if errs:
                bad.append({"line": n, "errors": errs}); continue
            key = (r["trial_id"], r["facility"].lower(), r["city"].lower(), r["state"])
            if key in seen:  # the newest confirmation for a site wins
                if r["confirmed_at"] <= seen[key]["confirmedAt"]: continue
                rows.remove(seen[key])
            rec = {"trialId": r["trial_id"], "facility": r["facility"], "city": r["city"], "state": r["state"],
                   "status": r["status"], "source": r["source"], "method": r["method"], "confirmedAt": r["confirmed_at"]}
            if r["notes"]: rec["notes"] = r["notes"]
            seen[key] = rec; rows.append(rec)
    return {"generated": today.isoformat(), "maxAgeDays": 60, "sites": rows}, bad


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    opts = dict(a[2:].split("=", 1) for a in argv if a.startswith("--") and "=" in a)
    src = pathlib.Path(args[0]) if args else ROOT / "data" / "site-status.csv"
    out = pathlib.Path(opts.get("out", OUT))
    today = datetime.date.fromisoformat(opts["today"]) if "today" in opts else datetime.date.today()
    data, bad = convert(src, today)
    for b in bad:
        print(f"line {b['line']}: " + "; ".join(b["errors"]), file=sys.stderr)
    print(f"site-status: {len(data['sites'])} confirmations kept, {len(bad)} rows rejected")
    if bad:
        return 1
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
