/* Trialwise: patient-facing cancer trial finder for Australia.
   Data: ClinicalTrials.gov API v2 (live, CORS-enabled) + an ANZCTR export snapshot (data/anzctr.json). */
(() => {
  "use strict";
  const API = "https://clinicaltrials.gov/api/v2/studies";
  const FIELDS = [
    "NCTId","SecondaryId","BriefTitle","OfficialTitle","Acronym","OverallStatus","LastUpdatePostDate","StartDate","Phase",
    "BriefSummary","Condition","InterventionName","InterventionType","EligibilityCriteria",
    "MinimumAge","MaximumAge","Sex","LeadSponsorName","LeadSponsorClass",
    "CentralContactName","CentralContactPhone","CentralContactEMail",
    "LocationFacility","LocationCity","LocationState","LocationCountry","LocationStatus",
    "LocationContactName","LocationContactPhone","LocationContactEMail",
    "DesignAllocation","EnrollmentCount"
  ].join(",");
  const STALE_MONTHS = 12;

  // ---------- quiz content ----------
  const CANCERS = {
    breast: ["Breast cancer", "breast cancer OR breast carcinoma OR breast neoplasm"],
    lung: ["Lung cancer", "lung cancer OR NSCLC OR small cell lung"],
    prostate: ["Prostate cancer", "prostate cancer"],
    bowel: ["Bowel cancer", "colorectal cancer OR colon cancer OR rectal cancer"],
    blood: ["Blood cancer", "leukemia OR leukaemia OR lymphoma OR myeloma"],
    pancreas: ["Pancreatic cancer", "pancreatic cancer"],
    melanoma: ["Melanoma or skin cancer", "melanoma OR skin cancer OR cutaneous squamous OR merkel"],
    ovary: ["Ovarian cancer", "ovarian cancer OR fallopian tube cancer OR peritoneal cancer"],
    uterus: ["Uterine or cervical cancer", "endometrial cancer OR uterine cancer OR cervical cancer"],
    brain: ["Brain tumour", "glioma OR glioblastoma OR brain tumor"],
    kidney: ["Kidney cancer", "renal cell carcinoma OR kidney cancer"],
    bladder: ["Bladder cancer", "bladder cancer OR urothelial carcinoma"],
    stomach: ["Stomach or oesophageal cancer", "gastric cancer OR esophageal cancer OR gastroesophageal"],
    liver: ["Liver or bile duct cancer", "hepatocellular carcinoma OR liver cancer OR cholangiocarcinoma OR biliary"],
    headneck: ["Head and neck cancer", "head and neck cancer OR oropharyngeal OR nasopharyngeal OR laryngeal"],
    thyroid: ["Thyroid cancer", "thyroid cancer"],
    sarcoma: ["Sarcoma", "sarcoma"],
    meso: ["Mesothelioma", "mesothelioma"],
    unsure: ["Any cancer", "cancer OR neoplasm OR tumor OR carcinoma OR lymphoma OR leukemia OR myeloma OR melanoma OR sarcoma"]
  };
  const STATES = [["NSW","New South Wales"],["VIC","Victoria"],["QLD","Queensland"],["WA","Western Australia"],
    ["SA","South Australia"],["TAS","Tasmania"],["ACT","Australian Capital Territory"],["NT","Northern Territory"]];
  const QUIZ = [
    { key: "cancer", label: "Cancer details", title: "What type of cancer do you have?", help: "You don't need to know the exact medical name.", grid: true,
      options: [["breast","Breast cancer"],["lung","Lung cancer"],["prostate","Prostate cancer"],["bowel","Bowel cancer"],
        ["blood","Blood cancer"],["pancreas","Pancreatic cancer"],["other","Another cancer"],["unsure","I'm not sure"]] },
    { key: "cancerOther", label: "Cancer details", title: "Which one is closest?", help: "Pick the nearest match. Your doctor can confirm later.", grid: true, onlyIf: a => a.cancer === "other",
      options: [["melanoma","Melanoma or skin"],["ovary","Ovary"],["uterus","Uterus or cervix"],["brain","Brain"],["kidney","Kidney"],["bladder","Bladder"],
        ["stomach","Stomach or oesophagus"],["liver","Liver or bile duct"],["headneck","Head and neck"],["thyroid","Thyroid"],["sarcoma","Sarcoma"],["meso","Mesothelioma"],["unsure","Something else"]] },
    { key: "spread", label: "Your situation", title: "What have you been told about your cancer?", help: "You don't need to know your cancer stage.",
      options: [["local","It has not spread"],["nearby","It has spread to nearby areas"],["distant","It has spread to other parts of my body"],["back","It has come back after treatment"],["unsure","I'm not sure"]] },
    { key: "treated", label: "Treatment and location", title: "Your treatment and location", help: "We'll show trials with a site in your state first. Travel help is sometimes available.",
      groups: [
        { key: "treated", title: "Have you started cancer treatment?",
          options: [["no","No, I've recently been diagnosed"],["current","Yes, I'm receiving treatment"],["past","I've had treatment in the past"],["unsure","I'm not sure"]] },
        { key: "state", title: "Where would you like to take part?", grid: true, postcode: true,
          options: STATES.map(([c]) => [c, c]).concat([["any","Anywhere"]]) }
      ] }
  ];

  const PHASE = {
    EARLY_PHASE1: ["Early phase 1", "A very first study in a small number of people"],
    PHASE1: ["Phase 1", "An early study mainly testing safety and dose"],
    PHASE2: ["Phase 2", "A study looking at how well a treatment works and its safety"],
    PHASE3: ["Phase 3", "A larger study often comparing a treatment with existing options"],
    PHASE4: ["Phase 4", "A study of an approved treatment in more people over time"],
    NA: ["", "A study that isn't testing a new medicine"]
  };
  const SPONSOR = { INDUSTRY: "a company", OTHER: "a hospital, university or research group", NETWORK: "a research network",
    NIH: "a government agency", FED: "a government agency", OTHER_GOV: "a government agency", INDIV: "an individual researcher" };
  const ANZ_SPONSOR = { "university": "OTHER", "hospital": "OTHER", "other collaborative groups": "NETWORK", "commercial sector/industry": "INDUSTRY",
    "government body": "OTHER_GOV", "charities/societies/foundations": "OTHER", "individual": "INDIV" };

  // ---------- state ----------
  const LS = { profile: "tw.profile.v2", short: "tw.shortlist", account: "tw.account", photos: "tw.sitephotos.v1" };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  let profile = load(LS.profile, null);
  let shortlist = load(LS.short, {});
  let account = load(LS.account, null);
  let results = [], fetchedAt = null, lastKey = "";
  let answers = Object.assign({}, profile || {});
  let qi = 0;

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- glossary ----------
  const gKeys = Object.keys(window.GLOSSARY).sort((a, b) => b.length - a.length);
  const gRe = new RegExp("\\b(" + gKeys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")\\b", "gi");
  const gloss = text => esc(text).replace(gRe, m => {
    const def = window.GLOSSARY[m.toLowerCase()];
    return def ? `<abbr class="g" tabindex="0" data-def="${esc(def)}">${m}</abbr>` : m;
  });
  let tipEl = null;
  function showTip(el) {
    hideTip();
    tipEl = document.createElement("div"); tipEl.className = "tip"; tipEl.setAttribute("role", "tooltip"); tipEl.textContent = el.dataset.def;
    document.body.appendChild(tipEl);
    const r = el.getBoundingClientRect();
    tipEl.style.left = Math.max(8, Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - 316)) + "px";
    tipEl.style.top = (window.scrollY + r.bottom + 6) + "px";
  }
  function hideTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }
  document.addEventListener("mouseover", e => { if (e.target.matches?.("abbr.g")) showTip(e.target); });
  document.addEventListener("mouseout", e => { if (e.target.matches?.("abbr.g")) hideTip(); });
  document.addEventListener("focusin", e => { if (e.target.matches?.("abbr.g")) showTip(e.target); });
  document.addEventListener("focusout", hideTip);

  // ---------- helpers ----------
  function postcodeToState(pc) {
    const n = parseInt(pc, 10); if (!/^\d{4}$/.test(pc)) return "";
    if ((n >= 200 && n <= 299) || (n >= 2600 && n <= 2618) || (n >= 2900 && n <= 2920)) return "ACT";
    if (n >= 800 && n <= 999) return "NT";
    if (n >= 1000 && n <= 2999) return "NSW";
    if ((n >= 3000 && n <= 3999) || (n >= 8000 && n <= 8999)) return "VIC";
    if ((n >= 4000 && n <= 4999) || (n >= 9000 && n <= 9999)) return "QLD";
    if (n >= 5000 && n <= 5999) return "SA";
    if (n >= 6000 && n <= 6999) return "WA";
    if (n >= 7000 && n <= 7999) return "TAS";
    return "";
  }
  const stateName = c => (STATES.find(s => s[0] === c) || [])[1] || "";
  const stateCode = name => { const n = (name || "").toLowerCase().trim(); const s = STATES.find(([c, f]) => f.toLowerCase() === n || c.toLowerCase() === n); return s ? s[0] : ""; };
  const monthsSince = iso => { if (!iso) return 999; const d = new Date(iso + (iso.length === 7 ? "-01" : "")); return Math.max(0, Math.round((Date.now() - d) / (30.44 * 864e5))); };
  const fmtDate = iso => iso ? new Date(iso + (iso.length === 7 ? "-01" : "")).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : "unknown";
  const firstSentence = t => { const s = (t || "").replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+(\s|$)/); return s ? s[0].trim() : (t || "").slice(0, 240); };
  const cancerKey = p => p.cancer === "other" ? (p.cancerOther || "unsure") : (p.cancer || "unsure");
  const cancerLabel = p => CANCERS[cancerKey(p)][0];
  const cancerQuery = p => CANCERS[cancerKey(p)][1];
  const isANZ = t => t.source === "ANZCTR";
  const trialUrl = t => isANZ(t) ? `https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?ACTRN=${encodeURIComponent(t.id.replace(/^ACTRN/i, ""))}` : `https://clinicaltrials.gov/study/${t.id}`;

  function norm(st) {
    const p = st.protocolSection || {};
    const id = p.identificationModule || {}, s = p.statusModule || {}, d = p.descriptionModule || {};
    const des = p.designModule || {}, el = p.eligibilityModule || {}, sp = p.sponsorCollaboratorsModule || {};
    const cl = p.contactsLocationsModule || {}, ai = p.armsInterventionsModule || {};
    return {
      source: "CTGOV", id: id.nctId, secondaryIds: (id.secondaryIdInfos || []).map(x => x.id),
      title: id.briefTitle, officialTitle: id.officialTitle, acronym: id.acronym, status: s.overallStatus,
      updated: s.lastUpdatePostDateStruct?.date, phases: des.phases || [], allocation: des.designInfo?.allocation,
      enrol: des.enrollmentInfo?.count, summary: d.briefSummary || "", conditions: p.conditionsModule?.conditions || [],
      interventions: (ai.interventions || []).map(i => ({ name: i.name, type: i.type })),
      criteria: el.eligibilityCriteria || "", minAge: el.minimumAge, maxAge: el.maximumAge, sex: el.sex,
      sponsor: sp.leadSponsor?.name, sponsorClass: sp.leadSponsor?.class,
      central: (cl.centralContacts || []).filter(c => c.email || c.phone),
      au: (cl.locations || []).filter(l => l.country === "Australia").map(l => ({
        facility: l.facility, city: l.city, state: stateCode(l.state) || l.state || "", status: l.status,
        contacts: (l.contacts || []).filter(c => c.email || c.phone) }))
    };
  }
  async function fetchStudies(params) {
    const out = []; let token = null, pages = 0;
    do {
      const q = new URLSearchParams(Object.assign({ fields: FIELDS, pageSize: "500", format: "json" }, params));
      if (token) q.set("pageToken", token);
      const r = await fetch(API + "?" + q.toString());
      if (!r.ok) throw new Error("ClinicalTrials.gov returned " + r.status);
      const j = await r.json(); out.push(...(j.studies || []).map(norm)); token = j.nextPageToken; pages++;
    } while (token && pages < 4);
    return out;
  }

  // ---------- ANZCTR snapshot ----------
  let anz = null, anzLoaded = false;
  async function loadAnz() {
    if (anzLoaded) return anz; anzLoaded = true;
    try { const r = await fetch("data/anzctr.json", { cache: "no-cache" }); if (r.ok) anz = await r.json(); } catch {}
    if (anz) anz.trials = (anz.trials || []).map(t => Object.assign({}, t, {
      central: [], sponsorClass: ANZ_SPONSOR[(t.sponsorType || "").toLowerCase()] || "OTHER",
      interventions: (t.interventions || []).map(i => ({ name: i.name, type: /drug|biolog/i.test((i.codes || []).join(" ")) ? "DRUG" : /lifestyle|behaviour/i.test((i.codes || []).join(" ")) ? "BEHAVIORAL" : "OTHER" }))
    }));
    return anz;
  }
  const freshMonths = t => isANZ(t) ? monthsSince(anz?.snapshot) : monthsSince(t.updated);
  function anzMatches(p) {
    if (!anz) return [];
    const terms = cancerQuery(p).split(/\s+OR\s+/i).map(x => x.trim().toLowerCase()).filter(Boolean);
    return anz.trials.filter(t => { const hay = [t.title, t.summary, ...(t.conditions || [])].join(" ").toLowerCase(); return terms.some(x => hay.includes(x)); });
  }

  // ---------- plain-English layer ----------
  const BASKET = /solid tumou?r|neoplasm|multiple cancer|advanced cancer|various cancer/i;
  function plainTitle(t) {
    const types = new Set(t.interventions.map(i => i.type));
    const late = t.phases.includes("PHASE3"); const early = t.phases.some(p => /PHASE1|EARLY/.test(p));
    let what = "a new treatment", verb = "Testing";
    if (types.has("DRUG") || types.has("BIOLOGICAL")) { if (late) { verb = "Comparing"; what = "a treatment with current options"; } else if (early) what = "a new medicine in an early study"; }
    else if (types.has("RADIATION")) what = "a radiation therapy approach";
    else if (types.has("PROCEDURE")) what = "a surgery or procedure";
    else if (types.has("BEHAVIORAL")) what = "a support or lifestyle program";
    else if (types.has("DEVICE")) what = "a medical device";
    else if (types.has("DIAGNOSTIC_TEST")) what = "a new test or scan";
    const forWhom = BASKET.test(t.title + " " + t.conditions.join(" ")) ? "several cancer types" : cancerKey(profile || {}) === "unsure" ? "cancer" : cancerLabel(profile).toLowerCase();
    return `${verb} ${what} for ${forWhom}`;
  }
  function studyKind(t) {
    const ph = t.phases.map(p => (PHASE[p] || [p])[0]).filter(Boolean).join(" / ");
    const kind = t.phases.includes("NA") || !t.phases.length ? "Non-medicine study" : t.allocation === "RANDOMIZED" ? "Compares treatments by chance (randomised)" : "Experimental treatment study";
    return [ph, kind].filter(Boolean).join(" · ");
  }
  const liveSites = t => t.au.filter(l => !/COMPLETED|WITHDRAWN|TERMINATED/.test(l.status || ""));
  // Site status colour code: green recruiting, amber opening soon, grey not recruiting, red closed.
  function siteStatus(l, t) {
    const s = l.status || (isANZ(t) ? t.status : "") || "";
    if (s === "RECRUITING") return ["rec", "Recruiting"];
    if (s === "NOT_YET_RECRUITING") return ["soon", "Opening soon"];
    if (/COMPLETED|WITHDRAWN|TERMINATED|SUSPENDED/.test(s)) return ["closed", "Closed"];
    if (/ACTIVE_NOT_RECRUITING|ENROLLING_BY_INVITATION/.test(s)) return ["not", s === "ENROLLING_BY_INVITATION" ? "By invitation only" : "Not recruiting"];
    return ["unk", "Status not stated"];
  }
  const RANK = { rec: 0, soon: 1, unk: 2, not: 3, closed: 4 };
  const GENERIC = /^(research site|local institution|investigational site|study site|site\b|clinical site|\s*$)/i;
  function sitesFor(t) {
    const st = profile?.state;
    const seen = new Set();
    return t.au.filter(l => { const k = (l.facility + l.city + l.state).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
      .map(l => ({ ...l, ss: siteStatus(l, t) }))
      .sort((a, b) => RANK[a.ss[0]] - RANK[b.ss[0]] || (b.state === st) - (a.state === st) || (a.state || "").localeCompare(b.state || ""));
  }
  const siteName = l => GENERIC.test(l.facility || "") ? "Site name not published" : l.facility;
  const sitePlace = l => [l.city, l.state].filter(Boolean).join(", ") || "Australia";
  function nearestPlace(t) {
    const st = profile?.state; const live = liveSites(t);
    const mine = live.filter(l => l.state === st); const pick = (mine.length ? mine : live)[0];
    if (!pick) return "Australian site not named";
    const place = [pick.city, pick.state].filter(Boolean).join(", ") || pick.facility || "Australia";
    const more = live.length - 1; return place + (more > 0 ? ` + ${more} more site${more > 1 ? "s" : ""}` : "");
  }
  // Reasons come from the listing's wording only. Never a score or percentage.
  function reasons(t) {
    const p = profile || {}; const out = []; const text = [t.title, t.officialTitle, t.summary, t.criteria, ...t.conditions].join(" ");
    const states = [...new Set(t.au.map(l => l.state).filter(Boolean))];
    if (cancerKey(p) === "unsure") out.push(["q", "You weren't sure of the cancer type. Your doctor can check this one"]);
    else if (BASKET.test(t.title + " " + t.conditions.join(" "))) out.push(["ok", "Open to several cancer types, which may include yours"]);
    else out.push(["ok", "Matches your selected cancer type"]);
    if (!p.state || p.state === "any") out.push(["ok", `Runs in ${states.length || 1} Australian state${states.length > 1 ? "s" : ""}`]);
    else if (t.au.some(l => l.state === p.state)) out.push(["ok", "Within your preferred location"]);
    else out.push(["no", `Not in ${p.state} yet. Nearest sites: ${states.join(", ") || "not named"}`]);
    const spreadTrial = /metasta|advanced|stage iv|unresectable/i.test(text);
    const earlyTrial = /early[- ]stage|adjuvant|resectable|locali[sz]ed|non-metastatic/i.test(text);
    if (p.spread === "distant" || p.spread === "back") out.push(spreadTrial ? ["ok", "Includes people whose cancer has spread or come back"] : ["q", "Your cancer stage needs checking"]);
    else if (p.spread === "local" || p.spread === "nearby") out.push(earlyTrial && !/metasta/i.test(t.title) ? ["ok", "Includes people whose cancer hasn't spread far"] : spreadTrial ? ["q", "This trial seems to be for cancer that has spread. Check with your doctor"] : ["q", "Your cancer stage needs checking"]);
    else out.push(["q", "Your cancer stage needs checking"]);
    const prior = /previously treated|refractory|relapsed|progress(ed|ion) (on|after)|second[- ]line|prior (therapy|treatment)/i.test(text);
    const naive = /treatment[- ]na[iï]ve|untreated|newly diagnosed|first[- ]line|no prior/i.test(text);
    if ((p.treated === "current" || p.treated === "past") && prior) out.push(["ok", "Includes people who've had treatment before"]);
    else if (p.treated === "no" && naive) out.push(["ok", "Includes people who haven't started treatment"]);
    out.push(["q", "Previous treatment and test results need checking"]);
    return out;
  }
  const ICON = { ok: "&#10003;", q: "?", no: "&#8722;" };

  // ---------- contacts ----------
  function contactInfo(t) {
    if (isANZ(t)) {
      const fresh = monthsSince(anz?.snapshot) <= 2; const cs = (t.contacts || []).filter(c => !c.country || /australia/i.test(c.country));
      return { ok: fresh && cs.length > 0 && /RECRUITING/.test(t.status), sites: cs.length ? [{ facility: t.sponsor || "Trial team", city: "", contacts: cs }] : [], fresh };
    }
    const fresh = monthsSince(t.updated) <= STALE_MONTHS;
    const sites = t.au.filter(l => l.contacts.length && /RECRUITING/.test(l.status || ""));
    const mine = profile?.state ? sites.filter(l => l.state === profile.state) : [];
    return { ok: fresh && sites.length > 0, sites: (mine.length ? mine : sites).slice(0, 3), fresh };
  }
  function contactHTML(t) {
    const ci = contactInfo(t);
    if (ci.ok) return `<div class="contact"><b>Australian contact listed.</b> Talk to your doctor first. They can refer you directly.
      <ul>${ci.sites.map(s => s.contacts.slice(0, 2).map(c => `<li>${esc(s.facility)}${s.city ? ", " + esc(s.city) : ""}: ${esc(c.name || "Trial team")}${c.phone ? " · " + esc(c.phone) : ""}${c.email ? " · " + esc(c.email) : ""}</li>`).join("")).join("")}</ul>
      <span class="small">Messaging trial teams through Trialwise: coming soon.</span></div>`;
    return `<div class="contact soon"><b>Contact through your doctor.</b> ${!ci.fresh ? "This listing may be out of date." : "This listing doesn't name an Australian contact."} Messaging trial teams through Trialwise: coming soon.</div>`;
  }

  // ---------- hospital cover photos ----------
  // Looked up from Wikipedia in the visitor's browser (CORS via origin=*), cached on the device.
  // Only pages that read as a hospital/cancer centre are used; otherwise a plain gradient is shown.
  const WIKI = "https://en.wikipedia.org/w/api.php";
  const HOSP = /hospital|cancer|oncology|medical|health|clinic|centre|center|institute|infirmary|haematology|radiation|lifehouse/i;
  const photoCache = load(LS.photos, {});
  const photoJobs = {}; let wikiActive = 0; const wikiQueue = [];
  const photoKey = l => ((l.facility || "") + "|" + (l.city || "")).toLowerCase();
  function wikiRun() {
    while (wikiActive < 2 && wikiQueue.length) {
      const [l, done] = wikiQueue.shift(); wikiActive++;
      const q = new URLSearchParams({ action: "query", format: "json", origin: "*", generator: "search", gsrnamespace: "0", gsrlimit: "4",
        gsrsearch: `${l.facility} ${l.city || ""}`.trim(), prop: "pageimages|description", piprop: "thumbnail|name", pithumbsize: "960" });
      fetch(WIKI + "?" + q).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => {
        const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
        const words = (l.facility || "").toLowerCase().split(/\W+/).filter(w => w.length > 3 && !/hospital|centre|center|health|cancer|medical|institute|clinical|research|private|public/.test(w));
        const hit = pages.find(pg => pg.thumbnail && HOSP.test(pg.title + " " + (pg.description || "")) &&
          (!words.length || words.some(w => pg.title.toLowerCase().includes(w))));
        const v = hit ? { src: hit.thumbnail.source, page: hit.title, file: hit.pageimage } : null;
        photoCache[photoKey(l)] = v; save(LS.photos, photoCache); done(v);
      }).catch(() => done(null)) // network/rate-limit errors are not cached, so a later visit can retry
        .finally(() => { wikiActive--; wikiRun(); });
    }
  }
  function sitePhoto(l) {
    if (!l.facility || GENERIC.test(l.facility)) return Promise.resolve(null);
    const k = photoKey(l);
    if (k in photoCache) return Promise.resolve(photoCache[k]);
    return photoJobs[k] || (photoJobs[k] = new Promise(done => { wikiQueue.push([l, done]); wikiRun(); }));
  }

  // ---------- rotating site panel ----------
  const siteMap = new Map(); // trial id -> sorted site list
  const STATE_HUE = { NSW: "#0b1a5e,#3a5ee0", VIC: "#26346f,#6f86d9", QLD: "#4a1d3f,#a0506f", WA: "#5a3a00,#c7892b", SA: "#2f4a1e,#6f9a4a",
    TAS: "#1d3a3a,#4c8a8a", ACT: "#33285e,#7b6bd0", NT: "#5e2a14,#c46a3c" };
  function rotHTML(t) {
    const sites = sitesFor(t); siteMap.set(t.id, sites);
    if (!sites.length) return `<div class="site-rot empty"><div class="sr-media"><div class="sr-fb" style="--g:linear-gradient(135deg,#26346f,#6f86d9)"></div></div>
      <div class="sr-info"><span class="sr-name">Australian site not named</span><span class="sr-place">Ask the trial team where it runs</span></div></div>`;
    const counts = {}; sites.forEach(l => counts[l.ss[0]] = (counts[l.ss[0]] || 0) + 1);
    const states = [...new Set(sites.map(l => l.state).filter(Boolean))];
    return `<div class="site-rot" data-rot="${esc(t.id)}" data-i="0" tabindex="0" aria-label="Trial sites. ${sites.length} in Australia.">
      <div class="sr-media"><div class="sr-fb"></div><img alt="" referrerpolicy="no-referrer" decoding="async"><span class="sr-state"></span></div>
      <div class="sr-info" aria-live="polite">
        <span class="sr-badge"><i class="sdot"></i><span class="sr-status"></span></span>
        <span class="sr-name"></span><span class="sr-place"></span>
      </div>
      ${sites.length > 1 ? `<div class="sr-ctrl"><button class="sr-btn" data-rot-step="-1" aria-label="Previous site">&#8249;</button><span class="sr-count"></span><button class="sr-btn" data-rot-step="1" aria-label="Next site">&#8250;</button></div>
      <div class="sr-prog"><i></i></div>` : ""}
      <a class="sr-credit" target="_blank" rel="noopener" hidden></a>
    </div>
    <div class="site-sum">${sites.length} Australian site${sites.length > 1 ? "s" : ""}${states.length ? " in " + states.join(", ") : ""}:
      ${["rec", "soon", "not", "closed", "unk"].filter(k => counts[k]).map(k => `<span class="sum-${k}"><i class="sdot ${k}"></i>${counts[k]} ${{ rec: "recruiting", soon: "opening soon", not: "not recruiting", closed: "closed", unk: "status not stated" }[k]}</span>`).join("")}</div>`;
  }
  function siteListHTML(t) {
    const sites = siteMap.get(t.id) || sitesFor(t); if (!sites.length) return "";
    const li = (l, i) => `<li><button class="site-pick" data-rot-go="${esc(t.id)}" data-n="${i}"><i class="sdot ${l.ss[0]}" title="${l.ss[1]}"></i><span><b>${esc(siteName(l))}</b> ${esc(sitePlace(l))}</span><em class="s-${l.ss[0]}">${l.ss[1]}</em></button></li>`;
    return `<ul class="site-list">${sites.slice(0, 4).map(li).join("")}</ul>` +
      (sites.length > 4 ? `<details class="more-sites"><summary>Show all ${sites.length} sites</summary><ul class="site-list">${sites.slice(4).map((l, i) => li(l, i + 4)).join("")}</ul></details>` : "");
  }
  function showSite(el, i, noPhoto) {
    const sites = siteMap.get(el.dataset.rot); if (!sites || !sites.length) return;
    i = (i + sites.length) % sites.length; el.dataset.i = i; const l = sites[i];
    el.querySelector(".sr-name").textContent = siteName(l);
    el.querySelector(".sr-place").textContent = sitePlace(l);
    el.querySelector(".sr-status").textContent = l.ss[1];
    el.querySelector(".sr-badge").className = "sr-badge " + l.ss[0];
    el.querySelector(".sr-state").textContent = l.state || "AU";
    const cnt = el.querySelector(".sr-count"); if (cnt) cnt.textContent = `Site ${i + 1} of ${sites.length}`;
    const prog = el.querySelector(".sr-prog i"); if (prog) { prog.style.animation = "none"; void prog.offsetWidth; prog.style.animation = ""; }
    el.closest(".tcard")?.querySelectorAll(".site-pick").forEach(b => b.classList.toggle("on", +b.dataset.n === i));
    el.querySelector(".sr-fb").style.setProperty("--g", `linear-gradient(135deg,${STATE_HUE[l.state] || "#26346f,#6f86d9"})`);
    const img = el.querySelector("img"), cr = el.querySelector(".sr-credit");
    img.classList.remove("in"); cr.hidden = true;
    if (noPhoto) return; el.dataset.ph = "1";
    sitePhoto(l).then(ph => {
      if (+el.dataset.i !== i || !ph) return;
      const pre = new Image(); pre.referrerPolicy = "no-referrer";
      pre.onload = () => { if (+el.dataset.i !== i) return; img.src = ph.src; img.classList.add("in");
        cr.href = "https://en.wikipedia.org/wiki/" + encodeURIComponent((ph.file ? "File:" + ph.file : ph.page).replace(/ /g, "_"));
        cr.textContent = "Photo: Wikipedia"; cr.title = `${ph.page}. Image licence on Wikipedia`; cr.hidden = false; };
      pre.src = ph.src;
    });
    const nx = sites[(i + 1) % sites.length]; if (nx !== l) sitePhoto(nx); // warm the next photo
  }
  const REDUCED = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const visibleRots = new Set();
  const rotObs = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return visibleRots.delete(e.target); visibleRots.add(e.target); if (!e.target.dataset.ph) showSite(e.target, +e.target.dataset.i); }), { threshold: 0.4 }) : null;
  function initRotators(root) {
    root.querySelectorAll(".site-rot[data-rot]").forEach(el => {
      showSite(el, 0, !!rotObs); rotObs?.observe(el);
      if (REDUCED) el.classList.add("still");
      const pause = on => () => el.classList.toggle("paused", on);
      el.addEventListener("mouseenter", pause(true)); el.addEventListener("mouseleave", pause(false));
      el.addEventListener("focusin", pause(true)); el.addEventListener("focusout", pause(false));
    });
  }
  setInterval(() => {
    if (REDUCED || document.hidden) return;
    visibleRots.forEach(el => { if (!el.isConnected) return visibleRots.delete(el);
      if (!el.classList.contains("paused") && (siteMap.get(el.dataset.rot) || []).length > 1) showSite(el, +el.dataset.i + 1); });
  }, 4000);

  // ---------- result card ----------
  function freshLine(t) {
    if (isANZ(t)) return `Australian registry · checked ${fmtDate(anz?.snapshot)}`;
    const m = monthsSince(t.updated);
    return m > STALE_MONTHS ? `<span class="warn-text">Not updated for ${m} months: may be out of date</span>` : `Updated ${m <= 1 ? "this month" : m + " months ago"}`;
  }
  const bookmark = on => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  function trialHTML(t, opts = {}) {
    const saved = !!shortlist[t.id];
    const sk = t.status === "RECRUITING" ? "rec" : t.status === "NOT_YET_RECRUITING" ? "soon" : /COMPLETED|WITHDRAWN|TERMINATED|SUSPENDED/.test(t.status || "") ? "closed" : "not";
    const status = `<span class="pill st-${sk}"><i class="sdot ${sk}"></i>${sk === "rec" ? "Recruiting" : sk === "soon" ? "Opening soon" : esc((t.status || "Unknown").replace(/_/g, " ").toLowerCase().replace(/^./, c => c.toUpperCase()))}</span>`;
    const changed = opts.changed ? `<span class="pill bad">Status changed since you saved it</span>` : "";
    const ages = (t.minAge || t.maxAge) ? `${t.minAge || "any age"} to ${t.maxAge || "no upper limit"}`.replace(/ Years/g, "") : "Any age";
    const tested = [...new Set(t.interventions.map(i => i.name).filter(Boolean))].slice(0, 3).join(", ");
    const lastPhase = PHASE[t.phases[t.phases.length - 1]];
    return `<article class="tcard st-${sk}" data-id="${t.id}">
      <div class="tc-top">${status}${changed}<span class="tc-fresh">${freshLine(t)}</span>
        <button class="bm" data-save="${t.id}" aria-pressed="${saved}" aria-label="Save to shortlist" title="Save to shortlist">${bookmark(saved)}</button></div>
      ${rotHTML(t)}
      <h3 class="tc-title">${esc(plainTitle(t))}</h3>
      <p class="tc-kind">${esc(studyKind(t))}</p>
      <div class="tc-sec"><h4>Where it runs</h4>${siteListHTML(t)}</div>
      <div class="tc-sec"><h4>What is this trial about?</h4><p>${gloss(firstSentence(t.summary) || t.title)}</p>${tested ? `<p class="small">Testing: ${esc(tested)}</p>` : ""}</div>
      <div class="tc-sec"><h4>Why this trial appeared</h4><ul class="why">${reasons(t).map(([k, txt]) => `<li class="r-${k}"><span class="ic" aria-hidden="true">${ICON[k]}</span>${esc(txt)}</li>`).join("")}</ul></div>
      <div class="tc-sec"><h4>What would taking part involve?</h4>
        <dl class="involve"><dt>Hospital visits</dt><dd>Not yet confirmed</dd><dt>Travel assistance</dt><dd>Ask the study team</dd><dt>Study length</dt><dd>Not yet confirmed</dd>${t.enrol ? `<dt>People taking part</dt><dd>About ${Number(t.enrol).toLocaleString("en-AU")}</dd>` : ""}<dt>Who can join</dt><dd>${esc(ages)}${t.sex && !/^(all|both)/i.test(t.sex) ? ", " + esc(t.sex.toLowerCase().replace(/s$/, "")) + " only" : ""}</dd></dl></div>
      <button class="btn-big primary" data-prepare="${t.id}">Prepare questions for my doctor</button>
      <details class="full"><summary class="btn-big">View full trial information</summary>
        <div class="full-body">
          <p><b>Official title:</b> ${gloss(t.officialTitle || t.title)}</p>
          <p><b>Trial ID:</b> <a href="${trialUrl(t)}" target="_blank" rel="noopener">${t.id}</a>${isANZ(t) ? " (Australian registry, ANZCTR)" : " (ClinicalTrials.gov)"} · Run by ${esc(t.sponsor || "not stated")}${SPONSOR[t.sponsorClass] ? ", " + SPONSOR[t.sponsorClass] : ""}</p>
          ${lastPhase && lastPhase[1] ? `<p><b>Phase:</b> ${esc(lastPhase[1])}.</p>` : ""}
          <h4>Description</h4><p>${gloss(t.summary)}</p>
          <h4>Who can and can't join (original wording)</h4><div class="criteria">${gloss(t.criteria)}</div>
          ${contactHTML(t)}
        </div></details>
      <p class="tc-note">A trial showing up here doesn't confirm you're eligible, or that the treatment is right for you.</p>
    </article>`;
  }

  // ---------- results ----------
  function applyFilters() {
    const p = profile || {}; const other = $("#otherStates").checked || !p.state || p.state === "any";
    let hidden = 0;
    const list = results.filter(t => {
      if (!$("#incSoon").checked && t.status !== "RECRUITING") return false;
      if (!other && !t.au.some(l => l.state === p.state)) { hidden++; return false; }
      return true;
    });
    const fit = t => reasons(t).filter(r => r[0] === "ok").length;
    const near = t => t.au.some(l => l.state === p.state) ? 1 : 0;
    list.sort((a, b) => near(b) - near(a) || fit(b) - fit(a) || freshMonths(a) - freshMonths(b));
    $("#list").innerHTML = list.length ? list.slice(0, shown).map(t => trialHTML(t)).join("") + (list.length > shown ? `<button class="btn-big more-btn" id="moreBtn">Show ${Math.min(20, list.length - shown)} more trials</button>` : "")
      : `<div class="empty card"><h3>No trials found with these answers right now</h3><p>Try showing trials in other states. New trials open often, so check back, and ask your doctor about trials not listed online.</p></div>`;
    const nAnz = list.filter(isANZ).length;
    $("#status").textContent = `${list.length} trial${list.length === 1 ? "" : "s"}` +
      (hidden ? ` · ${hidden} more in other states` : "") +
      ` · checked live at ${fetchedAt?.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" })}` +
      (nAnz ? ` · ${nAnz} from the Australian registry` : "");
    initRotators($("#list"));
    const mb = $("#moreBtn"); if (mb) mb.onclick = () => { shown += 20; applyFilters(); };
  }
  let shown = 20;
  function renderSourcesNote() {
    $("#anzNote").innerHTML = anz
      ? `Includes trials from <a href="https://www.anzctr.org.au/" target="_blank" rel="noopener">ANZCTR</a>, the Australian registry, from our copy dated <b>${fmtDate(anz.snapshot)}</b>. ANZCTR has no live feed, so confirm these trials' status with the trial team. Trials on both registries are shown once.`
      : `Some Australian trials are only on the Australian registry, <a href="https://www.anzctr.org.au/" target="_blank" rel="noopener">ANZCTR</a>. We haven't loaded a copy yet, so search there too.`;
  }
  function renderProfile() {
    const key = cancerKey(profile);
    $("#resTitle").textContent = key === "unsure" ? "Cancer trials in Australia" : `${cancerLabel(profile)} trials`;
    const sp = { local: "Not spread", nearby: "Spread nearby", distant: "Spread to other parts", back: "Came back after treatment" }[profile.spread];
    const tr = { no: "Not started treatment", current: "Receiving treatment", past: "Treated in the past" }[profile.treated];
    $("#profChip").textContent = [cancerLabel(profile), sp, tr, profile.state === "any" ? "Anywhere in Australia" : stateName(profile.state)].filter(Boolean).join(" · ");
  }
  async function search(force) {
    if (!profile) { location.hash = "#start"; return; }
    renderProfile();
    $("#otherStates").checked = !profile.state || profile.state === "any";
    const key = cancerKey(profile);
    shown = 20;
    if (!force && key === lastKey && results.length) return applyFilters();
    $("#list").innerHTML = ""; $("#status").textContent = "Checking for the latest trials…";
    try {
      results = await fetchStudies({ "query.cond": cancerQuery(profile), "query.locn": "Australia", "filter.overallStatus": "RECRUITING,NOT_YET_RECRUITING", sort: "LastUpdatePostDate:desc" });
      results = results.filter(t => t.au.some(l => /RECRUITING/.test(l.status || "") || !l.status));
      fetchedAt = new Date(); lastKey = key;
      await loadAnz();
      const clean = x => (x || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      const ids = new Set(results.flatMap(t => [t.id, ...(t.secondaryIds || [])].map(clean)));
      results = results.concat(anzMatches(profile).filter(t => ![t.id, ...(t.secondaryIds || [])].some(x => ids.has(clean(x)))));
      renderSourcesNote(); applyFilters();
    } catch (e) { $("#status").textContent = "We couldn't reach the trial registry just now (" + e.message + "). Please try again in a minute."; }
  }

  // ---------- shortlist ----------
  const updateCount = () => { $("#shortCount").textContent = Object.keys(shortlist).length; };
  function setSaved(id, on) {
    if (!on) delete shortlist[id];
    else if (!shortlist[id]) { const t = results.find(r => r.id === id); if (t) shortlist[id] = { t, savedAt: new Date().toISOString(), savedStatus: t.status }; }
    save(LS.short, shortlist); updateCount();
    document.querySelectorAll(`[data-save="${id}"]`).forEach(b => { b.setAttribute("aria-pressed", !!shortlist[id]); b.innerHTML = bookmark(!!shortlist[id]); });
  }
  const QUESTIONS = ["Do I meet the requirements to join any of these trials?", "How would each trial compare with my standard treatment options?",
    "Would joining affect other treatments I could have later?", "What extra visits, tests or travel would be involved, and are costs covered?",
    "Can you refer me, or contact the trial team for me?", "Are there trials not listed online that might suit me?"];
  const questionsHTML = () => `<div class="card qcard"><h3>Questions for my doctor</h3><ol>${QUESTIONS.map(q => `<li>${q}</li>`).join("")}</ol></div>`;
  function renderShortlist() {
    const items = Object.values(shortlist);
    $("#shortList").innerHTML = items.length ? questionsHTML() + items.map(x => trialHTML(x.t, { changed: x.savedStatus !== x.t.status })).join("")
      : `<div class="empty card"><h3>Nothing saved yet</h3><p>Tap the bookmark on any trial, or "Prepare questions for my doctor".</p><a class="btn primary" href="${profile ? "#results" : "#start"}">Find trials</a></div>`;
    initRotators($("#shortList"));
    const checked = items.map(x => x.checkedAt).filter(Boolean).sort().pop();
    $("#shortStatus").textContent = items.length ? `${items.length} saved · status last checked ${checked ? new Date(checked).toLocaleString("en-AU") : "when saved"}` : "";
  }
  async function recheck() {
    const ids = Object.keys(shortlist); if (!ids.length) return;
    $("#shortStatus").textContent = "Re-checking status…";
    try {
      const nct = ids.filter(id => /^NCT/i.test(id));
      let fresh = nct.length ? await fetchStudies({ "filter.ids": nct.join(",") }) : [];
      await loadAnz(); if (anz) fresh = fresh.concat(anz.trials.filter(t => shortlist[t.id]));
      const now = new Date().toISOString();
      fresh.forEach(t => { if (shortlist[t.id]) { shortlist[t.id].t = t; shortlist[t.id].checkedAt = now; } });
      save(LS.short, shortlist); renderShortlist();
    } catch (e) { $("#shortStatus").textContent = "Couldn't re-check just now: " + e.message; }
  }
  async function printSheet() {
    await recheck();
    const items = Object.values(shortlist);
    if (profile) renderProfile();
    const today = new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });
    $("#printSheet").innerHTML = `<h1>Clinical trials I'd like to discuss</h1>
      <p>Prepared ${today} with Trialwise (free, independent). Status re-checked when printed.</p>
      <p><b>About me:</b> ${esc($("#profChip").textContent || "Not given")}</p>
      <h3>My questions</h3><ol class="p-questions">${QUESTIONS.map(q => `<li>${q}</li>`).join("")}</ol>
      ${items.map((x, i) => { const t = x.t; const ci = contactInfo(t);
        return `<div class="p-trial"><h3>${i + 1}. ${esc(t.officialTitle || t.title)}</h3><table>
          <tr><td>Trial ID</td><td>${t.id} · ${isANZ(t) ? "anzctr.org.au" : "clinicaltrials.gov/study/" + t.id}</td></tr>
          <tr><td>Status</td><td>${esc((t.status || "").replace(/_/g, " ").toLowerCase())}${x.savedStatus !== t.status ? " (changed since saved)" : ""} · ${isANZ(t) ? "registry copy " + fmtDate(anz?.snapshot) : "updated " + fmtDate(t.updated)}</td></tr>
          <tr><td>Type</td><td>${esc(studyKind(t))} · run by ${esc(t.sponsor || "not stated")}</td></tr>
          <tr><td>Testing</td><td>${esc(t.interventions.slice(0, 5).map(i => i.name).join(", ") || "Not stated")}</td></tr>
          <tr><td>Australian sites</td><td>${esc(sitesFor(t).slice(0, 8).map(l => `${[siteName(l), l.city, l.state].filter(Boolean).join(", ")} (${l.ss[1].toLowerCase()})`).join("; ") || "Not named")}</td></tr>
          <tr><td>Contact</td><td>${ci.ok ? esc(ci.sites.map(s => s.contacts.slice(0, 1).map(c => `${s.facility}: ${c.name || ""} ${c.phone || ""} ${c.email || ""}`).join("")).join("; ")) : "No Australian contact listed. Referral through my doctor."}</td></tr>
        </table></div>`; }).join("")}
      <p style="font-size:9pt;color:#555">A trial listing is not a recommendation and does not confirm eligibility.</p>`;
    window.print();
  }

  // ---------- quiz ----------
  const steps = () => QUIZ.filter(q => !q.onlyIf || q.onlyIf(answers));
  const groupsOf = q => q.groups || [q];
  const stepDone = q => groupsOf(q).every(g => answers[g.key]);
  let accountScreen = false;
  function optsHTML(g) {
    return (g.postcode ? `<div class="q-pc"><label for="qPostcode">Postcode</label><input id="qPostcode" inputmode="numeric" maxlength="4" placeholder="e.g. 2010" value="${esc(answers.postcode || "")}"><span class="small">or choose a state</span></div>` : "") +
      `<div class="q-opts${g.grid ? " grid" : ""}${g.key === "state" ? " states" : ""}">` +
      g.options.map(([v, l]) => `<button class="q-opt${g.grid ? "" : " radio"}" data-k="${g.key}" data-v="${v}" aria-pressed="${answers[g.key] === v}"${g.key === "state" && v !== "any" ? ` title="${esc(stateName(v))}"` : ""}>${esc(l)}</button>`).join("") + `</div>`;
  }
  function renderQuiz() {
    const box = $("#qOptions");
    if (accountScreen) return renderAccount();
    $("#view-start").classList.remove("acct");
    const list = steps(); qi = Math.min(qi, list.length - 1); const q = list[qi];
    const main = list.filter(x => x.key !== "cancerOther"); const n = q.key === "cancerOther" ? 1 : main.indexOf(q) + 1;
    $("#qStep").textContent = `Step ${n} of ${main.length} · ${q.label}`;
    $("#qBar").style.width = (n / (main.length + 1) * 100) + "%";
    $("#qTitle").textContent = q.title; $("#qSub").textContent = ""; $("#qHelp").textContent = q.help;
    box.className = q.groups ? "q-groups" : "";
    box.innerHTML = q.groups ? q.groups.map(g => `<fieldset class="q-group"><legend>${esc(g.title)}</legend>${optsHTML(g)}</fieldset>`).join("") : optsHTML(q);
    const last = qi === list.length - 1;
    $("#qNext").textContent = last ? (account ? "Show my trials" : "Continue") : "Next";
    $("#qNext").classList.toggle("hidden", !((last || q.groups) && stepDone(q)));
    $("#qBack").style.visibility = qi === 0 ? "hidden" : "visible";
    const pc = $("#qPostcode");
    if (pc) pc.oninput = () => { answers.postcode = pc.value.trim(); const st = postcodeToState(answers.postcode); if (st) { answers.state = st;
      document.querySelectorAll('.q-opt[data-k="state"]').forEach(b => b.setAttribute("aria-pressed", b.dataset.v === st)); $("#qNext").classList.toggle("hidden", !stepDone(q)); } };
    $("#qTitle").focus?.();
  }
  function renderAccount() {
    $("#view-start").classList.add("acct");
    $("#qStep").textContent = "Last step · Your account"; $("#qBar").style.width = "100%";
    $("#qTitle").textContent = "Create your free account";
    $("#qSub").textContent = "Keep your answers and shortlist, and come back to new trials any time.";
    $("#qOptions").className = "acct-form";
    $("#qOptions").innerHTML = `<label for="acName">First name <span class="small">(optional)</span></label>
      <input id="acName" autocomplete="given-name" maxlength="40" placeholder="e.g. Sam" value="${esc(account?.name || "")}">
      <ul class="acct-points"><li>No email or password needed</li><li>Free, with no ads or drug company sponsors</li><li>Delete it any time from the About page</li></ul>
      <p class="small">Your account is saved privately in this browser on this device. Signing in on other devices: coming soon.</p>
      <button class="link-btn" id="acSkip">Continue without an account</button>`;
    $("#qHelp").textContent = "";
    $("#qNext").textContent = "Create account"; $("#qNext").classList.remove("hidden");
    $("#qBack").style.visibility = "visible";
    $("#acSkip").onclick = () => finishQuiz(false);
    $("#acName").onkeydown = e => { if (e.key === "Enter") finishQuiz(true); };
  }
  function choose(k, v) {
    const q = steps()[qi]; answers[k] = v;
    if (k === "cancer" && v !== "other") delete answers.cancerOther;
    if (k === "state") answers.postcode = postcodeToState(answers.postcode || "") === v ? answers.postcode : "";
    document.querySelectorAll(`.q-opt[data-k="${k}"]`).forEach(b => b.setAttribute("aria-pressed", b.dataset.v === v));
    if (q.groups || qi === steps().length - 1) { $("#qNext").classList.toggle("hidden", !stepDone(q)); if (q.groups && stepDone(q) && k === "state") $("#qNext").focus(); return; }
    setTimeout(() => { qi++; renderQuiz(); }, 160);
  }
  function next() {
    if (accountScreen) return finishQuiz(true);
    if (qi < steps().length - 1) { qi++; return renderQuiz(); }
    if (account) return finishQuiz(false);
    accountScreen = true; renderQuiz();
  }
  function finishQuiz(create) {
    if (create) { account = { name: ($("#acName")?.value || "").trim().slice(0, 40), createdAt: account?.createdAt || new Date().toISOString() }; save(LS.account, account); }
    profile = { ...answers }; save(LS.profile, profile); lastKey = ""; accountScreen = false; renderAccountUI(); location.hash = "#results";
  }
  function renderAccountUI() {
    document.querySelectorAll("[data-cta]").forEach(a => {
      if (account) { a.textContent = a.dataset.cta === "top" ? (account.name ? `Hi, ${account.name}` : "My trials") : "See my trials"; a.href = profile ? "#results" : "#start"; }
      else { a.textContent = "Create an account"; a.href = "#start"; }
    });
    const box = $("#acctAbout"); if (box) box.innerHTML = account
      ? `You created an account on this device on ${fmtDate(account.createdAt.slice(0, 10))}. <button class="link-btn" id="acDelete">Delete my account and saved trials</button>`
      : "You don't have an account on this device.";
    const del = $("#acDelete"); if (del) del.onclick = () => { if (confirm("Delete your account, answers and shortlist from this device?")) {
      [LS.account, LS.profile, LS.short].forEach(k => localStorage.removeItem(k)); account = null; profile = null; shortlist = {}; updateCount(); renderAccountUI(); } };
  }

  // ---------- routing ----------
  const VIEWS = ["home", "start", "results", "shortlist", "words", "about"];
  function route() {
    const [rawV, qs] = (location.hash || "#home").slice(1).split("?");
    let v = rawV; if (!VIEWS.includes(v)) v = "home";
    if (v === "results" && !profile) { location.hash = "#start"; return; }
    VIEWS.forEach(x => $("#view-" + x).classList.toggle("hidden", x !== v));
    document.querySelectorAll(".chrome").forEach(el => el.classList.toggle("hidden", v === "start"));
    document.querySelectorAll("[data-nav]").forEach(a => a.toggleAttribute("aria-current", a.dataset.nav === v));
    document.body.dataset.view = v;
    if (v === "start") {
      answers = {}; const pre = Object.fromEntries(new URLSearchParams(qs || ""));
      Object.assign(answers, pre);
      // Skip straight past any question answered by the link (e.g. a cancer-type card).
      accountScreen = false;
      qi = 0; const list = steps(); while (qi < list.length - 1 && groupsOf(list[qi]).every(g => pre[g.key])) qi++;
      renderQuiz();
    }
    if (v === "results") search(false);
    if (v === "shortlist") renderShortlist();
    hideTip(); window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  document.addEventListener("click", e => {
    const g = e.target.closest("abbr.g"); if (g) showTip(g); else hideTip();
    const o = e.target.closest(".q-opt"); if (o) return choose(o.dataset.k, o.dataset.v);
    const rs = e.target.closest("[data-rot-step]"); if (rs) { const el = rs.closest(".site-rot"); return showSite(el, +el.dataset.i + +rs.dataset.rotStep); }
    const rg = e.target.closest("[data-rot-go]"); if (rg) { const el = document.querySelector(`.tcard[data-id="${CSS.escape(rg.dataset.rotGo)}"] .site-rot`) || rg.closest(".tcard")?.querySelector(".site-rot"); if (el) { showSite(el, +rg.dataset.n); el.scrollIntoView({ block: "nearest", behavior: "smooth" }); } return; }
    const s = e.target.closest("[data-save]"); if (s) return setSaved(s.dataset.save, !shortlist[s.dataset.save]);
    const pr = e.target.closest("[data-prepare]"); if (pr) { setSaved(pr.dataset.prepare, true); location.hash = "#shortlist"; }
  });
  $("#qNext").onclick = next;
  $("#qBack").onclick = () => { if (accountScreen) { accountScreen = false; return renderQuiz(); } if (qi > 0) { qi--; renderQuiz(); } };
  ["#otherStates", "#incSoon"].forEach(s => $(s).addEventListener("change", applyFilters));
  $("#printBtn").onclick = printSheet;
  $("#recheckBtn").onclick = recheck;
  $("#clearBtn").onclick = () => { if (confirm("Remove all saved trials?")) { shortlist = {}; save(LS.short, shortlist); updateCount(); renderShortlist(); } };

  $("#wordsBody").innerHTML = Object.keys(window.GLOSSARY).filter(k => !/^(tumor|leukemia|randomized|solid tumor)$/.test(k)).sort()
    .map(k => `<tr><td>${esc(k.replace(/^./, c => c.toUpperCase()))}</td><td>${esc(window.GLOSSARY[k])}</td></tr>`).join("");

  fetch(API + "?" + new URLSearchParams({ "query.cond": CANCERS.unsure[1], "query.locn": "Australia", "filter.overallStatus": "RECRUITING", countTotal: "true", pageSize: "1", fields: "NCTId" }))
    .then(r => r.json()).then(j => { if (j.totalCount) $("#statTrials").textContent = j.totalCount.toLocaleString("en-AU"); }).catch(() => {});

  const RAIL = [["breast","#0b1a5e"],["lung","#26346f"],["prostate","#3a5ee0"],["bowel","#5b74d6"],["blood","#8a4b5e"],["pancreas","#4d6b8a"],["melanoma","#6b5a8e"],["ovary","#2f6f7a"],["unsure","#1d2124"]];
  $("#cancerRail").innerHTML = RAIL.map(([k, c]) => `<a class="r-card" href="#start?${k === "melanoma" || k === "ovary" ? "cancer=other&cancerOther=" + k : "cancer=" + k}"><div class="r-img" style="background:linear-gradient(160deg, ${c}, ${c}cc 60%, #8ea2e6)"><span>${esc(k === "unsure" ? "I'm not sure" : CANCERS[k][0])}</span></div><h3>${esc(k === "unsure" ? "Not sure yet" : CANCERS[k][0])}</h3><p class="muted">${k === "unsure" ? "See all cancer trials near you" : "See recruiting trials"}</p></a>`).join("");

  updateCount(); renderAccountUI(); route();
})();
