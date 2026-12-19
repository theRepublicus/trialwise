"""python scripts/merge_anzctr.py BASE.sqlite TrialDetails.xlsx NEW.sqlite
Requires openpyxl. Private review only. Never replaces the source or an existing output.
"""
import hashlib
import re
import sqlite3
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import openpyxl

SCHEMA = """
PRAGMA foreign_keys=ON;
CREATE TABLE anz_import(workbook_sha256 TEXT PRIMARY KEY, export_date TEXT, row_count INTEGER);
CREATE TABLE anz_trial(actrn TEXT PRIMARY KEY, export_id INTEGER UNIQUE, title TEXT,
    scientific_title TEXT, study_type TEXT, phase TEXT, study_status TEXT,
    country_scope TEXT, states TEXT);
CREATE TABLE anz_condition(actrn TEXT REFERENCES anz_trial, category TEXT, code TEXT,
    PRIMARY KEY(actrn,category,code));
CREATE TABLE anz_hospital(actrn TEXT REFERENCES anz_trial, label TEXT, PRIMARY KEY(actrn,label));
CREATE TABLE anz_postcode(actrn TEXT REFERENCES anz_trial, label TEXT, PRIMARY KEY(actrn,label));
CREATE TABLE anz_reference(actrn TEXT REFERENCES anz_trial,nct TEXT,PRIMARY KEY(actrn,nct));
CREATE TABLE review_pair(actrn TEXT REFERENCES anz_trial,nct TEXT REFERENCES study,
    additional_id INTEGER, exact_title INTEGER, PRIMARY KEY(actrn,nct));
CREATE VIEW review_queue AS SELECT p.*, a.title anz_title,s.title nct_title,
    a.study_status anz_status,s.overall_status nct_status,
    (a.study_status='Recruiting')<>(s.overall_status='RECRUITING') AS recruiting_differs
    FROM review_pair p JOIN anz_trial a USING(actrn) JOIN study s ON s.id=p.nct;
CREATE VIEW registry_records AS
    SELECT 'ClinicalTrials.gov' registry,id,title,study_type,overall_status study_status FROM study
    UNION ALL SELECT 'ANZCTR',actrn,title,study_type,study_status FROM anz_trial;
CREATE VIEW anz_site_review AS SELECT a.actrn,a.title,a.study_status,h.label,
    NULL registry_site_status,'UNCONFIRMED' hospital_availability
    FROM anz_trial a JOIN anz_hospital h USING(actrn);
CREATE VIEW provisional_index AS
    SELECT r.*, p.actrn AS paired_actrn FROM registry_records r
    LEFT JOIN review_pair p ON r.id=p.nct AND p.exact_title AND p.additional_id
    AND (SELECT count(*) FROM review_pair x WHERE x.actrn=p.actrn)=1
    AND (SELECT count(*) FROM review_pair x WHERE x.nct=p.nct)=1
    WHERE NOT EXISTS (SELECT 1 FROM review_pair y WHERE y.actrn=r.id
        AND y.exact_title AND y.additional_id
        AND (SELECT count(*) FROM review_pair x WHERE x.actrn=y.actrn)=1
        AND (SELECT count(*) FROM review_pair x WHERE x.nct=y.nct)=1);
CREATE INDEX anz_by_code ON anz_condition(code);
CREATE INDEX anz_by_hospital ON anz_hospital(label);
CREATE INDEX anz_by_status ON anz_trial(study_status);
"""

def normal(title):
    return ' '.join(re.findall(r'\w+', (title or '').casefold()))

def ncts(value):
    return set(re.findall(r'(?<![A-Z0-9])NCT[\s-]*(\d{4})[\s-]*(\d{4})(?![A-Z0-9])',
                          str(value).upper()))

def rows(book, sheet, fields):
    it = book[sheet].values
    header = next(it)
    indexes = [header.index(field) for field in ['TRIAL ID', *fields]]
    for row in it:
        yield tuple(row[i] for i in indexes)

def load(db, path):
    db.executescript(SCHEMA)
    db.execute("UPDATE au_location SET facility=NULL WHERE facility LIKE '%@%'")
    book = openpyxl.load_workbook(path, read_only=True, data_only=True)
    ids = {}
    titles = {}
    for key,title in db.execute('SELECT id,title FROM study'):
        titles.setdefault(normal(title),set()).add(key)
    fields = ['ACTRN','STUDY TITLE','SCIENTIFIC TITLE','STUDY TYPE','PHASE',
              'RECRUITMENT STATUS','RECRUITMENT COUNTRY','RECRUITMENT STATE']
    for key,num,title,sci,kind,phase,status,countries,states in rows(book,'TRIAL',fields):
        actrn = 'ACTRN'+str(num).removeprefix('ACTRN')
        if not re.fullmatch('ACTRN[0-9]{14}',actrn) or 'Australia' not in countries.split(','):
            raise ValueError('Unexpected identifier or country scope')
        ids[key] = actrn
        db.execute('INSERT INTO anz_trial VALUES(?,?,?,?,?,?,?,?,?)',
                   (actrn,key,title,sci,kind,phase,status,countries,states))
        for t in {normal(title),normal(sci)} - {''}:
            for nct in titles.get(t,()):
                db.execute('INSERT OR IGNORE INTO review_pair VALUES(?,?,0,1)',(actrn,nct))
    for sheet,table,fields in [
            ('HOSPITAL','anz_hospital',['HOSPITAL']),
            ('POSTCODE','anz_postcode',['POSTCODE']),
            ('CONDITION  CODE','anz_condition',['CONDITION CATEGORY','CONDITION CODE'])]:
        for key,*values in rows(book,sheet,fields):
            db.execute(f"INSERT OR IGNORE INTO {table} VALUES(?"+",?"*len(values)+")",
                       (ids[key],*values))
    for key,value in rows(book,'ADDITIONAL TRIAL IDENTIFIERS',['ADDITIONAL TRIAL IDENTIFIERS']):
        for first,last in ncts(value):
            db.execute('INSERT OR IGNORE INTO anz_reference VALUES(?,?)',
                       (ids[key],'NCT'+first+last))
    book.close()
    db.execute("""INSERT INTO review_pair SELECT r.actrn,r.nct,1,0 FROM anz_reference r
        JOIN study s ON r.nct=s.id WHERE true
        ON CONFLICT(actrn,nct) DO UPDATE SET additional_id=1""")
    db.execute('INSERT INTO anz_import VALUES(?,NULL,?)',
               (hashlib.sha256(path.read_bytes()).hexdigest(),len(ids)))
    if not ids or len(ids)!=db.execute(
            "SELECT count(distinct actrn) FROM anz_condition WHERE category='Cancer'").fetchone()[0]:
        raise ValueError('Expected a cancer-only export')
    if db.execute('PRAGMA foreign_key_check').fetchone() or db.execute(
            'PRAGMA integrity_check').fetchall()!=[('ok',)]:
        raise ValueError('Integrity check failed')

def build(base, export, output):
    with TemporaryDirectory(dir=output.parent) as temp:
        tmp = Path(temp)/'merged.sqlite'
        src = sqlite3.connect(base.resolve().as_uri()+'?mode=ro',uri=True)
        db = sqlite3.connect(tmp)
        try:
            src.backup(db)
            with db:
                load(db, export)
            db.execute('VACUUM')
        finally:
            src.close()
            db.close()
        os.link(tmp,output)

if __name__=='__main__':
    build(*map(Path,sys.argv[1:]))
