import datetime, json, unittest, pathlib, xml.etree.ElementTree as ET
from scripts.registry_review import collect
from scripts.check_site_draft import validate
from scripts.public_index import feed
ROOT=pathlib.Path(__file__).resolve().parents[2]/'site'
DATA=json.loads((ROOT/'study-index.json').read_text())
class Tools(unittest.TestCase):
    def test_feed(self):
        xml=(ROOT/'studies.xml').read_text()
        self.assertEqual(xml,feed(DATA))
        items=ET.fromstring(xml).findall('channel/item')
        self.assertEqual(len(set(i.findtext('guid') for i in items)),len(DATA['studies']))
        self.assertEqual([i.findtext('link') for i in items],[r['citationURL'] for r in DATA['studies']])
    def test_au_only(self):
        def fixture(key,country):
            return {'protocolSection':{'identificationModule':{'nctId':key,'briefTitle':'Test'},
                    'contactsLocationsModule':{'locations':[{'country':country,'contact':'excluded'}]},
                    'statusModule':{'lastUpdatePostDateStruct':{'date':'2025-01-01'}}}}
        a=fixture('NCT00000001','Australia')
        page={'studies':[a,fixture('NCT00000002','Canada'),fixture('NCT00000003','Australia')]}
        rows=list(collect([page,page],['NCT00000003']))
        self.assertEqual(len(rows),1)
        self.assertNotIn('excluded',str(rows))
    def test_validation(self):
        records=[{'id':'NCT00000001','sites':[{'name':'Test','state':'NSW'}]}]
        draft=dict(reviewRequired=True,trial_id='NCT00000001',facility='Test',state='NSW',
                   status='paused',source='site',method='phone',confirmed_at='2025-05-01')
        today=datetime.date(2025,5,2)
        self.assertEqual(validate(draft,records,today)['status'],'paused')
        for change in [dict(state='ACT'),dict(confirmed_at='2025-06-01'),dict(confirmed_at='2024-01-01'),
                       dict(notes='exclude'),dict(reviewRequired=False),dict(status='invalid')]:
            with self.assertRaises(ValueError):validate({**draft,**change},records,today)
