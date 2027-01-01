import csv
import unittest
from urllib.parse import urlsplit

from test_discovery import SITE, ROOT, Document


class TravelSupport(unittest.TestCase):
    def test_download_matches_static_directory(self):
        report = 'australian-clinical-trials-report/'
        source = (SITE / report / 'index.html').read_text()
        directory = source.split('<div class="travel">')[1].split('</div>')[0]
        with (SITE / report / 'travel-support.csv').open(newline='') as f:
            rows = list(csv.DictReader(f))
        self.assertEqual([r['home'] for r in rows], 'ACT NSW NT QLD SA TAS VIC WA'.split())
        self.assertEqual([r['official_url'] for r in rows], Document(directory).links)
        self.assertIn('travel-support.csv', Document(source).links)
        self.assertIn(ROOT + report + 'travel-support.csv', (SITE / 'llms.txt').read_text())
        for r in rows:
            self.assertNotIn(None, r)  # Reject extra CSV values.
            help_row = source.split('data-home="' + r['home'] + '"')[1].split('</li>')[0]
            links = [r['help_url']]
            if r['home'] == 'NSW':
                links = [r[k] for k in ('trial_rule_url', 'forms_checker_url', 'trial_form_url', 'help_url')]
                self.assertTrue(all(urlsplit(link).hostname == 'iptaas.health.nsw.gov.au' for link in links))
                self.assertTrue(links[0].endswith('Non-commercial-Clinical-Trial-Fact-Sheet.pdf#page=2'))
                self.assertTrue(links[1].endswith('/for-patients/forms'))
                self.assertTrue(links[2].endswith('Form-1-Travel-and-Accommodation-Claims.pdf#page=2'))
                self.assertIn('ANZCTR', r['first_step'])
                self.assertIn('no commercial company', r['limitation'])
                self.assertIn('are eligible for it', help_row)
                self.assertIn('Part C (question 12)', r['appointment_steps'])
                self.assertIn(r['appointment_steps'], help_row)
                self.assertEqual(r['travel_review'], '2026-12-21')
                self.assertIn(r['travel_review'], help_row)
                links[3:3] = [r['support_admission_url'], r['support_travel_url']]
                pdf = 'https://www.iptaas.health.nsw.gov.au/__data/assets/pdf_file/0015/353130/IPTAAS-Assessment-Guidelines.pdf'
                self.assertEqual(links[3:5], [pdf+'#page=21', pdf+'#page=15'])
                support = help_row.split('id="nsw-support-person"')[1].split('</div>')[0]
                for key in ('support_admission', 'support_travel', 'support_review'):
                    self.assertIn(r[key], support)
                self.assertIn('does not subsidise your hospital accommodation', r['support_admission'])
                self.assertIn('If your visit qualifies', r['support_admission'])
                self.assertIn('trial funding conditions above still apply', r['support_admission'])
                self.assertIn('one adult support person', r['support_travel'])
                self.assertIn('separate rules for air travel', r['support_travel'])
                self.assertIn('What if they travel separately from me?', r['support_travel'])
                self.assertEqual(r['support_review'], '2026-12-29')
                self.assertIn('../'+report+'#nsw-support-person', Document((SITE / 'cancer-clinical-trial-costs/index.html').read_text()).links)
                self.assertNotIn('up to two return journeys', support)
                self.assertNotIn('commercial accommodation', support)
                bulk = help_row.split('id="nsw-bulk-bill"')[1].split('</div>')[0]
                keys = ('bulk_bill_booking', 'bulk_bill_approval', 'bulk_bill_checkout', 'bulk_bill_self_pay', 'bulk_bill_review')
                for key in keys:
                    self.assertTrue(r[key])
                    self.assertIn(r[key], bulk)
                for key, phrases in {
                    'bulk_bill_booking': ('trial funding conditions above', 'registered with IPTAAS', 'three nights in a row', 'still have to pay'),
                    'bulk_bill_approval': ('Form 3', 'written approval', 'before you check out', 'not just a submitted form', 'five nights in a row'),
                    'bulk_bill_checkout': ('Form 2', 'supporting evidence', 'approval number', 'arrival and departure dates', 'costs beyond'),
                    'bulk_bill_self_pay': ('itemised tax invoice', 'private accommodation', 'neither route guarantees payment'),
                }.items():
                    for phrase in phrases:
                        self.assertIn(phrase, r[key])
                bulk_links = [r[k] for k in ('bulk_bill_provider_url', 'bulk_bill_rule_url', 'bulk_bill_application_url', 'bulk_bill_finalise_url', 'bulk_bill_invoice_url')]
                self.assertEqual(Document(bulk).links, bulk_links)
                self.assertEqual(bulk_links[1], pdf+'#page=24')
                self.assertEqual(bulk_links[4], pdf+'#page=20')
                self.assertTrue(bulk_links[0].endswith('/bulk-bill-accommodation-providers'))
                self.assertTrue(bulk_links[2].endswith('/Form-3-Application-to-Bulk-Bill-Accommodation.pdf#page=3'))
                self.assertTrue(bulk_links[3].endswith('/Form-2-Additional-Travel-and-Accommodation-Claims.pdf#page=1'))
                self.assertTrue(all(urlsplit(url).hostname in ('www.iptaas.health.nsw.gov.au', 'iptaas.health.nsw.gov.au') for url in bulk_links))
                self.assertEqual(r['bulk_bill_review'], '2027-01-02')
                links[5:5] = bulk_links
                self.assertIn('../'+report+'#nsw-bulk-bill', Document((SITE / 'cancer-clinical-trial-costs/index.html').read_text()).links)

            elif r['home'] == 'VIC':
                links = [r['trial_rule_url'], 'tel:1300737073', r['trial_form_url'], r['help_url']]
                links[3:3] = [r['interstate_rule_url'], r['interstate_letter_url']]
                pdf = links[0].split('#')[0]
                links[5:5] = ['#vic-trial-travel', r['flight_form_url'], r['flight_rule_url'], r['flight_flexible_url']]
                links[9:9] = ['#vic-trial-travel', r['accommodation_rule_url'], r['accommodation_invoice_url']]
                self.assertEqual(links[10:12], [pdf+'#page=16', pdf+'#page=12'])
                links.insert(12, r['accommodation_change_url'])
                self.assertEqual(links[12], pdf+'#page=17')
                links[13:13] = [r['support_admission_url'], r['support_travel_url']]
                self.assertEqual(links[13:15], [pdf+'#page=17', pdf+'#page=10'])
                support = help_row.split('id="vic-support-person"')[1].split('</div>')[0]
                for key in ('support_admission', 'support_travel', 'support_review'):
                    self.assertIn(r[key], support)
                for phrase in ('cannot claim accommodation for yourself', 'commercial accommodation', 'specialist confirms', 'how many nights'):
                    self.assertIn(phrase, r['support_admission'])
                for phrase in ('up to two return journeys', 'your home, not theirs', 'just to visit you in hospital are not covered', 'over 18'):
                    self.assertIn(phrase, r['support_travel'])
                self.assertEqual(r['support_review'], '2026-12-24')
                self.assertIn('../'+report+'#vic-support-person', Document((SITE / 'cancer-clinical-trial-costs/index.html').read_text()).links)

                change = help_row.split('id="vic-unused-room"')[1].split('</dl>')[0]
                self.assertEqual(r['accommodation_change'], ' '.join(
                    part.split('</dd>')[0].split('<a ')[0].strip() for part in change.split('<dd>')[1:]))
                for phrase in ('excludes commercial trials', 'evidence of why', 'itemised bill', '1300 737 073'):
                    self.assertIn(phrase, r['accommodation_change'])
                self.assertIn('airline delay alone does not guarantee payment', r['accommodation_steps'])
                self.assertIn('how many nights', r['accommodation_steps'])
                for phrase in ('tax invoice', 'address', 'ABN', 'booking name and dates', 'nightly rate', 'total cost'):
                    self.assertIn(phrase, r['accommodation_invoice'])
                for field in ('accommodation_steps', 'accommodation_invoice', 'accommodation_review'):
                    self.assertTrue(r[field])
                    self.assertIn(r[field], help_row)
                self.assertEqual(links[6], r['trial_form_url'].replace('specialist-', 'flight-'))
                self.assertEqual(links[7], pdf+'#page=14')
                self.assertIn('more than 350 km one way', r['flight_booking'])
                self.assertIn('referring GP or treating specialist', r['flight_confirmation'])
                self.assertIn('does not accept boarding passes', r['flight_evidence'])
                self.assertEqual(links[8], pdf+'#page=15')
                self.assertIn('evidence from your specialist', r['flight_change'])
                self.assertIn('exceptional circumstances and supporting evidence', r['flight_flexible'])
                for field in ('flight_booking', 'flight_confirmation', 'flight_evidence', 'flight_review',
                              'flight_change', 'flight_flexible'):
                    self.assertIn(r[field], help_row)
                costs = (SITE / 'cancer-clinical-trial-costs/index.html').read_text()
                self.assertIn('../'+report+'#vic-flights', Document(costs).links)
                self.assertIn('id="vic-flights"', help_row)
                self.assertIn('../'+report+'#vic-extra-night', Document(costs).links)
                self.assertIn('../'+report+'#vic-unused-room', Document(costs).links)
                self.assertIn('id="vic-extra-night"', help_row)
                self.assertEqual(links[3:5], [pdf+'#page=9', pdf+'#page=18'])
                self.assertIn('rural or regional zones', r['interstate_nearest'])
                self.assertIn('confirm in writing', r['interstate_steps'])
                self.assertIn('not the closest', r['interstate_letter'])
                for field in ('interstate_nearest', 'interstate_steps', 'interstate_letter'):
                    self.assertIn(r[field], help_row)
                guide = (SITE / 'interstate-cancer-trials/index.html').read_text()
                self.assertIn('../'+report+'#vic-trial-travel', Document(guide).links)
                self.assertIn('id="vic-trial-travel"', help_row)
                self.assertTrue(links[0].endswith('vptas-guidelines_0.pdf#page=7'))
                self.assertTrue(links[2].endswith('vptas-specialist-confirmation-form_0.pdf'))
                for url in (links[0], links[2]):
                    self.assertEqual(urlsplit(url).hostname, 'www.betterhealth.vic.gov.au')
                for phrase in ('excludes commercial trials', 'no reimbursement', 'another organisation', '1300 737 073'):
                    self.assertIn(phrase, r['limitation'])
                    self.assertIn(phrase, help_row)
                self.assertIn('Specialist Confirmation Form', r['appointment_steps'])
                self.assertEqual(r['travel_review'], '2026-12-22')
                for field in ('appointment_steps', 'travel_review'):
                    self.assertIn(r[field], help_row)
            elif r['home'] == 'QLD':
                links = [r['trial_rule_url'], r['office_url'], r['help_url']]
                self.assertIn('excludes clinical trial participation', r['first_step'])
                self.assertIn('section 2.2', r['limitation'])
                self.assertEqual(urlsplit(links[0]).hostname, 'www.health.qld.gov.au')
                self.assertTrue(links[1].endswith('/subsidies/contact-details'))
                self.assertIn('new Form C', r['appointment_steps'])
                self.assertIn('Form D', r['accommodation_steps'])
                for field in ('appointment_steps', 'accommodation_steps', 'travel_review'):
                    self.assertIn(r[field], help_row)
            else:
                self.assertFalse(r['trial_rule_url'] or r['appointment_steps'] or r['accommodation_steps'])
            if r['home'] != 'VIC':
                self.assertFalse(any(v for k, v in r.items() if k.startswith(('interstate_', 'flight_', 'accommodation_invoice', 'accommodation_review', 'accommodation_rule_', 'accommodation_change'))))
            if r['home'] != 'NSW':
                self.assertFalse(any(v for k, v in r.items() if k.startswith('bulk_bill_')))
            if r['home'] not in ('NSW', 'VIC'):
                self.assertFalse(any(v for k, v in r.items() if k.startswith('support_')))
            if r['home'] == 'WA':
                links.append(r['official_url'])
                self.assertEqual(r['forms_review'], '2026-12-21')
                self.assertIn('Form B', r['medical_reimbursement'])
                self.assertIn('Form C and', r['medical_advance'])
                self.assertIn('If approved, get Form C2 signed', r['medical_advance'])
                self.assertIn('regional PATS office', r['language_steps'])
                for field in ('medical_reimbursement', 'medical_advance'):
                    self.assertIn(r[field], help_row)
            else:
                self.assertFalse(r['medical_reimbursement'] or r['medical_advance'] or r['forms_review'])
            if r['home'] in ('SA', 'NT', 'WA'):
                number, host = {
                    'WA': ('131 450', 'www.tisnational.gov.au'),
                    'SA': ('131 450', 'www.tisnational.gov.au'),
                    'NT': ('08 8999 8506', 'nt.gov.au')
                }[r['home']]
                self.assertEqual(r['language_phone'], number)
                self.assertEqual(urlsplit(r['language_url']).hostname, host)
                self.assertEqual(urlsplit(r['language_url']).scheme, 'https')
                self.assertIn('General interpreter help', help_row)
                for key in ['language_service', 'language_phone', 'language_steps']:
                    self.assertTrue(r[key])
                    self.assertIn(r[key], help_row)
                self.assertEqual(r['language_review'], '2026-12-21' if r['home'] == 'WA' else '2026-12-20')
                links.extend(['tel:' + number.replace(' ', ''), r['language_url']])
            else:
                self.assertFalse(any(v for k, v in r.items() if k.startswith('language_')))
            self.assertEqual(Document(help_row).links, links)
            self.assertIn(r['help_label'], help_row)
            self.assertIn(r['help_text'], help_row)
            dest = urlsplit(r['official_url'])
            self.assertEqual(dest.scheme, 'https')
            self.assertTrue(('.' + dest.hostname).endswith('.' + r['home'].lower() + '.gov.au'))
            card = directory.split('href="' + r['official_url'] + '"')[1].split('</a>')[0]
            for key in ['home', 'scheme', 'first_step']:
                self.assertIn(r[key], card)
            self.assertIn('Confirm coverage', r['limitation'])
            self.assertIn(r['source_review'], source.split('Official routes checked')[1].split('</time>')[0])
