from scripts.screen_registry import screen
import unittest,datetime

class Review(unittest.TestCase):
    def test_screen(self):
        def trial(code,condition='Cancer',country='Australia'):
            return dict(identificationModule=dict(briefTitle=condition,secondaryIdInfos=[{'id':code}]),
                        statusModule=dict(overallStatus='RECRUITING',lastUpdatePostDateStruct={'date':'2026-12-01'}),
                        contactsLocationsModule={'locations':[dict(country=country,status='RECRUITING',facility='Test')]})
        data={'a':trial('ACTRN-12600000000001'),'b':trial('XYZ001'),'c':trial('XYZ001'),
              'd':trial('XYZ002','Other','Canada'),'e':trial('XYZ003')}
        rows=screen(list(data),{'ACTRN12600000000001'},data,datetime.date(2026,12,19))
        flags={r['id']:r['flags'] for r in rows}
        self.assertEqual(rows[0]['id'],'e')
        self.assertFalse(flags['e'])
        for key in 'abc':self.assertIn('identifier_overlap',flags[key])
        self.assertEqual(set(flags['d']),{'no_named_au_recruiting_row','check_scope'})
