import unittest
import sqlite3
from scripts.au_registry import SCHEMA
from scripts.merge_anzctr import SCHEMA as MERGE
from scripts.au_explorer import state,label
from scripts.refresh_au import changes


class CheckRefresh(unittest.TestCase):
    def test_normalisation(self):
        self.assertEqual(state('NEW South Wales (nsw)'), 'NSW')
        self.assertEqual(state('Washington'), '')
        self.assertEqual(label('Research Site'), 'Site unnamed')
        self.assertEqual(label('Call 123456789'), 'Name withheld')

    def snapshot(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.executescript(SCHEMA+MERGE)
        db.execute("INSERT INTO study(id,title,source_url,overall_status) VALUES('n','title','url','RECRUITING')")
        db.execute("INSERT INTO au_location VALUES('n',1,'A','Sydney','NSW','2000','RECRUITING')")
        return db

    def test_changes(self):
        old,new = self.snapshot(),self.snapshot()
        new.execute("UPDATE au_location SET source_position=2,state='New South Wales'")
        self.assertFalse(changes(old,new)['site_records_changed'])
        new.execute("UPDATE au_location SET registry_site_status='COMPLETED'")
        new.execute("UPDATE study SET overall_status='COMPLETED'")
        delta = changes(old,new)
        self.assertEqual(delta['site_records_changed'],['n'])
        self.assertEqual(delta['status_changes'],[['n','RECRUITING','COMPLETED']])
