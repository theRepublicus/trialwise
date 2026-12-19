import sqlite3
import unittest
from scripts.au_registry import SCHEMA, ingest


class AustralianRegistryTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.executescript(SCHEMA)

    def add(self, overall='RECRUITING'):
        ingest(self.db, {'protocolSection': {
            'identificationModule': {'nctId':'NCT00000001','briefTitle':'Example'},
            'statusModule': {'overallStatus':overall},
            'contactsLocationsModule': {'locations': [
                {'country':'Australia', 'zip':'0800'},
                {'country':'United States','status':'RECRUITING'},
                {'country':'Australia','status':'COMPLETED'},
                {'country':'Australia','status':'RECRUITING','contacts':[{'name':'excluded'}]}
            ]}}})

    def test_location_scope(self):
        self.add()
        self.assertEqual(self.db.execute('SELECT count(*) FROM au_location').fetchone()[0], 3)
        self.assertEqual(self.db.execute('SELECT postcode,registry_site_status FROM au_location WHERE source_position=0').fetchone(), ('0800',None))
        self.assertEqual(self.db.execute('SELECT source_position,hospital_availability FROM recruiting_candidates').fetchall(), [(3,'UNCONFIRMED')])
        self.assertNotIn('excluded', ''.join(self.db.iterdump()))

    def test_closed_study(self):
        self.add('COMPLETED')
        self.assertEqual(self.db.execute('SELECT * FROM recruiting_candidates').fetchall(), [])

    def test_duplicate_id_fails(self):
        self.add()
        with self.assertRaises(sqlite3.IntegrityError):
            self.add()
