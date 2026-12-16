"""Unit tests for scripts/site_status.py. Synthetic rows only: no real confirmations.
Run: python3 -m unittest discover -s tests/python
"""
import datetime, importlib.util, json, pathlib, tempfile, unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("site_status", ROOT / "scripts" / "site_status.py")
ss = importlib.util.module_from_spec(spec); spec.loader.exec_module(ss)
HEAD = "trial_id,facility,city,state,status,source,method,confirmed_at,notes\n"
TODAY = datetime.date(2026, 12, 16)


def run(body):
    with tempfile.TemporaryDirectory() as d:
        p = pathlib.Path(d) / "s.csv"; p.write_text(HEAD + body)
        return ss.convert(p, TODAY)


class SiteStatus(unittest.TestCase):
    def test_valid_row(self):
        data, bad = run("nct00000001,Test Hospital,Sydney,nsw,Recruiting,site,phone,2026-12-03,Referral needed\n")
        self.assertEqual(bad, [])
        self.assertEqual(data["sites"], [{"trialId": "NCT00000001", "facility": "Test Hospital", "city": "Sydney", "state": "NSW",
                                          "status": "recruiting", "source": "site", "method": "phone", "confirmedAt": "2026-12-03",
                                          "notes": "Referral needed"}])
        self.assertEqual(data["maxAgeDays"], 60)

    def test_rejects_bad_rows(self):
        data, bad = run("XYZ,Test,Sydney,NSW,open,site,phone,2026-12-03,\n"
                        "NCT00000001,,Sydney,Victoria,recruiting,someone,fax,2027-01-01,\n"
                        "NCT00000001,Test,Sydney,NSW,recruiting,site,phone,3/12/2026,\n")
        self.assertEqual(data["sites"], [])
        self.assertEqual([b["line"] for b in bad], [2, 3, 4])
        self.assertTrue(any("future" in e for e in bad[1]["errors"]))

    def test_newest_confirmation_wins(self):
        data, bad = run("NCT00000001,Test Hospital,Sydney,NSW,recruiting,site,phone,2026-11-01,\n"
                        "NCT00000001,test hospital,sydney,NSW,closed,site,email,2026-12-01,\n"
                        "NCT00000001,Test Hospital,Sydney,NSW,recruiting,site,phone,2026-10-01,\n")
        self.assertEqual(bad, [])
        self.assertEqual([(s["status"], s["confirmedAt"]) for s in data["sites"]], [("closed", "2026-12-01")])

    def test_blank_lines_and_empty_sheet(self):
        data, bad = run("\n,,,,,,,,\n")
        self.assertEqual((data["sites"], bad), ([], []))

    def test_cli_fails_on_invalid(self):
        with tempfile.TemporaryDirectory() as d:
            p = pathlib.Path(d) / "s.csv"; p.write_text(HEAD + "bad,,,,,,,,\n")
            out = pathlib.Path(d) / "o.json"
            self.assertEqual(ss.main([str(p), f"--out={out}", "--today=2026-12-16"]), 1)
            self.assertFalse(out.exists())
            p.write_text(HEAD)
            self.assertEqual(ss.main([str(p), f"--out={out}", "--today=2026-12-16"]), 0)
            self.assertEqual(json.loads(out.read_text())["sites"], [])


if __name__ == "__main__":
    unittest.main()
