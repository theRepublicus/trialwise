"""Private daily run from repo root: python -m scripts.refresh_au PREVIOUS.sqlite EXPORT.xlsx NEW_DIRECTORY
Pass --cache DIRECTORY only for offline replay. No uploads or website writes.
"""
import argparse
from collections import Counter
from contextlib import closing
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
from scripts import au_registry, merge_anzctr, au_explorer


def inventory(db):
    studies = dict(db.execute('SELECT id,study_status FROM registry_records'))
    sites = Counter()
    for key,name,city,state,postcode,status in db.execute(
            'SELECT study_id,facility,city,state,postcode,registry_site_status FROM au_location'):
        # Compare as a multiset so shuffled location order never suggests a closure.
        region = au_explorer.state(state) or state
        sites[key,merge_anzctr.normal(au_explorer.label(name)),merge_anzctr.normal(city),
              region,postcode,status] += 1
    for key,name in db.execute('SELECT actrn,label FROM anz_hospital'):
        sites[key,merge_anzctr.normal(au_explorer.label(name)),None,None,None,None] += 1
    return studies,sites


def changes(old,new):
    before,a = inventory(old)
    after,b = inventory(new)
    return dict(added=sorted(after.keys()-before.keys()),
                missing_from_snapshot=sorted(before.keys()-after.keys()),
                status_changes=[[key,before[key],after[key]] for key in sorted(before.keys() & after.keys())
                                if before[key]!=after[key]],
                site_records_changed=sorted({x[0] for x in (a-b)+(b-a)}),
                anzctr_file_changed=old.execute('SELECT workbook_sha256 FROM anz_import').fetchone()
                                    !=new.execute('SELECT workbook_sha256 FROM anz_import').fetchone())


def refresh(previous,workbook,dest,cache=None):
    if dest.exists() or 'site' in dest.resolve().parts:
        raise ValueError('Choose a new private directory outside site/')
    with TemporaryDirectory(dir=dest.parent) as root:
        root = Path(root)
        if cache is None:
            cache = root/'cache'
            cache.mkdir()
            au_registry.download(cache)
        base = root/'base.sqlite'
        au_registry.build(cache,base)
        folder = root/'result'
        folder.mkdir()
        output = folder/'registry.sqlite'
        merge_anzctr.build(base,workbook,output)
        with closing(sqlite3.connect(previous.resolve().as_uri()+'?mode=ro',uri=True)) as old, closing(sqlite3.connect(output)) as new:
            def version(db):
                return db.execute('SELECT source_version FROM snapshot').fetchone()[0]
            if version(new)<version(old):
                raise ValueError('Refusing older ClinicalTrials.gov data')
            delta = changes(old,new)
            delta.update(previous=version(old),current=version(new))
            (folder/'changes.json').write_text(json.dumps(delta,indent=2))
        au_explorer.build(output,folder/'explorer.html')
        folder.rename(dest)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('previous','workbook','dest'):
        parser.add_argument(name,type=Path)
    parser.add_argument('--cache',type=Path)
    refresh(**vars(parser.parse_args()))
