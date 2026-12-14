#!/usr/bin/env python3
"""Convert an official ANZCTR (or WHO ICTRP) XML export into site/data/anzctr.json.

ANZCTR has no public API and blocks automated access, so we use its own
"download results as XML" feature. A maintainer exports from
https://www.anzctr.org.au/TrialSearch.aspx (Recruiting, Australia, Cancer),
drops the .zip or .xml into data/raw/, and this script (run by CI) converts it.

Usage: python3 scripts/anzctr_import.py data/raw/<export>.zip [--snapshot=YYYY-MM-DD] [--out=path.json]
Prints a coverage report (records parsed, kept, and dropped by reason) and stores it in the JSON.
The parser matches tag names case-insensitively and tries several known names,
so minor schema differences don't break it. Unknown structures fail loudly.
"""
import json, re, sys, zipfile, datetime, pathlib
import xml.etree.ElementTree as ET

OUT = pathlib.Path(__file__).resolve().parent.parent / "site" / "data" / "anzctr.json"
CANCER_RE = re.compile(r"cancer|carcinoma|tumou?r|neoplasm|lymphoma|leuka?emia|myeloma|melanoma|sarcoma|glioma|glioblastoma|mesothelioma|oncolog|metasta", re.I)
STATE_MAP = {"new south wales": "NSW", "victoria": "VIC", "queensland": "QLD", "western australia": "WA",
             "south australia": "SA", "tasmania": "TAS", "australian capital territory": "ACT", "northern territory": "NT"}


def local(tag):
    return tag.rsplit("}", 1)[-1].lower()


def find_all(el, *names):
    names = {n.lower() for n in names}
    return [e for e in el.iter() if local(e.tag) in names]


def text(el, *names):
    for e in find_all(el, *names):
        if e.text and e.text.strip():
            return re.sub(r"\s+", " ", e.text).strip()
    return ""


def texts(el, *names):
    return [re.sub(r"\s+", " ", e.text).strip() for e in find_all(el, *names) if e.text and e.text.strip()]


def raw_text(el, *names):
    for e in find_all(el, *names):
        if e.text and e.text.strip():
            return e.text.strip()
    return ""


def postcode_state(pc):
    m = re.match(r"\s*(\d{4})", pc or "")
    if not m:
        return ""
    n = int(m.group(1))
    if 200 <= n <= 299 or 2600 <= n <= 2618 or 2900 <= n <= 2920: return "ACT"
    if 800 <= n <= 999: return "NT"
    if 1000 <= n <= 2999: return "NSW"
    if 3000 <= n <= 3999 or 8000 <= n <= 8999: return "VIC"
    if 4000 <= n <= 4999 or 9000 <= n <= 9999: return "QLD"
    if 5000 <= n <= 5999: return "SA"
    if 6000 <= n <= 6999: return "WA"
    if 7000 <= n <= 7999: return "TAS"
    return ""


def norm_state(s):
    s = (s or "").strip()
    return s.upper() if s.upper() in STATE_MAP.values() else STATE_MAP.get(s.lower(), "")


# ANZCTR recruitment status wording -> the ClinicalTrials.gov enum the site uses.
# Anything not listed stays UNKNOWN rather than being guessed.
STATUS_MAP = {
    "not yet recruiting": "NOT_YET_RECRUITING",
    "recruiting": "RECRUITING",
    "active, not recruiting": "ACTIVE_NOT_RECRUITING",
    "enrolling by invitation": "ENROLLING_BY_INVITATION",
    "suspended": "SUSPENDED",
    "withdrawn": "WITHDRAWN",
    "stopped early": "TERMINATED",
    "terminated": "TERMINATED",
    "completed": "COMPLETED",
    "closed: follow-up complete": "COMPLETED",
    "closed: follow-up continuing": "ACTIVE_NOT_RECRUITING",
}


def norm_status(s):
    s = re.sub(r"\s+", " ", (s or "").strip().lower())
    return STATUS_MAP.get(s, "UNKNOWN")


def norm_actrn(x):
    """ACTRN12699000001p -> ACTRN12699000001. The trailing p (prospective) is not part of the ID other registries cite."""
    x = (x or "").strip()
    m = re.fullmatch(r"(?i)(ACTRN)?(\d{8,14})p?", x)
    if not m or (not m.group(1) and len(m.group(2)) != 14):
        return x
    return "ACTRN" + m.group(2)


def norm_phase(s):
    s = (s or "").lower()
    out = []
    for n, code in (("1", "PHASE1"), ("2", "PHASE2"), ("3", "PHASE3"), ("4", "PHASE4")):
        if re.search(r"phase\s*" + n + r"\b|phase\s*[0-9/ ]*" + n, s):
            out.append(code)
    if not out and ("not applicable" in s or s.strip() in ("n/a", "na")):
        out = ["NA"]
    return out


def age_str(val, unit):
    if not val or val.lower().startswith("no limit") or val in ("0",):
        return None
    return f"{val} {unit or 'Years'}".strip()


def parse_anzctr_trial(t):
    actrn = norm_actrn(text(t, "actrnumber", "actrn") or (t.get("requestNumber") or ""))
    hospitals = texts(t, "hospital")
    postcodes = texts(t, "postcode")
    states = [norm_state(x) for s in texts(t, "recruitmentstate") for x in re.split(r"[,;]", s)]
    sites = []
    for i, h in enumerate(hospitals):
        name, _, city = h.partition(" - ")
        pc = postcodes[i] if i < len(postcodes) else ""
        sites.append({"facility": name.strip(), "city": city.strip() or (pc.partition(" - ")[2].strip()),
                      "state": postcode_state(pc), "status": None, "contacts": []})
    if not sites:
        for pc in postcodes:
            sites.append({"facility": "", "city": pc.partition(" - ")[2].strip(), "state": postcode_state(pc), "status": None, "contacts": []})
    for st in states:
        if st and not any(s["state"] == st for s in sites):
            sites.append({"facility": "", "city": "", "state": st, "status": None, "contacts": []})
    contacts = []
    for c in find_all(t, "contact"):
        ctype = text(c, "type").lower()
        if ctype and "public" not in ctype and "recruitment" not in ctype:
            continue
        email, phone = text(c, "email"), text(c, "phone")
        if email or phone:
            contacts.append({"name": " ".join(x for x in (text(c, "title"), text(c, "name")) if x), "email": email,
                             "phone": phone, "country": text(c, "country")})
    inter = texts(t, "interventions", "intervention")
    codes = texts(t, "interventioncode")
    return {
        "source": "ANZCTR", "id": actrn,
        "secondaryIds": [x for x in texts(t, "secondaryid") if x],
        # ANZCTR's public title is written for the public; the scientific title is kept as the official title.
        "title": text(t, "studytitle", "publictitle") or text(t, "scientifictitle"),
        "officialTitle": text(t, "scientifictitle") or text(t, "studytitle", "publictitle"),
        "acronym": text(t, "trialacronym"),
        "status": norm_status(text(t, "recruitmentstatus")),
        "statusText": text(t, "recruitmentstatus"),
        "updated": None,
        "started": text(t, "actualstartdate", "anticipatedstartdate"),
        "phases": norm_phase(text(t, "phase")),
        "summary": text(t, "summary", "briefsummary") or text(t, "studytitle"),
        "conditions": texts(t, "healthcondition") + texts(t, "conditioncode2"),
        "conditionCategory": " ".join(texts(t, "conditioncode1")),
        "interventions": [{"name": (inter[0][:160] if inter else ""), "type": "OTHER", "codes": codes}] if inter or codes else [],
        "criteria": "Inclusion criteria:\n" + raw_text(t, "inclusivecriteria") + "\n\nExclusion criteria:\n" + raw_text(t, "exclusivecriteria"),
        "minAge": age_str(text(t, "inclusiveminage"), text(t, "inclusiveminagetype")),
        "maxAge": age_str(text(t, "inclusivemaxage"), text(t, "inclusivemaxagetype")),
        "sex": text(t, "inclusivegender"),
        "sponsor": text(t, "primarysponsorname"), "sponsorType": text(t, "primarysponsortype"),
        "contacts": contacts, "au": sites,
    }


def parse_ictrp_trial(t):
    tid = norm_actrn(text(t, "TrialID"))
    countries = text(t, "Countries")
    return {
        "source": "ANZCTR", "id": tid, "secondaryIds": texts(t, "Secondary_IDs", "SecondaryID"),
        "title": text(t, "Public_title") or text(t, "Scientific_title"), "acronym": text(t, "Acronym"),
        "officialTitle": text(t, "Scientific_title") or text(t, "Public_title"),
        "status": norm_status(text(t, "Recruitment_Status")), "statusText": text(t, "Recruitment_Status"), "updated": text(t, "Last_Refreshed_on", "Last_updated") or None,
        "started": text(t, "Date_enrollement", "Date_enrolment"), "phases": norm_phase(text(t, "Phase")),
        "summary": text(t, "Public_title"), "conditions": texts(t, "Condition"), "conditionCategory": "",
        "interventions": [{"name": text(t, "Intervention")[:160], "type": "OTHER", "codes": []}] if text(t, "Intervention") else [],
        "criteria": "Inclusion criteria:\n" + raw_text(t, "Inclusion_Criteria") + "\n\nExclusion criteria:\n" + raw_text(t, "Exclusion_Criteria"),
        "minAge": text(t, "Inclusion_agemin") or None, "maxAge": text(t, "Inclusion_agemax") or None,
        "sex": text(t, "Inclusion_gender"), "sponsor": text(t, "Primary_sponsor"), "sponsorType": "",
        "contacts": [{"name": " ".join(filter(None, [text(t, "Contact_Firstname"), text(t, "Contact_Lastname")])),
                      "email": text(t, "Contact_Email"), "phone": text(t, "Contact_Tel"), "country": ""}] if text(t, "Contact_Email") or text(t, "Contact_Tel") else [],
        "au": [{"facility": "", "city": "", "state": "", "status": None, "contacts": []}] if "australia" in countries.lower() else [],
    }


def load_roots(path):
    p = pathlib.Path(path)
    if p.suffix.lower() == ".zip":
        with zipfile.ZipFile(p) as z:
            for n in z.namelist():
                if n.lower().endswith(".xml"):
                    yield ET.fromstring(z.read(n))
    else:
        yield ET.parse(p).getroot()


def parse(paths):
    trials = []
    for path in paths:
        for root in load_roots(path):
            anz = [e for e in root.iter() if local(e.tag) == "anzctr_trial"]
            ict = [e for e in root.iter() if local(e.tag) == "trial" and find_all(e, "TrialID")]
            if anz:
                trials += [parse_anzctr_trial(t) for t in anz]
            elif ict:
                trials += [parse_ictrp_trial(t) for t in ict if text(t, "TrialID").upper().startswith("ACTRN")]
            elif local(root.tag) == "anzctr_trial":
                trials.append(parse_anzctr_trial(root))
            else:
                sys.exit(f"Unrecognised XML structure in {path} (root <{local(root.tag)}>). Expected ANZCTR_Trial or ICTRP Trial records.")
    return trials


# Kept: open or possibly-open statuses. Closed records are dropped; UNKNOWN is kept so it can be shown as "needs checking".
KEEP_STATUS = ("RECRUITING", "NOT_YET_RECRUITING", "UNKNOWN")


def select(trials):
    """Filter parsed records. Returns (kept, coverage report)."""
    keep, seen = [], set()
    dropped = {"no_id": 0, "duplicate": 0, "not_cancer": 0, "not_open_status": 0, "no_australian_site": 0}
    statuses = {}
    for t in trials:
        if not t["id"]:
            dropped["no_id"] += 1; continue
        if t["id"] in seen:
            dropped["duplicate"] += 1; continue
        if not CANCER_RE.search(" ".join([t["title"], t.get("officialTitle") or "", t["conditionCategory"], " ".join(t["conditions"])])):
            dropped["not_cancer"] += 1; continue
        if t["status"] not in KEEP_STATUS:
            dropped["not_open_status"] += 1; continue
        if not t["au"]:
            dropped["no_australian_site"] += 1; continue
        seen.add(t["id"])
        t.pop("conditionCategory", None)
        statuses[t["status"]] = statuses.get(t["status"], 0) + 1
        keep.append(t)
    sites = [s for t in keep for s in t["au"]]
    report = {"parsed": len(trials), "kept": len(keep), "dropped": dropped, "keptByStatus": statuses,
              "sites": len(sites), "sitesWithoutState": sum(1 for s in sites if not s["state"]),
              "withScientificTitle": sum(1 for t in keep if t.get("officialTitle") and t["officialTitle"] != t["title"]),
              "withSecondaryIds": sum(1 for t in keep if t["secondaryIds"])}
    return keep, report


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    snap = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--snapshot=")), None)
    out = pathlib.Path(next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--out=")), OUT))
    if not args:
        sys.exit(__doc__)
    keep, report = select(parse(args))
    snapshot = snap or datetime.date.fromtimestamp(max(pathlib.Path(a).stat().st_mtime for a in args)).isoformat()
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"source": "ANZCTR export", "snapshot": snapshot, "count": len(keep), "coverage": report, "trials": keep},
                              ensure_ascii=False, separators=(",", ":")))
    print(f"Parsed {report['parsed']} records; kept {report['kept']} cancer trials with Australian sites -> {out} (snapshot {snapshot})")
    print("Coverage: " + json.dumps(report))


if __name__ == "__main__":
    main()
