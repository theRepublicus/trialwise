#!/usr/bin/env python3
"""Convert an official ANZCTR (or WHO ICTRP) XML export into site/data/anzctr.json.

ANZCTR has no public API and blocks automated access, so we use its own
"download results as XML" feature. A maintainer exports from
https://www.anzctr.org.au/TrialSearch.aspx (Recruiting, Australia, Cancer),
drops the .zip or .xml into data/raw/, and this script (run by CI) converts it.

Usage: python3 scripts/anzctr_import.py data/raw/<export>.zip [--snapshot YYYY-MM-DD]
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


def norm_status(s):
    s = (s or "").lower()
    if "not yet" in s: return "NOT_YET_RECRUITING"
    if "recruiting" in s and "not" not in s and "no longer" not in s: return "RECRUITING"
    if "suspend" in s: return "SUSPENDED"
    if "complete" in s or "closed" in s or "stopped" in s or "withdrawn" in s: return "COMPLETED"
    return s.upper().replace(" ", "_") or "UNKNOWN"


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
    actrn = text(t, "actrnumber", "actrn") or (t.get("requestNumber") or "")
    actrn = actrn if actrn.upper().startswith("ACTRN") else ("ACTRN" + actrn if re.fullmatch(r"\d{14}", actrn) else actrn)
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
        "title": text(t, "studytitle", "publictitle") or text(t, "scientifictitle"),
        "acronym": text(t, "trialacronym"),
        "status": norm_status(text(t, "recruitmentstatus")),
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
    tid = text(t, "TrialID")
    countries = text(t, "Countries")
    return {
        "source": "ANZCTR", "id": tid, "secondaryIds": texts(t, "Secondary_IDs", "SecondaryID"),
        "title": text(t, "Public_title") or text(t, "Scientific_title"), "acronym": text(t, "Acronym"),
        "status": norm_status(text(t, "Recruitment_Status")), "updated": text(t, "Last_Refreshed_on", "Last_updated") or None,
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


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    snap = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--snapshot=")), None)
    if not args:
        sys.exit(__doc__)
    trials = parse(args)
    keep, seen = [], set()
    for t in trials:
        if not t["id"] or t["id"] in seen:
            continue
        is_cancer = CANCER_RE.search(" ".join([t["title"], t["conditionCategory"], " ".join(t["conditions"])]))
        if not is_cancer or t["status"] not in ("RECRUITING", "NOT_YET_RECRUITING") or not t["au"]:
            continue
        seen.add(t["id"])
        t.pop("conditionCategory", None)
        keep.append(t)
    snapshot = snap or datetime.date.fromtimestamp(max(pathlib.Path(a).stat().st_mtime for a in args)).isoformat()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"source": "ANZCTR export", "snapshot": snapshot, "count": len(keep), "trials": keep},
                              ensure_ascii=False, separators=(",", ":")))
    print(f"Parsed {len(trials)} records; kept {len(keep)} recruiting cancer trials with Australian sites -> {OUT} (snapshot {snapshot})")


if __name__ == "__main__":
    main()
