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
    { key: "treated", label: "Treatment history", title: "Have you started cancer treatment?", help: "",
      options: [["no","No, I've recently been diagnosed"],["current","Yes, I'm receiving treatment"],["past","I've had treatment in the past"],["unsure","I'm not sure"]] },
    { key: "state", label: "Location", title: "Where would you like to take part?", help: "We'll show trials with a site in your state first. Travel help is sometimes available.", grid: true, postcode: true,
      options: STATES.map(([c, n]) => [c, n]).concat([["any","Anywhere in Australia"]]) }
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
  const LS = { profile: "tw.profile.v2", short: "tw.shortlist" };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  let profile = load(LS.profile, null);
  let shortlist = load(LS.short, {});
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

  // ---------- result card ----------
  function freshLine(t) {
    if (isANZ(t)) return `Australian registry · checked ${fmtDate(anz?.snapshot)}`;
    const m = monthsSince(t.updated);
    return m > STALE_MONTHS ? `<span class="warn-text">Not updated for ${m} months: may be out of date</span>` : `Updated ${m <= 1 ? "this month" : m + " months ago"}`;
  }
  const bookmark = on => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  function trialHTML(t, opts = {}) {
    const saved = !!shortlist[t.id];
    const status = t.status === "RECRUITING" ? `<span class="pill good">Recruiting</span>` : t.status === "NOT_YET_RECRUITING" ? `<span class="pill soon">Opening soon</span>` : `<span class="pill bad">${esc((t.status || "Unknown").replace(/_/g, " ").toLowerCase())}</span>`;
    const changed = opts.changed ? `<span class="pill bad">Status changed since you saved it</span>` : "";
    const ages = (t.minAge || t.maxAge) ? `${t.minAge || "any age"} to ${t.maxAge || "no upper limit"}`.replace(/ Years/g, "") : "Any age";
    const tested = [...new Set(t.interventions.map(i => i.name).filter(Boolean))].slice(0, 3).join(", ");
    const lastPhase = PHASE[t.phases[t.phases.length - 1]];
    return `<article class="tcard" data-id="${t.id}">
      <div class="tc-top">${status}${changed}<span class="tc-fresh">${freshLine(t)}</span>
        <button class="bm" data-save="${t.id}" aria-pressed="${saved}" aria-label="Save to shortlist" title="Save to shortlist">${bookmark(saved)}</button></div>
      <h3 class="tc-title">${esc(plainTitle(t))}</h3>
      <p class="tc-place"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="10" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>${esc(nearestPlace(t))}</p>
      <p class="tc-kind">${esc(studyKind(t))}</p>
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
          <p><b>Australian sites:</b> ${liveSites(t).map(l => esc([l.facility, l.city, l.state].filter(Boolean).join(", "))).filter(Boolean).join("; ") || "Not named"}</p>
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
    $("#list").innerHTML = list.length ? list.map(t => trialHTML(t)).join("")
      : `<div class="empty card"><h3>No trials found with these answers right now</h3><p>Try showing trials in other states. New trials open often, so check back, and ask your doctor about trials not listed online.</p></div>`;
    const nAnz = list.filter(isANZ).length;
    $("#status").textContent = `${list.length} trial${list.length === 1 ? "" : "s"}` +
      (hidden ? ` · ${hidden} more in other states` : "") +
      ` · checked live at ${fetchedAt?.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" })}` +
      (nAnz ? ` · ${nAnz} from the Australian registry` : "");
  }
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
      : `<div class="empty card"><h3>Nothing saved yet</h3><p>Tap the bookmark on any trial, or "Prepare questions for my doctor".</p><a class="btn primary" href="#start">Find trials</a></div>`;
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
          <tr><td>Australian sites</td><td>${esc(liveSites(t).slice(0, 6).map(l => [l.facility, l.city, l.state].filter(Boolean).join(", ")).join("; ") || "Not named")}</td></tr>
          <tr><td>Contact</td><td>${ci.ok ? esc(ci.sites.map(s => s.contacts.slice(0, 1).map(c => `${s.facility}: ${c.name || ""} ${c.phone || ""} ${c.email || ""}`).join("")).join("; ")) : "No Australian contact listed. Referral through my doctor."}</td></tr>
        </table></div>`; }).join("")}
      <p style="font-size:9pt;color:#555">A trial listing is not a recommendation and does not confirm eligibility.</p>`;
    window.print();
  }

  // ---------- quiz ----------
  const steps = () => QUIZ.filter(q => !q.onlyIf || q.onlyIf(answers));
  function renderQuiz() {
    const list = steps(); qi = Math.min(qi, list.length - 1); const q = list[qi];
    const main = list.filter(x => x.key !== "cancerOther"); const n = q.key === "cancerOther" ? 1 : main.indexOf(q) + 1;
    $("#qStep").textContent = `Step ${n} of ${main.length} · ${q.label}`;
    $("#qBar").style.width = (n / main.length * 100) + "%";
    $("#qTitle").textContent = q.title; $("#qHelp").textContent = q.help;
    $("#qOptions").className = "q-opts" + (q.grid ? " grid" : "");
    $("#qOptions").innerHTML = (q.postcode ? `<div class="q-pc"><label for="qPostcode">Your postcode</label><input id="qPostcode" inputmode="numeric" maxlength="4" placeholder="e.g. 2010" value="${esc(answers.postcode || "")}"><span class="small">or choose a state</span></div>` : "") +
      q.options.map(([v, l]) => `<button class="q-opt${q.grid ? "" : " radio"}" data-v="${v}" aria-pressed="${answers[q.key] === v}">${esc(l)}</button>`).join("");
    const last = qi === list.length - 1;
    $("#qNext").textContent = last ? "Show me trials" : "Next";
    $("#qNext").classList.toggle("hidden", !(last && answers[q.key]));
    $("#qBack").style.visibility = qi === 0 ? "hidden" : "visible";
    const pc = $("#qPostcode");
    if (pc) pc.oninput = () => { answers.postcode = pc.value.trim(); const st = postcodeToState(answers.postcode); if (st) { answers.state = st;
      document.querySelectorAll(".q-opt").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === st)); $("#qNext").classList.remove("hidden"); } };
    $("#qTitle").focus?.();
  }
  function choose(v) {
    const q = steps()[qi]; answers[q.key] = v;
    if (q.key === "cancer" && v !== "other") delete answers.cancerOther;
    if (q.key === "state") answers.postcode = postcodeToState(answers.postcode || "") === v ? answers.postcode : "";
    document.querySelectorAll(".q-opt").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === v));
    if (qi === steps().length - 1) { $("#qNext").classList.remove("hidden"); return; }
    setTimeout(() => { qi++; renderQuiz(); }, 160);
  }
  function finishQuiz() { profile = { ...answers }; save(LS.profile, profile); lastKey = ""; location.hash = "#results"; }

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
      qi = 0; const list = steps(); while (qi < list.length - 1 && answers[list[qi].key] && pre[list[qi].key]) qi++;
      renderQuiz();
    }
    if (v === "results") search(false);
    if (v === "shortlist") renderShortlist();
    hideTip(); window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  document.addEventListener("click", e => {
    const g = e.target.closest("abbr.g"); if (g) showTip(g); else hideTip();
    const o = e.target.closest(".q-opt"); if (o) return choose(o.dataset.v);
    const s = e.target.closest("[data-save]"); if (s) return setSaved(s.dataset.save, !shortlist[s.dataset.save]);
    const pr = e.target.closest("[data-prepare]"); if (pr) { setSaved(pr.dataset.prepare, true); location.hash = "#shortlist"; }
  });
  $("#qNext").onclick = () => { if (qi < steps().length - 1) { qi++; renderQuiz(); } else finishQuiz(); };
  $("#qBack").onclick = () => { if (qi > 0) { qi--; renderQuiz(); } };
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

  updateCount(); route();
})();
