"""Unit tests for scripts/anzctr_import.py. Synthetic XML only: no real trials.
Run: python3 -m unittest discover -s tests/python
"""
import importlib.util, json, pathlib, tempfile, unittest, subprocess, sys
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("anzctr_import", ROOT / "scripts" / "anzctr_import.py")
imp = importlib.util.module_from_spec(spec); spec.loader.exec_module(imp)

def trial(n, status, cond="Bowel cancer", hospital="Test Hospital - Sydney", postcode="2000 - Sydney", sci="", extra=""):
    return f"""<ANZCTR_Trial requestNumber="{n}"><actrnumber>ACTRN126990000{n:02d}p</actrnumber>
      <trial_identification><studytitle>TEST public title {n}</studytitle>{f'<scientifictitle>{sci}</scientifictitle>' if sci else ''}{extra}</trial_identification>
      <conditions><healthcondition>{cond}</healthcondition></conditions>
      <recruitment><recruitmentstatus>{status}</recruitmentstatus>{f'<hospital>{hospital}</hospital>' if hospital else ''}{f'<postcode>{postcode}</postcode>' if postcode else ''}</recruitment>
    </ANZCTR_Trial>"""

class StatusMapping(unittest.TestCase):
    def test_exact_wording(self):
        cases = {"Recruiting": "RECRUITING", "Not yet recruiting": "NOT_YET_RECRUITING", "Active, not recruiting": "ACTIVE_NOT_RECRUITING",
                 "Stopped early": "TERMINATED", "Withdrawn": "WITHDRAWN", "Suspended": "SUSPENDED", "Completed": "COMPLETED",
                 "Closed: follow-up complete": "COMPLETED", "Closed: follow-up continuing": "ACTIVE_NOT_RECRUITING",
                 "Enrolling by invitation": "ENROLLING_BY_INVITATION", "": "UNKNOWN", "Something new": "UNKNOWN"}
        for raw, want in cases.items():
            self.assertEqual(imp.norm_status(raw), want, raw)

    def test_actrn_normalised(self):
        self.assertEqual(imp.norm_actrn("ACTRN12699000001p"), "ACTRN12699000001")
        self.assertEqual(imp.norm_actrn("12699000001"), "12699000001")  # not 14 digits: left alone
        self.assertEqual(imp.norm_actrn("12699000000001"), "ACTRN12699000000001")

class Coverage(unittest.TestCase):
    def parse(self, body):
        root = ET.fromstring(f"<ANZCTR_Trials>{body}</ANZCTR_Trials>")
        return [imp.parse_anzctr_trial(t) for t in root.iter("ANZCTR_Trial")]

    def test_keeps_open_and_unknown_drops_closed_and_reports(self):
        recs = self.parse(trial(1, "Recruiting", sci="A randomised phase 2 trial of TEST-drug in colorectal adenocarcinoma")
                          + trial(2, "Not yet recruiting") + trial(3, "Something unexpected") + trial(4, "Active, not recruiting")
                          + trial(5, "Stopped early") + trial(6, "Recruiting", cond="Asthma") + trial(7, "Recruiting", hospital="", postcode=""))
        keep, rep = imp.select(recs)
        ids = [t["id"] for t in keep]
        self.assertEqual(ids, ["ACTRN12699000001", "ACTRN12699000002", "ACTRN12699000003"])
        self.assertEqual(rep["dropped"]["not_open_status"], 2)
        self.assertEqual(rep["dropped"]["not_cancer"], 1)
        self.assertEqual(rep["dropped"]["no_australian_site"], 1)
        self.assertEqual(rep["keptByStatus"], {"RECRUITING": 1, "NOT_YET_RECRUITING": 1, "UNKNOWN": 1})
        self.assertEqual(keep[2]["statusText"], "Something unexpected")

    def test_scientific_title_and_sites(self):
        keep, rep = imp.select(self.parse(trial(1, "Recruiting", sci="A randomised trial of TEST-drug")
                                          + trial(2, "Recruiting", hospital="Test Hospital - Somewhere", postcode="")))
        self.assertEqual(keep[0]["title"], "TEST public title 1")
        self.assertEqual(keep[0]["officialTitle"], "A randomised trial of TEST-drug")
        self.assertEqual(keep[0]["au"][0]["state"], "NSW")
        self.assertEqual(keep[1]["au"][0]["state"], "")          # no postcode: state unknown, never guessed
        self.assertEqual(rep["sitesWithoutState"], 1)
        self.assertTrue(all(s["status"] is None for t in keep for s in t["au"]))  # ANZCTR has no site-level status

    def test_fixture_file_end_to_end(self):
        with tempfile.TemporaryDirectory() as d:
            out = pathlib.Path(d) / "anz.json"
            subprocess.run([sys.executable, str(ROOT / "scripts" / "anzctr_import.py"), str(ROOT / "tests" / "fixtures" / "anzctr_sample.xml"),
                            "--snapshot=2026-11-30", f"--out={out}"], check=True, capture_output=True)
            j = json.loads(out.read_text())
        self.assertEqual(j["snapshot"], "2026-11-30")
        self.assertEqual([t["id"] for t in j["trials"]], ["ACTRN12699000001", "ACTRN12699000002"])
        self.assertEqual(j["coverage"]["parsed"], 4)
        self.assertIn("NCT00000002", j["trials"][1]["secondaryIds"])

if __name__ == "__main__":
    unittest.main()
