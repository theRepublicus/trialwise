// Deterministic, fictional registry fixtures for the acceptance tests.
// Every identifier uses a DEMO- prefix (or a fictional ACTRN126990000xx number);
// none of these are real trials, sites, people or contacts.

const loc = (facility, city, state, status, contacts = []) =>
  ({ facility, city, state, country: "Australia", ...(status ? { status } : {}), contacts });

// Build a ClinicalTrials.gov API v2 study object.
export function ctStudy(o) {
  return {
    protocolSection: {
      identificationModule: { nctId: o.id, briefTitle: o.title, officialTitle: o.official || o.title, acronym: o.acronym,
        secondaryIdInfos: (o.secondary || []).map(id => ({ id })) },
      statusModule: { overallStatus: o.status, lastUpdatePostDateStruct: { date: o.updated || "2026-11-20" } },
      designModule: { studyType: o.studyType || "INTERVENTIONAL", phases: o.phases || ["PHASE2"],
        designInfo: { allocation: o.allocation, primaryPurpose: o.purpose || "TREATMENT" },
        enrollmentInfo: o.enrol ? { count: o.enrol } : undefined },
      descriptionModule: { briefSummary: o.summary || "A fictional study used only for automated tests." },
      conditionsModule: { conditions: o.conditions || ["Breast Cancer"] },
      armsInterventionsModule: { interventions: o.interventions || [{ name: "DEMO-drug A", type: "DRUG" }] },
      eligibilityModule: { eligibilityCriteria: o.criteria ?? "Inclusion Criteria:\n\n* Adults\n\nExclusion Criteria:\n\n* Pregnancy",
        minimumAge: o.minAge, maximumAge: o.maxAge, sex: o.sex },
      sponsorCollaboratorsModule: { leadSponsor: { name: o.sponsor || "Example Research Group (fictional)", class: "OTHER" } },
      contactsLocationsModule: { locations: o.locations || [], centralContacts: [] }
    }
  };
}

const ADULT = { minAge: "18 Years" };

export const BREAST = [
  // T01: global recruiting; NSW site closed; VIC site recruiting.
  ctStudy({ id: "DEMO-T01", title: "DEMO T01 closed in NSW, recruiting in VIC", status: "RECRUITING", ...ADULT,
    locations: [loc("Example Hospital North", "Sydney", "New South Wales", "COMPLETED"), loc("Example Hospital South", "Melbourne", "Victoria", "RECRUITING")] }),
  // T02: global recruiting; NSW site active, not recruiting.
  ctStudy({ id: "DEMO-T02", title: "DEMO T02 active not recruiting in NSW", status: "RECRUITING", ...ADULT,
    locations: [loc("Example Hospital East", "Sydney", "New South Wales", "ACTIVE_NOT_RECRUITING")] }),
  // T03: NSW site not yet recruiting.
  ctStudy({ id: "DEMO-T03", title: "DEMO T03 opening soon in NSW", status: "NOT_YET_RECRUITING", ...ADULT,
    locations: [loc("Example Hospital West", "Newcastle", "New South Wales", "NOT_YET_RECRUITING")] }),
  // T04: global recruiting; NSW site status missing.
  ctStudy({ id: "DEMO-T04", title: "DEMO T04 NSW site status missing", status: "RECRUITING", ...ADULT,
    locations: [loc("Example Cancer Centre", "Wollongong", "New South Wales", null)] }),
  // T06: exclusion criteria mention metastatic disease; NSW recruiting.
  ctStudy({ id: "DEMO-T06", title: "DEMO T06 early breast cancer surgery study", status: "RECRUITING", ...ADULT,
    criteria: "Inclusion Criteria:\n\n* Early-stage breast cancer\n\nExclusion Criteria:\n\n* Metastatic disease\n* Previously treated with chemotherapy",
    locations: [loc("Example Hospital North", "Sydney", "New South Wales", "RECRUITING",
      [{ name: "Example Study Coordinator", phone: "02 0000 0000", email: "coordinator@example.org" }])] }),
  // T07: basket study, no verified breast condition.
  ctStudy({ id: "DEMO-T07", title: "DEMO T07 basket study in advanced solid tumours", status: "RECRUITING", ...ADULT,
    conditions: ["Advanced Solid Tumor"], phases: ["PHASE1"],
    locations: [loc("Example Hospital North", "Sydney", "New South Wales", "RECRUITING")] }),
  // T08: no ages, no logistics, planned enrolment only.
  ctStudy({ id: "DEMO-T08", title: "DEMO T08 missing ages", status: "RECRUITING", enrol: 400, allocation: "RANDOMIZED", phases: ["PHASE3"],
    locations: [loc("Example Hospital North", "Sydney", "New South Wales", "RECRUITING")] }),
  // T09: same study registered on ANZCTR as ACTRN12699000009.
  ctStudy({ id: "DEMO-T09", title: "DEMO T09 dual registered study", status: "RECRUITING", ...ADULT, secondary: ["ACTRN12699000009"],
    locations: [loc("Example Hospital North", "Sydney", "New South Wales", "RECRUITING")] }),
  // Observational study recruiting in NSW (title/type distinction).
  ctStudy({ id: "DEMO-T10", title: "DEMO T10 observational quality-of-life study", status: "RECRUITING", ...ADULT, studyType: "OBSERVATIONAL", phases: [],
    interventions: [], locations: [loc("Example Hospital East", "Sydney", "New South Wales", "RECRUITING")] }),
];

export const LUNG = [
  ctStudy({ id: "DEMO-L01", title: "DEMO L01 lung study", status: "RECRUITING", ...ADULT, conditions: ["Non-small Cell Lung Cancer"],
    locations: [loc("Example Hospital North", "Sydney", "New South Wales", "RECRUITING")] }),
];

export const XSS = [
  ctStudy({ id: "DEMO-X01", title: `<img src=x onerror="window.__xss=1">DEMO X01`, status: "RECRUITING", ...ADULT,
    summary: `<script>window.__xss=2</script>Summary`, criteria: `Inclusion Criteria:\n* <b onmouseover="window.__xss=3">bold</b>`,
    conditions: [`Breast Cancer <svg onload="window.__xss=4">`],
    locations: [loc(`<img src=x onerror="window.__xss=5">Hospital`, "Sydney", "New South Wales", "RECRUITING")] }),
];

export const ANZ = {
  source: "ANZCTR export", snapshot: "2026-11-30", count: 3,
  trials: [
    { source: "ANZCTR", id: "ACTRN12699000009", secondaryIds: ["DEMO-T09"], title: "DEMO T09 dual registered study (ANZCTR copy)",
      status: "RECRUITING", updated: null, phases: ["PHASE2"], summary: "Fictional.", conditions: ["Breast cancer"],
      interventions: [], criteria: "Inclusion criteria:\nAdults\n\nExclusion criteria:\nNone", minAge: "18 Years", maxAge: "", sex: "Both males and females",
      sponsor: "Example University (fictional)", sponsorType: "University", contacts: [],
      au: [{ facility: "Example Hospital North", city: "Sydney", state: "NSW", status: null, contacts: [] }] },
    { source: "ANZCTR", id: "ACTRN12699000011", secondaryIds: [], title: "DEMO A11 ANZCTR-only breast study",
      status: "RECRUITING", updated: null, phases: ["PHASE2"], summary: "Fictional ANZCTR-only study.", conditions: ["Breast cancer"],
      interventions: [], criteria: "Inclusion criteria:\nAdults\n\nExclusion criteria:\nNone", minAge: "", maxAge: "", sex: "",
      sponsor: "Example Hospital (fictional)", sponsorType: "Hospital", contacts: [],
      au: [{ facility: "Example Private Hospital", city: "Sydney", state: "NSW", status: null, contacts: [] }] },
    // Regression (audit round 2): condition says "Bowel cancer" (not "colorectal"), ID keeps ANZCTR's trailing "p",
    // registry status wording, a scientific title, and one site with no state.
    { source: "ANZCTR", id: "ACTRN12699000012p", secondaryIds: [], title: "DEMO A12 exercise program during bowel cancer treatment",
      officialTitle: "DEMO A12: a randomised controlled trial of supervised exercise in colorectal adenocarcinoma",
      status: "Recruiting", updated: null, phases: ["NA"], summary: "Fictional ANZCTR-only bowel study.", conditions: ["Bowel cancer"],
      interventions: [], criteria: "Inclusion criteria:\nAdults\n\nExclusion criteria:\nNone", minAge: "18 Years", maxAge: "", sex: "",
      sponsor: "Example University (fictional)", sponsorType: "University",
      contacts: [{ name: "Example Contact", email: "a12@example.org", phone: "", country: "Australia" }],
      au: [{ facility: "Example Regional Hospital", city: "", state: "", status: null, contacts: [] }] }
  ]
};
