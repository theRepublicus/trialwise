import sqlite3
import unittest
from scripts.au_registry import SCHEMA as BASE
from scripts.merge_anzctr import SCHEMA, ncts


class MergeTest(unittest.TestCase):
    def test_identifiers(self):
        self.assertEqual(ncts('NCT12345678 NCT 1234-5678 NCTR90 NCT123456789'), {('1234','5678')})

    def test_only_one_to_one_dual_evidence_groups(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.executescript(BASE+SCHEMA)
        db.execute("INSERT INTO study(id,title,source_url) VALUES('n','t','url')")
        db.execute("INSERT INTO anz_trial(actrn) VALUES('a'),('b')")
        db.execute("INSERT INTO review_pair VALUES('a','n',1,0)")
        count = lambda: db.execute('SELECT count(*) FROM provisional_index').fetchone()[0]
        self.assertEqual(count(),3)
        db.execute("UPDATE review_pair SET exact_title=1")
        self.assertEqual(count(),2)
        db.execute("INSERT INTO review_pair VALUES('b','n',0,1)")
        self.assertEqual(count(),3)
