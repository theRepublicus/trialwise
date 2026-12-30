"""Run after updating site/cancer-research.json. Regenerate public HTML and the discovery index."""
from html import escape as h
from pathlib import Path
import csv, json, os, re
from datetime import date
ROOT=Path(os.getenv('TW_SITE_DIR',Path(__file__).resolve().parents[1]/'site'))
BASE='https://trialwise.com.au/'
def dump(data):
    return json.dumps(data,ensure_ascii=False).replace('<','\\u003c')
def anchor(value):
    return re.sub('[^a-z0-9]+','-',str(value).lower()).strip('-')
def ref(item,label):
    assert item['url'].startswith('https://') and 'clinicaltrials.gov' not in item['url'].lower()
    return f'<div class="refline"><a href="{h(item["url"])}" aria-label="{h(label)} · {h(item["name"])} (opens in new tab)" rel="noreferrer" target="_blank">{h(label)} ↗</a></div>'
def trial(t):
    tone={'Listed as recruiting':'listed','Not yet recruiting':'future','Check with team':''}.get(t['status'],'closed')
    hospitals=''.join('<li>'+h(s)+'</li>' for s in t['sites'])
    label = ('Selected Australian hospitals' if t['id'] in ('NCT05866458', 'NCT07413939')
             else 'Selected Australian sites from our source snapshot')
    return f"""<div class="record exampleTrial" id="{anchor(t['id'])}">
    <div class="panelhead"><span class="flag {tone}">{h(t['status'])}</span><span>{h(t['id'])}</span></div>
    <h3>{h(t['name'])}</h3><p>{h(t['summary'])}</p>
    <b class="siteLabel">{label}</b><ul>{hospitals}</ul>{ref(t,'View study listing')}</div>"""
def breast_hospitals():
    """Dated source comparison only. Keep it separate from the study feed."""
    with (ROOT/'breast-cancer-clinical-trials/hospital-list-comparison.csv').open(encoding='utf-8', newline='') as source:
        rows = list(csv.DictReader(source))

    def comparison(study, label):
        items = [r for r in rows if r['study_id'] == study]
        total = sum(int(r['source_entries']) for r in items)
        shown = sum(int(r['finder_entries']) for r in items)
        by_state = ' · '.join(f'{h(r["state"])} {int(r["source_entries"])}' for r in items)
        return f'<a class="refs" href="{h(items[0]["source_url"])}" rel="noreferrer">{label}</a> listed {total} sites. Trialwise showed {shown}. <span>Source listings by state: {by_state}.</span>'

    return f"""<div class="hub" id="more-hospitals" tabindex="-1">
        <h2>Can’t find a hospital near you?</h2>
        <p>Trialwise shows selected hospitals. A search can come up empty even when a study lists a hospital in your state.</p>
        <p><a class="refs" href="#hospitals-rosalie">ROSALIE hospital list</a> · <a class="refs" href="#hospitals-brenna">BREnnA hospital list</a></p>
        <section id="hospitals-rosalie" class="hospital-list-route" tabindex="-1" aria-labelledby="hospitals-rosalie-heading">
        <h3 id="hospitals-rosalie-heading">ROSALIE · Radiation after breast surgery</h3>
        <p class="scope">NCT05866458 · Comparison on 21 December 2026 · Current hospital openings unconfirmed.</p>
        <p>{comparison('NCT05866458', 'Breast Cancer Trials')} Find “Participate in the ROSALIE clinical trial” and look under your state. The hospital names are links.</p>
        </section>
        <section id="hospitals-brenna" class="hospital-list-route" tabindex="-1" aria-labelledby="hospitals-brenna-heading">
        <h3 id="hospitals-brenna-heading">BREnnA · Medicines for advanced breast cancer</h3>
        <p class="scope">NCT07413939 · Comparison on 21 December 2026 · Current hospital openings unconfirmed.</p>
        <p>{comparison('NCT07413939', 'The Australian New Zealand Clinical Trials Registry')} Open the BREnnA record and search for “Recruitment hospital”. For example, the registry listed two NSW hospitals even though the finder showed only a Victorian site.</p>
        </section>
        <h3>Before you travel</h3>
        <p>Give the hospital’s trials team the study ID from the card above. Ask “Is this hospital taking people in my study group? Who can confirm the next step and whether I need a referral?”</p>
        <small class="scope">Compared 21 December 2026. We counted each Australian site entry once per study in each list. These counts do not confirm open places. <a href="hospital-list-comparison.csv" download>Download counts by state and sources (CSV)</a></small></div>"""


def marker(m, slug):
    example = ''
    if m['name'] == 'IDH1 and IDH2' and m['url'] == 'https://cogno.org/trials-research-list/lumos2/':
        example = '<p><a href="../australian-clinical-trials-report/#marker-actrn12623000096651">Which report and scans should I ask about if a glioma comes back?</a></p>'
    if m['name'] == 'KRAS G12D' and m['url'] == 'https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?id=25142&isClinicalTrial=True':
        example = '<p><a href="../australian-clinical-trials-report/#marker-nct07659795">What to ask about testing and tissue for VS-7375</a></p>'
    after_source = ''
    if slug == 'lung-cancer' and m['name'] in ('EGFR', 'ALK'):
        after_source = f'<p><a href="../australian-clinical-trials-report/#marker-nct07135882">What should I ask about {m["name"]} and planned treatment in PRIME-Lung?</a></p>'
    if slug == 'lung-cancer' and m['name'] == 'EGFR':
        after_source += '<p><a href="#flaura2-groups">Which EGFR changes did FLAURA2 study?</a></p>'
    if slug == 'lung-cancer' and m['name'] == 'ALK':
        after_source += '<p><a href="#alina-groups">Which stages did ALINA study after surgery?</a></p>'
    if slug == 'pancreatic-cancer' and m['name'] == 'RAS mutations':
        after_source = '<p><a href="#rasolute-302-groups">Which RAS changes were represented in RASolute 302?</a></p>'
    if slug == 'prostate-cancer' and m['name'] == 'PSMA':
        after_source = '<p><a href="#enza-p-reports">What do the two ENZA-p reports measure?</a></p>'
    if slug == 'prostate-cancer' and m['name'] == 'BRCA1 and BRCA2':
        after_source = '<p><a href="#amplitude-groups">Why did AMPLITUDE report BRCA results separately?</a></p>'
    if slug == 'stomach-cancer' and m['name'] == 'HER2':
        after_source = '<p><a href="../australian-clinical-trials-report/#marker-nct06731478">Could the study lab use a stored sample for HER2 testing?</a></p>'
    if slug == 'breast-cancer' and m['name'] == 'HER2':
        after_source = '<p><a href="../australian-clinical-trials-report/#marker-nct07413939">Which report should I ask about for a breast cancer study that checks HER2?</a></p>'
    if slug == 'melanoma' and m['name'] == 'BRAF':
        after_source = '<p><a href="../australian-clinical-trials-report/#marker-nct07070232">Why does BNT326-01 ask about previous BRAF treatment?</a></p>'
    if slug == 'bowel-cancer' and m['name'] == 'BRAF V600E':
        after_source = '<p><a href="../australian-clinical-trials-report/#marker-nct07221357">See how another bowel cancer study uses “no known BRAF V600E”</a></p>'
    return f"""<div class="record marker" id="marker-{anchor(m['name'])}"><h3>{h(m['name'])}</h3><p>{h(m['text'])}</p>{example}{ref(m,'Read the source')}{after_source}</div>"""
# AGILE has two analyses. The July and October dates refer to one follow-up paper.
AGILE_FOLLOWUP = "https://pubmed.ncbi.nlm.nih.gov/40706052/"
AGILE_PRIMARY = "https://pubmed.ncbi.nlm.nih.gov/35443108/"
AGILE_FULL_TEXT = "https://pmc.ncbi.nlm.nih.gov/articles/PMC12550153/"

ABC_PRIMARY = "https://pubmed.ncbi.nlm.nih.gov/29602646/"
ABC_FOLLOWUP = "https://pubmed.ncbi.nlm.nih.gov/39978375/"

GBM_CAR_T = "https://pubmed.ncbi.nlm.nih.gov/40451950/"
GBM_FULL_TEXT = "https://pmc.ncbi.nlm.nih.gov/articles/PMC12715680/"
MODIFIED_RANO = "https://pmc.ncbi.nlm.nih.gov/articles/PMC5398984/"

INDIGO_PRIMARY = "https://pmc.ncbi.nlm.nih.gov/articles/PMC11445763/"
INDIGO_FOLLOWUP = "https://pubmed.ncbi.nlm.nih.gov/41175888/"

NADINA = "https://pubmed.ncbi.nlm.nih.gov/38828984/"
NADINA_PAPER = "https://www.nejm.org/doi/10.1056/NEJMoa2402604"
NADINA_RECORD = "https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?id=19797&isClinicalTrial=True"

ALINA = "https://pubmed.ncbi.nlm.nih.gov/38598794/"
ALINA_PAPER = "https://doi.org/10.1056/NEJMoa2310532"

FLAURA2 = "https://pubmed.ncbi.nlm.nih.gov/41104938/"
FLAURA2_PAPER = "https://doi.org/10.1056/NEJMoa2510308"

SERENA_6 = "https://pubmed.ncbi.nlm.nih.gov/40454637/"
SERENA_PAPER = "https://doi.org/10.1056/NEJMoa2502929"

DESTINY_BREAST09 = "https://pubmed.ncbi.nlm.nih.gov/41160818/"
DESTINY_PAPER = "https://doi.org/10.1056/NEJMoa2508668"
DESTINY_REVIEW = ("https://www.fda.gov/drugs/drug-approvals-and-databases/"
                  "fda-approves-fam-trastuzumab-deruxtecan-nxki-pertuzumab-unresectable-or-metastatic-her2-positive")

AMPLITUDE = "https://www.nature.com/articles/s41591-025-03961-8"

ENZA_P_FOLLOWUP = "https://pubmed.ncbi.nlm.nih.gov/39956124/"
ENZA_P_PRIMARY = "https://pubmed.ncbi.nlm.nih.gov/38621400/"
ENZA_P_PRIMARY_PDF = "https://anzup.org.au/wp-content/uploads/2024/04/ENZAp-Lancet-Onc.pdf"
ENZA_P_FOLLOWUP_PDF = "https://anzup.org.au/wp-content/uploads/2025/03/Emmett-ENZA-p-Lancet-Oncol-2025.pdf"

PREOPANC_2 = "https://pubmed.ncbi.nlm.nih.gov/40945523/"
PREOPANC_2_PAPER = "https://doi.org/10.1016/S1470-2045(25)00363-8"

RASOLUTE_302 = "https://pubmed.ncbi.nlm.nih.gov/42223072/"
RASOLUTE_302_PAPER = "https://doi.org/10.1056/NEJMoa2605555"

def paper_context(url):
    if url == RASOLUTE_302:
        return f"""<details class="paper-context">
<summary>Which RAS changes were represented in RASolute 302?</summary>
<p id="rasolute-302-groups">The international phase 3 trial counted 500 people with metastatic pancreatic ductal adenocarcinoma who had received earlier treatment. Of these, 91.8% had a RAS G12 change (459 of 500, calculated from the reported percentage). The main survival and progression analyses focused on this G12 group.</p>
<ul>
<li><strong>RAS G12 group (459 people):</strong> median overall survival was 13.2 months with daraxonrasib and 6.6 months with chemotherapy.</li>
<li><strong>All 500 people:</strong> median overall survival was 13.2 months with daraxonrasib and 6.7 months with chemotherapy. This includes the same 459 people plus 41 others with a RAS G13 or Q61 change or no RAS change identified.</li>
</ul>
<p>The all-participant result is not a separate estimate for those 41 people, or for any individual RAS variant. Median survival describes the study group; it does not predict how long someone will live. Neither comparison establishes first-treatment results or an available Australian trial place.</p>
<p><strong>Ask your care team</strong><br>“Which RAS variant, if any, is named in my tumour report? Which group in the paper does that correspond to, and how does my previous treatment compare?”</p>
<p><a href="{RASOLUTE_302_PAPER}" rel="external noreferrer">O’Reilly and colleagues, RASolute 302: methods and results</a> · Published online 31 May 2026.</p>
</details>"""
    if url == PREOPANC_2:
        return f"""<details class="paper-context">
<summary>Did everyone in PREOPANC-2 have their tumour removed?</summary>
<p id="preopanc-2-surgery">No. PREOPANC-2 enrolled people with pancreatic ductal adenocarcinoma at 19 Dutch centres. At enrolment, surgery was considered possible or borderline possible. Of 375 people assigned by chance, six were excluded from the main analysis. The survival figures above cover the remaining 369, not just those who had surgery.</p>
<ul>
<li><strong>Plan for FOLFIRINOX before surgery:</strong> 185 in the analysis; 156 had an operation and 142 had their tumour removed.</li>
<li><strong>Plan for gemcitabine with radiotherapy before surgery and gemcitabine afterwards:</strong> 184 in the analysis; 166 had an operation and 138 had their tumour removed.</li>
</ul>
<p>The median follow-up was 42.3 months. The report did not establish that the two approaches have identical outcomes. These group counts do not predict whether one person will be able to have surgery. The study did not address cancer that had spread to distant organs at enrolment.</p>
<p><strong>Ask your care team</strong><br>“Is surgery part of the plan for the study I am considering? Who will reassess that plan after treatment, and what happens if surgery is not possible?”</p>
<p><a href="{PREOPANC_2_PAPER}" rel="external noreferrer">Janssen and colleagues, PREOPANC-2: Figure 1 and results</a> · Published online 10 September 2025; analysis cut-off 14 December 2023. This is a published research result, not a listing of Australian trial places.</p>
</details>"""
    if url == ENZA_P_FOLLOWUP:
        return f"""<details class="paper-context">
<summary>What do the two ENZA-p reports measure?</summary>
<p id="enza-p-reports">Both papers describe one study (NCT04419402). Researchers assigned 83 people by chance to enzalutamide plus lutetium-177 PSMA treatment and 79 to enzalutamide alone. The survival analysis included all 162; safety included the 160 who started treatment (81 and 79).</p>
<ul>
<li><a href="{ENZA_P_PRIMARY_PDF}" rel="external noreferrer">First report (12 April 2024, PDF)</a> · Median follow-up 20 months. <strong>PSA progression-free survival:</strong> median time until PSA rose according to study rules, another cancer treatment outside the study began, or death was 13.0 months with the combination and 7.8 months with enzalutamide alone.</li>
<li><a href="{ENZA_P_FOLLOWUP_PDF}" rel="external noreferrer">Follow-up (13 February 2025, PDF)</a> · Median follow-up 34 months. <strong>Overall survival (a secondary outcome):</strong> median time from assignment to death from any cause was 34 months with the combination and 26 months with enzalutamide alone; 43 of 83 and 53 of 79 people died, respectively.</li>
</ul>
<p>These are different measures in the same selected, high-risk phase 2 group. The difference between medians cannot predict extra time for one person.</p>
<p><strong>Ask your care team</strong><br>“Which result are we discussing, and how do my scans and previous treatment compare with this group?”</p>
</details>"""
    if url == AMPLITUDE:
        return f"""<details class="paper-context">
<summary>Why did AMPLITUDE report BRCA results separately?</summary>
<p id="amplitude-groups">The 387 people with BRCA1 or BRCA2 changes were part of the full group of 696, not a separate trial. The researchers compared adding niraparib or a placebo to abiraterone and prednisone.</p>
<p><strong>Radiographic progression-free survival</strong> measured time from assignment until scans showed cancer progression or the person died.</p>
<ul>
<li><strong>BRCA subgroup (387 people)</strong> · Median not reached with niraparib (191 assigned); 26 months with placebo (196 assigned).</li>
<li><strong>Full DNA repair-change group (696 people)</strong> · Median not reached with niraparib (348 assigned); 29.5 months with placebo (348 assigned).</li>
</ul>
<p>“Not reached” means the researchers could not yet estimate the time by which half the group would have reached that outcome. It does not mean the cancer stopped progressing permanently. The full group includes the BRCA subgroup, so its result does not isolate people with other gene changes. Whether people lived longer was not established in this report.</p>
<p><strong>Ask your care team</strong><br>“Which gene change is on my report, and which group in this paper are we discussing?”</p>
<p><a href="{AMPLITUDE}" rel="external noreferrer">AMPLITUDE paper, Figure 2 and methods</a> · Published 7 October 2025; data cut-off 7 January 2025.</p>
</details>"""
    if url == ALINA:
        return f"""<details class="paper-context">
<summary>Why does ALINA report two sets of two-year results?</summary>
<p id="alina-groups">The same 231 people with stage II or IIIA cancer appear in both analyses. The full group also included 26 people with stage IB tumours at least 4 cm across. ALINA used the seventh edition of the staging system.</p>
<p><strong>Disease-free survival at two years</strong> estimates the share of people alive two years after treatment assignment without the cancer returning or a new non-small cell lung cancer starting.</p>
<ul>
<li><strong>All 257 people (stages IB, II and IIIA)</strong><br>Alectinib 93.6% (130 assigned) · Chemotherapy 63.7% (127 assigned)</li>
<li><strong>231 people (stages II and IIIA)</strong><br>Alectinib 93.8% (116 assigned) · Chemotherapy 63.0% (115 assigned)</li>
</ul>
<p>Neither row gives a result for stage IB alone. <strong>Overall survival</strong> counts people who are alive even if cancer returns. It was too early in this report to tell whether either group lived longer.</p>
<p><strong>Ask your care team</strong><br>“How does the stage on my surgery report compare with the stages used in ALINA? Which result are we discussing?”</p>
<p><a href="{ALINA_PAPER}" rel="external noreferrer">ALINA paper, methods and Figure 1</a> · Published online 10 April 2024 using data up to 26 June 2023.</p>
</details>"""
    if url == FLAURA2:
        return f"""<details class="paper-context">
<summary>Why did FLAURA2 count 557 people for survival and 551 for safety?</summary>
<p id="flaura2-groups">People in FLAURA2 had advanced non-squamous non-small cell lung cancer with an <strong>EGFR exon 19 deletion or L858R change</strong>. They had received no previous treatment for advanced disease.</p>
<p><strong>Survival included all 557 people</strong> in the groups assigned by chance. Researchers measured time from assignment to death from any cause.</p>
<ul>
<li><strong>Osimertinib with chemotherapy</strong> · 279 people assigned. Median survival was 47.5 months.</li>
<li><strong>Osimertinib alone</strong> · 278 people assigned. Median survival was 37.6 months.</li>
</ul>
<p><strong>Safety included 551 people</strong> who took at least one dose. Researchers grouped them by the treatment they received. They counted severe or worse health events (grade 3 or higher) regardless of cause.</p>
<ul>
<li><strong>With chemotherapy</strong> · 193 of 276 people (70%).</li>
<li><strong>Osimertinib alone</strong> · 94 of 275 people (34%).</li>
</ul>
<p>The difference between the medians cannot tell one person how much longer they would live. The safety figures include events that may have other causes.</p>
<p><strong>Ask your care team</strong><br>“Which EGFR change does my report show? How does my previous treatment compare with the people in this study?”</p>
<p><a href="{FLAURA2_PAPER}" rel="external noreferrer">FLAURA2 paper, Figure 1 and Table 1</a> · Published online 17 October 2025 using data up to 12 June 2025.</p>
</details>"""
    if url == SERENA_6:
        return f"""<details class="paper-context">
<summary>Why did SERENA-6 test 3,256 people but compare treatments in 315?</summary>
<p id="serena-6-groups"><strong>3,256 people had blood tests.</strong> The <a href="{SERENA_6}" rel="external noreferrer">SERENA-6 paper published online on 1 June 2025</a> describes people with advanced ER-positive, HER2-negative breast cancer. They had already taken an aromatase inhibitor and a CDK4/6 inhibitor together for at least six months as their first treatment for advanced disease.</p>
<p>Researchers checked blood for an ESR1 gene change every two to three months. To enter the comparison, people needed a blood test showing the change while scans still showed no worsening.</p>
<p><strong>315 people entered the comparison.</strong> Researchers assigned them to two groups by chance. Both groups continued their CDK4/6 inhibitor.</p>
<ul>
<li><strong>157 people</strong> switched from the aromatase inhibitor to camizestrant.</li>
<li><strong>158 people</strong> continued the aromatase inhibitor.</li>
</ul>
<p>The median time until the cancer worsened or the person died was 16 months in the switch group and 9.2 months in the group that continued the aromatase inhibitor.</p>
<p>Dividing 315 by 3,256 tells you what share entered the comparison. It cannot tell you how common the gene change was. Both groups had blood tests, so the trial did not compare testing with no testing.</p>
<p><strong>Ask your care team</strong><br>“How does my treatment history compare with this group? What would a blood test tell us that a scan wouldn’t?”</p>
</details>"""
    if url == DESTINY_BREAST09:
        return f"""<details class="paper-context">
<summary>What do 40.7 and 26.9 months mean?</summary>
<p id="destiny-breast09-outcomes">The <a href="{DESTINY_PAPER}" rel="external noreferrer">first DESTINY-Breast09 paper</a> measured time until the cancer worsened or the person died, whichever came first. Researchers call this <strong>progression-free survival</strong>.</p>
<p>Each number is a median, the estimated time by which half the group had reached one of those outcomes.</p>
<ul>
<li><strong>40.7 months</strong> for the 383 people assigned to trastuzumab deruxtecan plus pertuzumab.</li>
<li><strong>26.9 months</strong> for the 387 people assigned to a taxane plus trastuzumab and pertuzumab.</li>
</ul>
<p>The paper used data up to 26 February 2025. It did not report results for the third group, who received trastuzumab deruxtecan plus a placebo.</p>
<p><strong>Did people live longer?</strong> If a scan shows the cancer has grown, progression-free survival ends, even if the person lives for years afterwards. Overall survival counts time until death. The <a href="{DESTINY_REVIEW}" rel="external noreferrer">US FDA review of 15 December 2025</a> found it was too early to tell whether people lived longer. The difference between these medians cannot predict extra time for one person.</p>
<p><strong>Ask your care team</strong><br>“Is there a later report on overall survival? How do the lung side effects compare between groups?”</p>
</details>"""
    if url == GBM_CAR_T:
        return f"""<details class="paper-context">
<summary>Why 8 cases of shrinkage but only 1 confirmed response?</summary>
<p id="car-t-scans">The <a href="{GBM_FULL_TEXT}" rel="external noreferrer">2025 CAR T study</a> asked different questions about safety and changes on scans.</p>
<ul>
<li><strong>Who counted in the safety results?</strong> Researchers checked all 18 people who received the cells. Ten had severe side effects affecting the nervous system.</li>
<li><strong>Whose tumours shrank?</strong> At the time of treatment, 13 people had a tumour the team could measure on a scan. Of those 13, 8 showed some shrinkage. The 5 without a measurable tumour still counted in the safety results.</li>
<li><strong>Did the change meet the study rules?</strong> Just 1 of the 13 had a confirmed partial response. That person was already counted among the 8.</li>
</ul>
<p>The <a href="{MODIFIED_RANO}" rel="external noreferrer">2017 scan criteria (modified RANO)</a> set a minimum amount of shrinkage and require another scan at least four weeks later. They also take account of how the person is doing and whether their steroid dose has increased.</p>
<p>This small study focused on safety and dose. A scan alone cannot tell us whether people lived longer.</p>
<p><strong>Ask your care team</strong><br>“Did a later scan confirm the shrinkage? How long did the change last?”</p>
</details>"""
    if url == INDIGO_FOLLOWUP:
        return f"""<details class="paper-context">
<summary>Why does 20.1 months appear twice?</summary>
<p id="indigo-outcomes">The <a href="{INDIGO_FOLLOWUP}" rel="external noreferrer">2025 follow-up</a> used 20.1 months in two ways.</p>
<ul>
<li><strong>Both groups together</strong> · Median follow-up across all 331 participants was 20.1 months. Researchers followed some people for less time and others for longer.</li>
<li><strong>Placebo group only</strong> · Researchers estimated that by 20.1 months, half of the 163 people assigned to placebo had started another cancer treatment or died. They could not yet estimate when half of the 168 people in the vorasidenib group would reach that point.</li>
</ul>
<p><strong>What about scans?</strong> The <a href="{INDIGO_PRIMARY}" rel="external noreferrer">2023 paper</a> describes a separate measure called “progression-free survival”. It starts when researchers assign people to a group and ends when scans show the tumour has worsened or the person dies, whichever happens first.</p>
<p>Neither figure tells us how much longer people lived.</p>
<p><strong>Ask your care team</strong><br>“Are we talking about a change on a scan, starting another treatment or how long people lived?”</p>
</details>"""
    if url == NADINA:
        return f"""<details class="paper-context">
<summary>What do 84% and 57% mean?</summary>
<p id="nadina-outcome">The <a href="{NADINA_PAPER}" rel="external noreferrer">2024 paper</a> estimated how many people reached 12 months without a specific event. Researchers called this “event-free survival”. They started counting when people were assigned to a group.</p>
<p><strong>What counted as an event?</strong></p>
<ul>
<li>The melanoma grew or spread before surgery so it could no longer be removed.</li>
<li>The melanoma came back.</li>
<li>The person died from melanoma or its treatment.</li>
</ul>
<p>For example, imagine someone whose melanoma came back at six months and who was alive at 12 months. Their event-free time ended at six months. For overall survival, they still counted as alive at 12 months.</p>
<p><strong>Why an estimate?</strong> Follow-up times varied. The median was 9.9 months when the researchers reported these results. Some people had less than a year of follow-up.</p>
<p>The <a href="{h(NADINA_RECORD)}" rel="external noreferrer">trial record (NCT04949113)</a> also lists a separate new melanoma as an event. The figures here use the published paper’s definition.</p>
<p><strong>Ask your care team</strong><br>“What do we know about how long people lived, and how long were they followed?”</p>
</details>"""
    if url == ABC_FOLLOWUP:
        return f"""<details class="paper-context">
<summary>What do the two ABC reports measure?</summary>
<p id="abc-reports">Both papers follow the same Australian trial (NCT02374242). Tumour response and survival measure different things.</p>
<ul>
<li><a href="{ABC_PRIMARY}" rel="external noreferrer">2018 first report</a> · Did the tumours in the brain shrink or disappear? Researchers saw this in 16 of 35 people on the combination and 5 of 25 on nivolumab alone. Median follow-up was 17 months.</li>
<li><a href="{ABC_FOLLOWUP}" rel="external noreferrer">2025 follow-up</a> · How many people were alive at seven years? The estimates were 48% for the combination and 26% for nivolumab alone. Median follow-up was 7.6 years.</li>
</ul>
<p>Of 76 people who received treatment, 60 were in these two groups. They had no symptoms from the brain metastases and no previous local treatment for them. The other 16 were in a separate group. These estimates can’t predict an individual outcome.</p>
<p><strong>Ask your care team</strong><br>“Which group are we talking about, and does this number describe tumour shrinkage or survival?”</p>
</details>"""
    if url != AGILE_FOLLOWUP:
        return ""
    return f"""<details class="paper-context">
<summary>Why do AGILE papers report 146 or 148 people?</summary>
<p id="agile-reports">Both reports describe one trial (NCT03173248). They include many of the same people, so don’t add the counts together.</p>
<ul>
<li><a href="{AGILE_PRIMARY}" rel="external noreferrer">2022 first report</a> · Researchers included 146 people in the first analysis.</li>
<li><a href="{AGILE_FULL_TEXT}" rel="external noreferrer">2025 follow-up (free full text)</a> · The researchers counted 148 people because two more were assigned to study groups after the first analysis. See the Results section.</li>
</ul>
<p>This guide uses the 2025 follow-up. Its July First Edition and October journal issue are versions of the same paper.</p>
<p><strong>A question for your care team</strong><br>“Which report are we looking at, and how long did the researchers follow people?”</p>
</details>"""

def paper_schema(url, paper):
    article={'@type':'ScholarlyArticle','@id':url+'#paper-'+anchor(paper['name']),'name':paper['name'],'url':paper['url'],'description':paper['result']}
    if paper['url'] == ALINA:
        article['sameAs'] = ALINA_PAPER
    if paper['url'] == FLAURA2:
        article['sameAs'] = FLAURA2_PAPER
    if paper['url'] == SERENA_6:
        article['sameAs'] = SERENA_PAPER
    if paper['url'] == DESTINY_BREAST09:
        article['sameAs'] = DESTINY_PAPER
    if paper['url'] == GBM_CAR_T:
        article.update(sameAs=GBM_FULL_TEXT, citation=MODIFIED_RANO)
    if paper['url'] == INDIGO_FOLLOWUP:
        article['citation'] = INDIGO_PRIMARY
    if paper['url'] == NADINA:
        article['sameAs'] = NADINA_PAPER
    if paper['url'] == ABC_FOLLOWUP:
        article['citation'] = ABC_PRIMARY
    if paper['url'] == AGILE_FOLLOWUP:
        article.update(sameAs=AGILE_FULL_TEXT, citation=AGILE_PRIMARY)
    if paper['url'] == RASOLUTE_302:
        article['sameAs'] = RASOLUTE_302_PAPER
    if paper['url'] == PREOPANC_2:
        article['sameAs'] = PREOPANC_2_PAPER
    if paper['url'] == ENZA_P_FOLLOWUP:
        article.update(sameAs=ENZA_P_FOLLOWUP_PDF, citation=ENZA_P_PRIMARY)
    return article

def paper(r):
    lines=''.join(f'<h4>{label}</h4><p>{h(r[key])}</p>' for label,key in [('What did researchers test?','experiment'),('What did they find?','result'),('What could this mean for my care?','meaning')])
    return f"""<div class="record paper" id="paper-{anchor(r['name'])}"><span class="eyeline">Published {int(r['year'])}</span><h3>{h(r['name'])}</h3>{lines}{paper_context(r['url'])}{ref(r,'Read the paper')}</div>"""
def location_index(rows, folder):
    """Group by exact public label and state. A service may span campuses."""
    groups = {}
    for row in rows:
        for site in row['sites']:
            groups.setdefault((row['state'], site), []).append(row)
    fields = ['trialId', 'cancer', 'listingChecked', 'siteAvailability', 'source', 'link']
    sections = []
    with (folder/'locations.csv').open('w', encoding='utf-8', newline='') as stream:
        out = csv.writer(stream, lineterminator='\n')
        out.writerow(['state', 'listedName', *fields])
        for state in sorted({key[0] for key in groups}):
            names = sorted(name for code, name in groups if code == state)
            sections.append(f'<details><summary>{state} · {len(names)} listed {"names" if len(names)!=1 else "name"}</summary><dl>')
            for name in names:
                sections.append(f'<dt>{h(name)}</dt><dd>')
                for row in groups[state, name]:
                    out.writerow([state, name, *(row[field] for field in fields)])
                    target = h(row['link'].split('#')[1])
                    sections.append(f'<a href="#{target}">{h(row["cancer"])} · {h(row["trialId"])}</a>')
                sections.append('</dd>')
            sections.append('</dl></details>')
    studies = len({row['trialId'] for row in rows})
    total = sum(map(len, groups.values()))
    return f"""<details id="location-evidence">
    <summary>Browse by listed hospital or service</summary>
    <p>Choose a state or territory, then a study to see its source and check date. This list includes all locations in our sample, even when you use the search box.</p>
    <p>Similar names may refer to the same place. A service may cover several campuses. Ask the study team which campus you would visit and whether it is taking participants for your group.</p>
    {''.join(sections)}
    <p><a download href="locations.csv">Download location evidence (CSV)</a></p>
    <small>{total} location entries across {studies} selected studies. Each row pairs a study with a listed name and state or territory. Names are kept as recorded in the directory. These totals do not count unique hospitals or available places.</small>
    </details>"""

CAMPUS_QUESTION = ('Which campus, street address, building and entrance should I use for the first visit? '
                   'Would later visits or scans be at another address?')

AUSTIN_SITES = {
    'NCT07070232': ('Austin Health', 'Austin Health - Heidelberg'),
    'ACTRN12623000900617': ('Austin Hospital', 'Austin Health - Austin Hospital - Heidelberg'),
}


def campus_check(rows):
    """Tie the two dated ANZCTR examples to their existing Victorian listings."""
    items = []
    for trial, (label, wording) in AUSTIN_SITES.items():
        matches = [r for r in rows if r['state'] == 'VIC' and r['trialId'] == trial and label in r['sites']]
        if len(matches) != 1:
            raise ValueError('Review the hospital name example for ' + trial)
        row = matches[0]
        target = h(row['link'].split('#')[1])
        items.append(f"""<li><div><strong>{h(label)}</strong> · {h(row['cancer'])}</div>
        <p>The <a href="{h(row['source'])}" rel="noreferrer">ANZCTR record for {trial}</a> lists “{h(wording)}”.</p>
        <a href="#{target}">View this {h(row['cancer'].lower())} listing in Victoria</a></li>""")
    return f"""<details id="campus-check">
    <summary>How do I check which campus to visit?</summary>
    <p>Open the source beside the study ID. On ANZCTR, look for “Recruitment hospital”. A health service can run several sites.</p>
    <h3>Two examples from Heidelberg, Victoria</h3>
    <ul>{''.join(items)}</ul>
    <p>The first record names the service and suburb. The second also names the hospital. Neither confirms an appointment or a place in a study.</p>
    <h3>Before booking travel</h3>
    <p>Give the study team the ID. Ask whether the site is accepting people into your study group.</p>
    <p class="campus-question">“{CAMPUS_QUESTION}”</p>
    <p>Ask for written directions. For these examples, use the <a href="https://www.austin.org.au/maps/" rel="noreferrer">Austin Health maps</a> once the team confirms the address.</p>
    <small>Registry wording and maps reviewed 20 December 2026. Study listing dates appear separately.</small>
    </details>"""

ST_VINCENTS = {
    'NSW': ('St Vincent’s Hospital Sydney', 'Darlinghurst',
            'https://www.svhs.org.au/patients-visitors/coming-to-st-vincents/on-site-services/location',
            {'NCT07070232': 'Darlinghurst'}),
    'VIC': ('St Vincent’s Hospital Melbourne', 'Fitzroy',
            'https://www.svhm.org.au/about-us/campus-information/st-vincents-hospital-melbourne',
            {'NCT05421663': 'Fitzroy', 'NCT05866458': 'Melbourne only', 'NCT06297226': 'Melbourne only'}),
}


def st_vincents_check(rows):
    """Keep each source's locality separate from the general campus directions."""
    cards = []
    for state, (name, campus, url, localities) in ST_VINCENTS.items():
        matches = [r for r in rows if r['state'] == state and name in r['sites']]
        if sorted(r['trialId'] for r in matches) != sorted(localities):
            raise ValueError('Review source locations for ' + name)
        links = []
        for row in matches:
            trial = row['trialId']
            target = h(row['link'].split('#')[1])
            links.append(f"""<p><a href="#{target}">{h(row['cancer'])} · {trial}</a><br>
            <a href="{h(row['source'])}" rel="noreferrer" aria-label="Source for {trial}">Source</a> lists {localities[trial]}.</p>""")
        cards.append(f"""<li><strong>{name} · {state}</strong>{''.join(links)}
        <a href="{url}" rel="noreferrer">{campus} campus directions</a></li>""")
    return f"""<details id="st-vincents">
    <summary>St Vincent’s Hospital in Sydney or Melbourne?</summary>
    <p>Match the study ID and state first. If the source says only Melbourne, ask which campus to visit before using the Fitzroy directions.</p>
    <ul>{''.join(cards)}</ul>
    <p class="campus-question">“For this study ID, which suburb, building and entrance should I go to?”</p>
    <small>Sources and hospital directions checked 20 December 2026. Only the study team can confirm a visit address or an open place.</small>
    </details>"""


def listed_site(row, site):
    """Keep locality evidence tied to a study, state and exact directory label."""
    state, trial = row['state'], row['trialId']
    if state in ST_VINCENTS and site == ST_VINCENTS[state][0]:
        locality = ST_VINCENTS[state][3][trial]
        return f'<a href="#st-vincents" data-locality="{h(locality)}">{h(site)}</a>'
    if state == 'VIC' and trial in AUSTIN_SITES and site == AUSTIN_SITES[trial][0]:
        locality = AUSTIN_SITES[trial][1].rsplit(' - ', 1)[1]
        return f'<a href="#campus-check" data-locality="{h(locality)}">{h(site)}</a>'
    return h(site)


def hospitals(data,index):
    directory='cancer-trial-hospitals/'
    url=BASE+directory
    title='Cancer clinical trial hospitals in Australia by state'
    desc='Search Australian hospitals and cancer centres by state, cancer type or trial ID. See listed studies, recruitment status and the source for each trial.'
    states={'NSW':'New South Wales','VIC':'Victoria','QLD':'Queensland','WA':'Western Australia','SA':'South Australia','TAS':'Tasmania','ACT':'Australian Capital Territory','NT':'Northern Territory'}
    rows=[]
    for slug,d in data.items():
        guide=BASE+slug+'-clinical-trials/'
        for trial in d['trials']:
            for code in sorted({x.rsplit(', ',1)[1] for x in trial['sites']}):
                sites=[x.rsplit(', ',1)[0] for x in trial['sites'] if x.endswith(', '+code)]
                rows.append(dict(state=code,region=states[code],sites=sites,cancer=slug.replace('-',' ').capitalize(),
                    trialId=trial['id'],name=trial['name'],studyStatus=trial['status'],siteAvailability='Unconfirmed',
                    listingChecked=d['checked'],source=trial['url'],study=guide+'#'+anchor(trial['id']),
                    link=url+'#'+code.lower()+'-'+anchor(trial['id'])))
    rows.sort(key=lambda x:(list(states).index(x['state']),x['cancer'],x['name']))
    refs=list(dict.fromkeys(x['source'] for x in rows))
    entry=dict(url=url,title=title,summary=desc,category='directory',sources=refs,locations=BASE+'trial-sites.json',
               sections=[url+'#'+code.lower() for code in states])
    index['pages']=[x for x in index['pages'] if x['url']!=url]+[entry]
    scope='Selected studies only. Status applies to the whole study. Confirm places and eligibility with the hospital.'
    dates=sorted(set(row['listingChecked'] for row in rows))
    checked_bar='<div class="tw-refresh">Listings checked · '+(' – '.join(
        f'<time datetime="{day}">{date.fromisoformat(day):%d %b %Y}</time>'
        for day in sorted(set(dates[:1]+dates[-1:]))) or 'Date unavailable')+'</div>'
    (ROOT/'trial-sites.json').write_text(json.dumps(dict(coverage=scope,directory=url,records=rows),ensure_ascii=False,indent=2))
    schema={'@context':'https://schema.org','@type':'CollectionPage','inLanguage':'en-AU','url':url,'name':title,
        'description':desc,'citation':refs,'mainEntity':{'@type':'ItemList','itemListElement':[
        {'@type':'ListItem','position':n,'url':x['link'],'name':x['cancer']+' · '+x['name']+' · '+x['state']} for n,x in enumerate(rows,1)]}}
    jump=''.join(f'<a href="#{code.lower()}">{code}</a>' for code in states)
    body=''
    for code,state in states.items():
        items=[r for r in rows if r['state']==code]
        body+=f'<section id="{code.lower()}"><h2>{state} cancer trials</h2>'
        if not items:
            body+='<p>Our sample has no sites here. Ask your care team about local trials or <a href="../interstate-cancer-trials/">explore interstate options</a>.</p>'
        for x in items:
            when=date.fromisoformat(x['listingChecked']).strftime('%d %b %Y')
            names=' · '.join(listed_site(x, site) for site in x['sites'])
            body+=f"""<article tabindex="-1" id="{x['link'].split('#')[1]}">
            <div class="meta"><b>{h(x['cancer'])}</b><span>{h(x['studyStatus'])}</span></div>
            <h3><a href="{h('../'+x['study'][len(BASE):])}">{h(x['name'])} →</a></h3>
            <p>{names}</p><small>{h(x['trialId'])} · <a href="{h(x['source'])}" rel="noreferrer">Source</a> · Checked {when}</small>
            <label class="appointment-choice" hidden><input type="checkbox" autocomplete="off" aria-label="{h('Add to appointment list: '+x['trialId']+' in '+code)}">Add to appointment list</label></article>"""
        body+='</section>'
    folder=ROOT/directory
    folder.mkdir(exist_ok=True)
    page=f"""<!doctype html><html lang="en-AU"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAgMTAwIiByb2xlPSJpbWciIGFyaWEtbGFiZWw9IlRyaWFsd2lzZSI+PHBhdGggZmlsbD0iIzg0MzQ1MiIgZD0iTTUgMTZRNSA5IDEyIDExTDMyIDE4UTQ2IDIzIDQ2IDM3VjkxTDE3IDgwUTUgNzYgNSA2NFoiLz48cGF0aCBmaWxsPSIjQjk1MjZCIiBkPSJNOTUgMTZROTUgOSA4OCAxMUw2OCAxOFE1NCAyMyA1NCAzN1Y5MUw4MyA4MFE5NSA3NiA5NSA2NFoiLz48cGF0aCBmaWxsPSIjRjZCMTkwIiBkPSJNNTQgNjZRNjUgMzkgOTUgMzRWNTFRNjkgNTQgNTQgODdaIi8+PC9zdmc+"><title>{title} | Trialwise</title><meta name="description" content="{desc}"><link rel="canonical" href="{url}">
    <meta property="og:title" content="{title}"><meta property="og:description" content="{desc}"><meta property="og:url" content="{url}"><meta property="og:image" content="{BASE}consult.webp">
    <link rel="stylesheet" href="../style.css"><link rel="stylesheet" href="../journey.css"><link rel="stylesheet" href="../discovery.css"><link rel="stylesheet" href="directory.css">
    <link rel="alternate" type="application/json" title="Australian cancer study sites" href="../trial-sites.json">
    <script type="application/ld+json">{dump(schema)}</script>
    <body class="hospital-directory"><header><div class="wrap row"><a class="brand" href="../"><img src="../trialwise.svg" width="438" height="100" alt="Trialwise"></a><a href="../cancer-clinical-trials/" class="resume">All cancers →</a></div></header>
    <main class="wrap twguide hospitals"><h1>Cancer trial hospitals in Australia</h1>{checked_bar}
    <p>{scope}</p>
    <div hidden id="filter"><label for="find">State, hospital, cancer or trial ID</label><input id="find" type="search" placeholder="Search listings" autocomplete="off">
    <div role="status" id="count"></div></div>
    {location_index(rows, folder)}
    {campus_check(rows)}
    {st_vincents_check(rows)}
    <details id="appointment-list" hidden>
      <summary>Appointment list (<span id="appointment-count">0</span>)</summary>
      <p>Choose listings for your care team. No account needed; selections clear on reload.</p>
      <p id="appointment-empty">Select a listing below to start.</p>
      <div id="appointment-sheet" hidden>
        <h2>Trialwise Australia · Trial appointment list</h2>
        <p>Study-wide status only. Confirm places, study group and eligibility with the hospital. Ask the team for the exact visit address before you travel.</p>
        <div class="appointment-actions"><button id="print-appointment" type="button">Print list</button><button id="clear-appointment" type="button">Clear list</button></div>
        <small>Keep printed copies private.</small>
        <ol id="appointment-rows"></ol>
        <p><strong>Before booking travel</strong><br>{CAMPUS_QUESTION}</p>
        <p><a href="../australian-clinical-trials-report/#checklist">Appointment question checklist</a> · <a href="https://www.australianclinicaltrials.gov.au/participants/what-you-should-know" rel="noreferrer">Australian Clinical Trials: questions to ask</a></p>
      </div>
    </details>
    <div class="regions">{jump}</div>
    {body}<div class="twgo"><a class="resume" href="../#locations">Browse by state →</a><a href="../how-trialwise-works/">How we select studies</a><a href="../how-trialwise-works/#privacy">Privacy</a><a href="../how-trialwise-works/#corrections">Corrections</a></div>
    <small>Trialwise · General information pending clinical review. <a href="../trial-sites.json">Study site data (JSON)</a></small></main>
    <script src="../study-briefs.js"></script><script src="directory.js"></script></body></html>"""
    (folder/'index.html').write_text(page)
    sitemap=ROOT/'sitemap.xml'
    xml=sitemap.read_text()
    if url not in xml:sitemap.write_text(xml.replace('</urlset>',f'<url><loc>{url}</loc></url>\n</urlset>'))
    for name,prefix in [('index.html','./'),('cancer-clinical-trials/index.html','../')]:
        f=ROOT/name
        html=f.read_text()
        if prefix+directory not in html:
            html=html.replace('<div class="twlinks">',f'<div class="twlinks"><a href="{prefix}{directory}">Cancer trial hospitals by state</a>',1)
            f.write_text(html)

def public_entry(html,slug):
    if 'how-trialwise-works/#corrections' not in html:
        html=html.replace('How we select studies</a>', 'How we select studies</a>'
            '<a href="../how-trialwise-works/#privacy">Privacy</a>'
            '<a href="../how-trialwise-works/#corrections">Corrections</a>')
    return html

def build():
    data=json.loads((ROOT/'cancer-research.json').read_text())['pages']
    file=ROOT/'public-guides.json'
    index=json.loads(file.read_text())
    for slug,d in data.items():
        path=slug+'-clinical-trials/'
        name=slug.replace('-',' ')
        url=BASE+path
        page=ROOT/path/'index.html'
        s=page.read_text()
        desc=h(d['description'])
        checked=date.fromisoformat(d['checked']).strftime('%d %B %Y').lstrip('0')
        refs=list(dict.fromkeys(r['url'] for group in ['trials','markers','papers'] for r in d[group]))
        entry=next(x for x in index['pages'] if x['url']==url)
        entry.update(summary=d['description'],sources=refs,updated=d['checked'],research=BASE+'cancer-research.json',sections=[url+'#'+i for i in ['studies','biomarkers','research','questions']])
        entry['topics'] = {
            'trials':[{'id':x['id'],'name':x['name'],'link':url+'#'+anchor(x['id'])} for x in d['trials']],
            'biomarkers':[{'name':x['name'],'link':url+'#marker-'+anchor(x['name'])} for x in d['markers']],
            'papers':[{'name':x['name'],'link':url+'#paper-'+anchor(x['name'])} for x in d['papers']]
        }
        s=re.sub(r'<!-- research:start -->.*?<!-- research:end -->','',s,flags=re.S)
        s=re.sub(r'<meta name=description content="[^"]*">',f'<meta name=description content="{desc}">',s)
        s=s.replace('<body>',f'<!-- research:start --><meta property="og:description" content="{desc}"><link rel="stylesheet" href="../research.css"><link rel="alternate" type="application/json" title="Trialwise cancer research" href="../cancer-research.json"><!-- research:end --><body>')
        s=re.sub(r'<main[^>]*>',f'<main class="focus" data-cancer="{slug}">',s,count=1)
        s=re.sub(r'</h1><p>.*?</p>',lambda m:f'</h1><p>{h(d["intro"])}</p>',s,count=1)
        states={'NSW':'New South Wales','QLD':'Queensland','ACT':'Australian Capital Territory','VIC':'Victoria','SA':'South Australia','TAS':'Tasmania','WA':'Western Australia','NT':'Northern Territory'}
        block=f"""<!-- research:start --><div class="wrap">
        <div class="jump" role="navigation" aria-label="On this page"><a href="#studies">Trials and hospitals</a><a href="#biomarkers">Biomarkers</a><a href="#research">New research</a><a href="#questions">Questions</a></div>
        <div class="hub" id="studies"><h2>Australian {name} trials and hospitals</h2>
        <p>These are selected examples. Hospital lists are selected from the cited source snapshot and may be incomplete. Open the source to check the current full list before arranging travel.</p>
        <div class="duo">{''.join(map(trial,d['trials']))}</div>
        <small class="scope">Listings checked {checked} · Hospital places unconfirmed · <a href="../cancer-trial-hospitals/">Hospitals by state</a></small></div>
        {breast_hospitals() if slug == 'breast-cancer' else ''}<div class="hub" id="biomarkers"><h2>Biomarkers in {name}</h2>
        <p>A biomarker is a feature that can be measured in a test. You can search without these results.</p>
        <div class="duo">{''.join(marker(m, slug) for m in d['markers'])}</div></div>
        <div class="hub" id="research"><h2>Recent {name} research</h2>
        <p>These published findings are separate from the trial listings above. Your care team can explain how they apply to you.</p>
        <div class="duo">{''.join(map(paper,d['papers']))}</div>
        <small class="scope">Prepared by Trialwise · {checked} · General information, pending independent clinical review.</small></div>
        <div class="actionline"><div><h2>Find {name} studies</h2><p>Filter published listings by state and study status.</p></div><button type="button" class="resume" data-finder="{slug}" hidden>Start the study finder →</button></div>
        <script defer src="../finder.js"></script></div><!-- research:end -->"""
        related={'skin-cancer':['melanoma'],'melanoma':['skin-cancer'],'lymphoma':['leukaemia','multiple-myeloma'],'leukaemia':['lymphoma','multiple-myeloma'],'multiple-myeloma':['lymphoma','leukaemia']}
        if slug in related:
            links=''.join(f'<a href="../{other}-clinical-trials/">{other.replace("-"," ").capitalize()} clinical trials</a>' for other in related[slug])
            s=s.replace('<h3>Useful guides</h3><div class="twlinks">', '<h3>Useful guides</h3><div class="twlinks"><!-- research:start -->'+links+'<!-- research:end -->')
        s=s.replace('<div class="wrap twprepare">',block+'<div class="wrap twprepare">')
        faq=f'<!-- research:start --><details><summary>{h(d["question"])}</summary><p>{h(d["answer"])}</p></details><!-- research:end -->'
        s=s.replace('<h2>Questions you may have</h2><div>','<h2>Questions you may have</h2><div>'+faq)
        schema=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',s)[1])
        schema.update({'@type':'MedicalWebPage','dateModified':d['checked'],'description':d['description'],'about':{'@type':'MedicalCondition','name':name.capitalize()},'audience':{'@type':'PeopleAudience','audienceType':'Patients and carers in Australia'},'citation':refs,
        'mainEntity':{'@type':'ItemList','name':'Selected Australian '+name+' trials','itemListElement':[{'@type':'ListItem','position':i+1,'item':{'@type':'MedicalTrial','@id':url+'#'+anchor(x['id']),'name':x['name'],'identifier':x['id'],'url':x['url'],'description':x['summary'],'studyLocation':[{'@type':'AdministrativeArea','name':states[code]} for code in sorted({site.split(', ')[-1] for site in x['sites']})]}} for i,x in enumerate(d['trials'])]},
        'mentions':[{'@type':'DefinedTerm','@id':url+'#marker-'+anchor(x['name']),'name':x['name'],'description':x['text']} for x in d['markers']]+[paper_schema(url,x) for x in d['papers']]+[{'@type':'Hospital','name':site.rsplit(', ',1)[0],'address':{'@type':'PostalAddress','addressRegion':site.split(', ')[-1],'addressCountry':'AU'}} for site in sorted({site for t in d['trials'] for site in t['sites']})]})
        s=re.sub(r'<script type="application/ld\+json">.*?</script>',lambda m:'<script type="application/ld+json">'+dump(schema)+'</script>',s,count=1)
        page.write_text(public_entry(s,slug))
    hospitals(data,index)
    if __package__:
        from .teletrial_networks import build_networks
    else:
        from teletrial_networks import build_networks
    build_networks(ROOT)
    if __package__:
        from .site_navigation import render
    else:
        from site_navigation import render
    render(ROOT / "cancer-trial-hospitals" / "index.html")
    if __package__:
        from .data_library import build_library
        from .public_index import build_index
        from .research_tracker import build_tracker
    else:
        from data_library import build_library
        from public_index import build_index
        from research_tracker import build_tracker
    build_index(ROOT)
    build_tracker(ROOT,index,data)
    file.write_text(json.dumps(index,ensure_ascii=False,indent=2))
    build_library(ROOT)
if __name__=='__main__':
    build()
