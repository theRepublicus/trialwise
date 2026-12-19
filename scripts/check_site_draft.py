"""Check an offline draft against published facility names. Never publish or certify evidence."""
import datetime, json, pathlib, sys
from zoneinfo import ZoneInfo
if __package__:
    from .site_status import check_row
else:
    from site_status import check_row

def validate(draft, records, today):
    expected={'reviewRequired','trial_id','facility','state','source','method','status','confirmed_at'}
    if not isinstance(draft,dict) or set(draft)!=expected or draft['reviewRequired'] is not True:
        raise ValueError('Unexpected draft format')
    if any(type(draft[k]) is not str for k in expected-{'reviewRequired'}):
        raise ValueError('Unexpected field type')
    sites=[s for r in records if r['id']==draft['trial_id'] for s in r['sites']
           if (s['name'],s['state'])==(draft['facility'],draft['state'])]
    if len(sites)!=1:raise ValueError('Unmatched or ambiguous facility')
    row,errors=check_row(draft,today)
    if errors:raise ValueError('Invalid fields or non-registry identifier. Check registry crosswalk manually.')
    date=datetime.date.fromisoformat(row['confirmed_at'])
    if (today-date).days>60:raise ValueError('Confirmation expired')
    return row

if __name__=='__main__':
    path=pathlib.Path(__file__).resolve().parents[1]/'site/study-index.json'
    try:
        validate(json.loads(pathlib.Path(sys.argv[1]).read_text()),json.loads(path.read_text())['studies'],
                 datetime.datetime.now(ZoneInfo('Australia/Sydney')).date())
    except (ValueError,IndexError,OSError):
        sys.exit('Cannot validate draft. Review ID, exact site, fields, method and date privately.')
    print('Draft structure passed. Verify identity, evidence, site and scope independently. Nothing published.')
