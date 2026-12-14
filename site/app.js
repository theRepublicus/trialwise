/* Trialwise: patient-facing cancer trial finder for Australia.
   Data: ClinicalTrials.gov API v2 (CORS-enabled), fetched live on every search. */
(() => {
  "use strict";
  const API = "https://clinicaltrials.gov/api/v2/studies";
  const FIELDS = [
    "NCTId","BriefTitle","Acronym","OverallStatus","LastUpdatePostDate","StartDate","Phase",
    "BriefSummary","Condition","InterventionName","InterventionType","EligibilityCriteria",
    "MinimumAge","MaximumAge","Sex","LeadSponsorName","LeadSponsorClass",
    "CentralContactName","CentralContactPhone","CentralContactEMail",
    "LocationFacility","LocationCity","LocationState","LocationCountry","LocationStatus",
    "LocationContactName","LocationContactPhone","LocationContactEMail",
    "DesignAllocation","EnrollmentCount"
  ].join(",");
  const STALE_MONTHS = 12;

  // Plain names -> registry search terms
  const CANCERS = [
    ["Breast", "breast cancer OR breast carcinoma OR breast neoplasm"],
    ["Bowel (colorectal)", "colorectal cancer OR colon cancer OR rectal cancer"],
    ["Lung", "lung cancer OR NSCLC OR small cell lung"],
    ["Prostate", "prostate cancer"],
    ["Melanoma / skin", "melanoma OR skin cancer OR cutaneous squamous OR merkel"],
    ["Blood: leukaemia", "leukemia OR leukaemia"],
    ["Blood: lymphoma", "lymphoma"],
    ["Blood: myeloma", "myeloma"],
    ["Pancreas", "pancreatic cancer"],
    ["Ovary", "ovarian cancer OR fallopian tube cancer OR peritoneal cancer"],
    ["Uterus / cervix", "endometrial cancer OR uterine cancer OR cervical cancer"],
    ["Brain", "glioma OR glioblastoma OR brain tumor"],
    ["Kidney", "renal cell carcinoma OR kidney cancer"],
    ["Bladder / urinary", "bladder cancer OR urothelial carcinoma"],
    ["Stomach / oesophagus", "gastric cancer OR esophageal cancer OR gastroesophageal"],
    ["Liver / bile duct", "hepatocellular carcinoma OR liver cancer OR cholangiocarcinoma OR biliary"],
    ["Head and neck", "head and neck cancer OR oropharyngeal OR nasopharyngeal OR laryngeal"],
    ["Thyroid", "thyroid cancer"],
    ["Sarcoma", "sarcoma"],
    ["Mesothelioma", "mesothelioma"],
    ["Any advanced solid cancer", "advanced solid tumor OR metastatic solid tumor"],
    ["Other / not listed", null]
  ];
  const STATES = [
    ["NSW","New South Wales"],["VIC","Victoria"],["QLD","Queensland"],["WA","Western Australia"],
    ["SA","South Australia"],["TAS","Tasmania"],["ACT","Australian Capital Territory"],["NT","Northern Territory"]
  ];
  const TREATED = [["no","Not yet"],["yes","Yes"],["unsure","Not sure"]];
  const PHASE = {
    EARLY_PHASE1: ["Early phase 1", "Very first tests in a small number of people."],
    PHASE1: ["Phase 1", "Checks safety and the right dose. Usually small groups."],
    PHASE2: ["Phase 2", "Tests whether it works for this cancer, and keeps checking safety."],
    PHASE3: ["Phase 3", "Compares it with today's standard treatment, in larger groups."],
    PHASE4: ["Phase 4", "Studies an approved treatment in more people over time."],
    NA: ["No phase", "Not a medicine trial. Often tests a procedure, device, test or support program."]
  };
  const SPONSOR = {
    INDUSTRY: "Company-funded",
    OTHER: "Hospital, university or research group",
    NETWORK: "Research network",
    NIH: "Government (US)", FED: "Government (US)", OTHER_GOV: "Government",
    INDIV: "Individual researcher", AMBIG: "Not stated", UNKNOWN: "Not stated"
  };
  const ITYPE = {
    DRUG: "Medicine", BIOLOGICAL: "Biological medicine (e.g. antibody, vaccine, cell therapy)",
    RADIATION: "Radiation therapy", PROCEDURE: "Surgery or procedure", DEVICE: "Device",
    BEHAVIORAL: "Lifestyle or support program", DIAGNOSTIC_TEST: "Test or scan",
    GENETIC: "Gene-based treatment or test", DIETARY_SUPPLEMENT: "Supplement",
    COMBINATION_PRODUCT: "Combined treatment", OTHER: "Other"
  };

  // ---------- state ----------
  const LS = { profile: "tw.profile", short: "tw.shortlist" };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  let profile = load(LS.profile, null);
  let shortlist = load(LS.short, {});
  let results = [];
  let fetchedAt = null;
  let draft = Object.assign({ cancer: null, other: "", state: "", postcode: "", age: "", treated: "" }, profile || {});

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- glossary highlighting ----------
  const gKeys = Object.keys(window.GLOSSARY).sort((a, b) => b.length - a.length);
  const gRe = new RegExp("\\b(" + gKeys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")\\b", "gi");
  const gloss = text => esc(text).replace(gRe, m => {
    const def = window.GLOSSARY[m.toLowerCase()];
    return def ? `<abbr class="g" tabindex="0" data-def="${esc(def)}">${m}</abbr>` : m;
  });
  let tipEl = null;
  function showTip(el) {
    hideTip();
    tipEl = document.createElement("div");
    tipEl.className = "tip"; tipEl.setAttribute("role", "tooltip");
    tipEl.textContent = el.dataset.def;
    document.body.appendChild(tipEl);
    const r = el.getBoundingClientRect();
    tipEl.style.left = Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - 316) + "px";
    tipEl.style.top = (window.scrollY + r.bottom + 6) + "px";
  }
  function hideTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }
  document.addEventListener("mouseover", e => { if (e.target.matches("abbr.g")) showTip(e.target); });
  document.addEventListener("mouseout", e => { if (e.target.matches("abbr.g")) hideTip(); });
  document.addEventListener("focusin", e => { if (e.target.matches("abbr.g")) showTip(e.target); });
  document.addEventListener("focusout", hideTip);
  document.addEventListener("click", e => { if (e.target.matches("abbr.g")) showTip(e.target); else hideTip(); });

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
  const stateName = code => (STATES.find(s => s[0] === code) || [])[1] || "";
  const stateCode = name => { const n = (name || "").toLowerCase().trim();
    const s = STATES.find(([c, full]) => full.toLowerCase() === n || c.toLowerCase() === n); return s ? s[0] : ""; };
  const monthsSince = iso => { if (!iso) return 999; const d = new Date(iso + (iso.length === 7 ? "-01" : ""));
    return Math.max(0, Math.round((Date.now() - d) / (30.44 * 864e5))); };
  const ageYears = s => { if (!s) return null; const m = /([\d.]+)\s*(Year|Month|Week|Day)/i.exec(s); if (!m) return null;
    const v = parseFloat(m[1]); const u = m[2].toLowerCase();
    return u.startsWith("year") ? v : u.startsWith("month") ? v / 12 : u.startsWith("week") ? v / 52 : v / 365; };
  const fmtDate = iso => iso ? new Date(iso + (iso.length === 7 ? "-01" : "")).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : "unknown";
  const firstSentences = (t, n = 2) => { const s = (t || "").replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+(\s|$)/g); return s ? s.slice(0, n).join("").trim() : (t || "").slice(0, 300); };
  const cancerLabel = p => p.cancer === "Other / not listed" ? (p.other || "Other") : p.cancer;
  const cancerQuery = p => { const c = CANCERS.find(x => x[0] === p.cancer); return c && c[1] ? c[1] : (p.other || "cancer"); };

  // Normalise one API study into what the UI needs
  function norm(st) {
    const p = st.protocolSection || {};
    const id = p.identificationModule || {}, s = p.statusModule || {}, d = p.descriptionModule || {};
    const des = p.designModule || {}, el = p.eligibilityModule || {}, sp = p.sponsorCollaboratorsModule || {};
    const cl = p.contactsLocationsModule || {}, ai = p.armsInterventionsModule || {};
    const au = (cl.locations || []).filter(l => l.country === "Australia").map(l => ({
      facility: l.facility, city: l.city, state: stateCode(l.state) || l.state || "", status: l.status,
      contacts: (l.contacts || []).filter(c => c.email || c.phone)
    }));
    return {
      id: id.nctId, title: id.briefTitle, acronym: id.acronym, status: s.overallStatus,
      updated: s.lastUpdatePostDateStruct?.date, started: s.startDateStruct?.date,
      phases: des.phases || [], allocation: des.designInfo?.allocation, enrol: des.enrollmentInfo?.count,
      summary: d.briefSummary || "", conditions: p.conditionsModule?.conditions || [],
      interventions: (ai.interventions || []).map(i => ({ name: i.name, type: i.type })),
      criteria: el.eligibilityCriteria || "", minAge: el.minimumAge, maxAge: el.maximumAge, sex: el.sex,
      sponsor: sp.leadSponsor?.name, sponsorClass: sp.leadSponsor?.class,
      central: (cl.centralContacts || []).filter(c => c.email || c.phone), au
    };
  }

  async function fetchStudies(params) {
    const out = []; let token = null, pages = 0;
    do {
      const q = new URLSearchParams(Object.assign({ fields: FIELDS, pageSize: "500", format: "json" }, params));
      if (token) q.set("pageToken", token);
      const r = await fetch(API + "?" + q.toString());
      if (!r.ok) throw new Error("ClinicalTrials.gov returned " + r.status);
      const j = await r.json();
      out.push(...(j.studies || []).map(norm));
      token = j.nextPageToken; pages++;
    } while (token && pages < 4);
    return out;
  }

  // ---------- contact decision ----------
  // Open direct contact only when the listing names an Australian site contact,
  // that site is recruiting, and the listing was updated in the last 12 months.
  function contactInfo(t) {
    const fresh = monthsSince(t.updated) <= STALE_MONTHS;
    const sites = t.au.filter(l => l.contacts.length && (l.status === "RECRUITING" || l.status === "NOT_YET_RECRUITING"));
    const mine = profile?.state ? sites.filter(l => l.state === profile.state) : [];
    const use = (mine.length ? mine : sites).slice(0, 3);
    return { ok: fresh && use.length > 0, sites: use, fresh };
  }
  function mailto(t, c, site) {
    const subj = `Enquiry about ${t.id}${t.acronym ? " (" + t.acronym + ")" : ""}`;
    const body = `Hello ${c.name || "trial team"},\n\nI'm a patient interested in the trial ${t.id} ("${t.title}") at ${site.facility}.\n\nCould you tell me whether it is still recruiting at your site, and the best way for my oncologist to refer me?\n\nThank you.`;
    return `mailto:${c.email}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
  }
  function contactHTML(t) {
    const ci = contactInfo(t);
    if (ci.ok) {
      return `<div class="contact"><b>Australian site contact listed</b> <span class="small">· Talk to your oncologist first. They can refer you directly.</span>
        <ul style="margin:6px 0 0;padding-left:18px">${ci.sites.map(s => s.contacts.slice(0, 2).map(c =>
          `<li>${esc(s.facility)}, ${esc(s.city)}: ${esc(c.name || "Trial team")}${c.phone ? " · " + esc(c.phone) : ""}${c.email ? ` · <a href="${esc(mailto(t, c, s))}">Email</a>` : ""}</li>`).join("")).join("")}</ul>
        <div class="small" style="margin-top:6px">In-app messaging: coming soon.</div></div>`;
    }
    const why = !ci.fresh ? "This listing hasn't been updated in over 12 months, so contact details may be out of date."
      : "This listing doesn't name a contact at an Australian site.";
    const central = t.central.length ? `<details><summary>Sponsor's general contact (may be overseas)</summary><p class="small">${t.central.slice(0, 2).map(c =>
      `${esc(c.name || "")}${c.phone ? " · " + esc(c.phone) : ""}${c.email ? " · " + esc(c.email) : ""}`).join("<br>")}</p></details>` : "";
    return `<div class="contact soon"><b>Direct contact: coming soon.</b> ${why} Ask your oncologist to contact the trial team for you.${central}</div>`;
  }

  // ---------- render ----------
  function freshBadge(t) {
    const m = monthsSince(t.updated);
    if (m <= 6) return `<span class="badge good" title="Last updated ${fmtDate(t.updated)}">Updated ${m <= 1 ? "this month" : m + " months ago"}</span>`;
    if (m <= STALE_MONTHS) return `<span class="badge warn" title="Last updated ${fmtDate(t.updated)}">Updated ${m} months ago</span>`;
    return `<span class="badge bad" title="Last updated ${fmtDate(t.updated)}">Not updated for ${m} months: may be out of date</span>`;
  }
  function statusBadge(st) {
    return st === "RECRUITING" ? `<span class="badge good">Recruiting</span>`
      : st === "NOT_YET_RECRUITING" ? `<span class="badge accent">Opening soon</span>`
      : `<span class="badge bad">${esc((st || "Unknown").replace(/_/g, " ").toLowerCase())}</span>`;
  }
  function phaseText(t) {
    if (!t.phases.length) return ["Not stated", ""];
    const ps = t.phases.map(p => PHASE[p] || [p, ""]);
    return [ps.map(p => p[0]).join(" / "), ps[ps.length - 1][1]];
  }
  function testedText(t) {
    const by = {};
    t.interventions.forEach(i => { const k = ITYPE[i.type] || "Other"; (by[k] = by[k] || new Set()).add(i.name); });
    return Object.entries(by).map(([k, v]) => `${k}: ${[...v].slice(0, 4).map(esc).join(", ")}`).join("<br>") || "Not stated";
  }
  function sitesText(t) {
    const st = profile?.state; const live = t.au.filter(l => l.status !== "COMPLETED" && l.status !== "WITHDRAWN" && l.status !== "TERMINATED");
    const near = live.filter(l => l.state === st), far = live.filter(l => l.state !== st);
    const list = arr => arr.slice(0, 4).map(l => `${esc(l.facility || "Site")}, ${esc(l.city || "")}`).join("; ") + (arr.length > 4 ? ` +${arr.length - 4} more` : "");
    let h = "";
    if (st) h += near.length ? `<b>In ${st}:</b> ${list(near)}` : `<span class="small">No site in ${st} yet.</span>`;
    if (far.length) h += `${h ? "<br>" : ""}<span class="small">Other states: ${[...new Set(far.map(l => l.state || l.city))].join(", ")}</span>`;
    return h || "Australian site not named";
  }
  function trialHTML(t, opts = {}) {
    const saved = !!shortlist[t.id]; const [ph, phWhy] = phaseText(t);
    const ages = (t.minAge || t.maxAge) ? `${t.minAge || "any"} to ${t.maxAge || "no upper limit"}`.replace(/ Years/g, "") : "Any age";
    const changed = opts.changed ? `<span class="badge bad">Status changed since you saved it</span>` : "";
    return `<article class="trial" data-id="${t.id}">
      <div class="trial-head"><h3>${gloss(t.title)}</h3>
        <button class="btn sm save" aria-pressed="${saved}" data-save="${t.id}">${saved ? "✓ Saved" : "Save"}</button></div>
      <div class="badges">${statusBadge(t.status)}${changed}${freshBadge(t)}<span class="badge" title="${esc(phWhy)}">${esc(ph)}</span><span class="badge">${esc(SPONSOR[t.sponsorClass] || "Sponsor not stated")}</span>${/solid tumou?r|neoplasm|multiple cancer|advanced cancer/i.test(t.title + " " + t.conditions.join(" ")) ? `<span class="badge accent" title="Open to people with several cancer types">Open to many cancer types</span>` : ""}</div>
      <p style="margin:4px 0 8px">${gloss(firstSentences(t.summary))}</p>
      <dl class="facts">
        <dt>What's being tested</dt><dd>${testedText(t)}</dd>
        <dt>What the phase means</dt><dd>${esc(phWhy) || "Not stated"}</dd>
        <dt>Where in Australia</dt><dd>${sitesText(t)}</dd>
        <dt>Who can join</dt><dd>Ages ${esc(ages)}${t.sex && t.sex !== "ALL" ? `, ${t.sex.toLowerCase()} only` : ""}. <span class="small">Full rules below. Your oncologist can check these with you.</span></dd>
        <dt>Trial ID</dt><dd><a href="https://clinicaltrials.gov/study/${t.id}" target="_blank" rel="noopener">${t.id}</a> · run by ${esc(t.sponsor || "not stated")}</dd>
      </dl>
      <details><summary>Full description</summary><p>${gloss(t.summary)}</p></details>
      <details><summary>Full eligibility rules (who can and can't join)</summary><div class="criteria">${gloss(t.criteria)}</div></details>
      ${contactHTML(t)}
    </article>`;
  }

  function applyFilters() {
    const p = profile || {}; const age = parseFloat(p.age);
    let hiddenAge = 0, hiddenState = 0;
    let list = results.filter(t => {
      if (!$("#incSoon").checked && t.status !== "RECRUITING") return false;
      if (!isNaN(age)) {
        const lo = ageYears(t.minAge), hi = ageYears(t.maxAge);
        if ((lo != null && age < lo) || (hi != null && age > hi)) { hiddenAge++; return false; }
      }
      if ($("#onlyState").checked && p.state && !t.au.some(l => l.state === p.state)) { hiddenState++; return false; }
      return true;
    });
    const near = t => t.au.filter(l => l.state === p.state && l.status === "RECRUITING").length;
    const phaseRank = t => Math.max(-1, ...t.phases.map(x => ["EARLY_PHASE1","PHASE1","PHASE2","PHASE3","PHASE4"].indexOf(x)));
    const sort = $("#sortSel").value;
    list.sort((a, b) =>
      sort === "fresh" ? monthsSince(a.updated) - monthsSince(b.updated)
      : sort === "phase" ? phaseRank(b) - phaseRank(a) || monthsSince(a.updated) - monthsSince(b.updated)
      : (near(b) > 0) - (near(a) > 0) || monthsSince(a.updated) - monthsSince(b.updated));
    $("#list").innerHTML = list.length ? list.map(t => trialHTML(t)).join("")
      : `<div class="empty card"><h3>No matching trials right now</h3><p>Try including other states or trials opening soon. New trials open often, so check back, and ask your oncologist about trials not listed online.</p></div>`;
    const stale = list.filter(t => monthsSince(t.updated) > STALE_MONTHS).length;
    $("#status").textContent = `${list.length} trial${list.length === 1 ? "" : "s"} shown` +
      (hiddenState ? ` · ${hiddenState} hidden (no site in ${p.state})` : "") +
      (hiddenAge ? ` · ${hiddenAge} hidden (outside age range)` : "") +
      (stale ? ` · ${stale} flagged as possibly out of date` : "") +
      ` · Live from ClinicalTrials.gov at ${fetchedAt?.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" })}`;
  }

  async function search() {
    if (!profile) return go("home");
    $("#resTitle").textContent = `${cancerLabel(profile)} cancer trials in Australia`.replace(/cancer cancer/i, "cancer").replace("Blood: ", "");
    $("#profChip").textContent = [cancerLabel(profile), profile.state && stateName(profile.state), profile.age && `age ${profile.age}`].filter(Boolean).join(" · ");
    $("#anzctrLink").href = "https://www.anzctr.org.au/TrialSearch.aspx?searchTxt=" + encodeURIComponent(cancerLabel(profile).replace(/[^\w\s]/g, " ")) + "&isBasic=True";
    $("#list").innerHTML = ""; $("#status").textContent = "Checking ClinicalTrials.gov for the latest trials…";
    try {
      results = await fetchStudies({
        "query.cond": cancerQuery(profile), "query.locn": "Australia",
        "filter.overallStatus": "RECRUITING,NOT_YET_RECRUITING", sort: "LastUpdatePostDate:desc"
      });
      // The location query also matches trials whose only AU site has closed; keep trials with a live AU site.
      results = results.filter(t => t.au.some(l => l.status === "RECRUITING" || l.status === "NOT_YET_RECRUITING" || !l.status));
      fetchedAt = new Date();
      applyFilters();
    } catch (e) {
      $("#status").textContent = "We couldn't reach ClinicalTrials.gov just now (" + e.message + "). Please try again in a minute.";
    }
  }

  // ---------- shortlist ----------
  function updateCount() { $("#shortCount").textContent = Object.keys(shortlist).length; }
  function toggleSave(id) {
    if (shortlist[id]) delete shortlist[id];
    else { const t = results.find(r => r.id === id) || shortlist[id]?.t; if (t) shortlist[id] = { t, savedAt: new Date().toISOString(), savedStatus: t.status }; }
    save(LS.short, shortlist); updateCount();
    document.querySelectorAll(`[data-save="${id}"]`).forEach(b => { const on = !!shortlist[id]; b.setAttribute("aria-pressed", on); b.textContent = on ? "✓ Saved" : "Save"; });
    if (current === "shortlist") renderShortlist();
  }
  function renderShortlist() {
    const items = Object.values(shortlist);
    $("#shortList").innerHTML = items.length ? items.map(x => trialHTML(x.t, { changed: x.savedStatus !== x.t.status })).join("")
      : `<div class="empty card"><h3>Nothing saved yet</h3><p>Tap <b>Save</b> on any trial to add it here.</p><button class="btn primary" data-go="results">Browse trials</button></div>`;
    const checked = items.map(x => x.checkedAt).filter(Boolean).sort().pop();
    $("#shortStatus").textContent = items.length ? `${items.length} saved · status last checked ${checked ? new Date(checked).toLocaleString("en-AU") : "when saved"}` : "";
  }
  async function recheck() {
    const ids = Object.keys(shortlist); if (!ids.length) return;
    $("#shortStatus").textContent = "Re-checking status on ClinicalTrials.gov…";
    try {
      const fresh = await fetchStudies({ "filter.ids": ids.join(",") });
      const now = new Date().toISOString();
      fresh.forEach(t => { if (shortlist[t.id]) { shortlist[t.id].t = t; shortlist[t.id].checkedAt = now; } });
      save(LS.short, shortlist); renderShortlist();
    } catch (e) { $("#shortStatus").textContent = "Couldn't re-check just now: " + e.message; }
  }
  async function printSheet() {
    await recheck();
    const items = Object.values(shortlist); const p = profile || {};
    const today = new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });
    $("#printSheet").innerHTML = `
      <h1>Clinical trials I'd like to discuss</h1>
      <p>Prepared ${today} with Trialwise (free, independent). Status checked live on ClinicalTrials.gov when printed.</p>
      <p><b>About me:</b> ${esc(cancerLabel(p) || "Not given")} · ${esc(stateName(p.state) || "State not given")}${p.age ? " · Age " + esc(p.age) : ""} · Previous treatment: ${esc((TREATED.find(x => x[0] === p.treated) || [, "not given"])[1])}</p>
      ${items.map((x, i) => { const t = x.t; const [ph] = phaseText(t); const ci = contactInfo(t);
        return `<div class="p-trial"><h3>${i + 1}. ${esc(t.title)}</h3><table>
          <tr><td>Trial ID</td><td>${t.id} · clinicaltrials.gov/study/${t.id}</td></tr>
          <tr><td>Status</td><td>${esc((t.status || "").replace(/_/g, " ").toLowerCase())}${x.savedStatus !== t.status ? " (changed since saved)" : ""} · listing updated ${fmtDate(t.updated)}</td></tr>
          <tr><td>Phase</td><td>${esc(ph)} · ${esc(SPONSOR[t.sponsorClass] || "")}: ${esc(t.sponsor || "")}</td></tr>
          <tr><td>Testing</td><td>${t.interventions.slice(0, 5).map(i => esc(i.name)).join(", ") || "Not stated"}</td></tr>
          <tr><td>Australian sites</td><td>${t.au.slice(0, 6).map(l => esc(`${l.facility}, ${l.city}${l.state ? " " + l.state : ""}`)).join("; ") || "Not named"}</td></tr>
          <tr><td>Contact</td><td>${ci.ok ? ci.sites.map(s => s.contacts.slice(0, 1).map(c => esc(`${s.facility}: ${c.name || ""} ${c.phone || ""} ${c.email || ""}`)).join("")).join("; ") : "No Australian site contact listed. Oncologist referral recommended."}</td></tr>
        </table></div>`; }).join("")}
      <h3>Questions for my oncologist</h3>
      <ol class="p-questions">
        <li>Do I meet the eligibility rules for any of these trials?</li>
        <li>How would each trial compare with my standard treatment options?</li>
        <li>Would joining affect other treatments I could have later?</li>
        <li>What extra tests, visits or travel would be involved, and are costs covered?</li>
        <li>Can you refer me, or contact the trial team on my behalf?</li>
        <li>Are there trials not listed online (e.g. on ANZCTR) that might suit me?</li>
      </ol>
      <p style="font-size:9pt;color:#555">Trial listings are not recommendations. Details may change; always confirm with the trial team.</p>`;
    window.print();
  }

  // ---------- onboarding ----------
  function renderOnboard() {
    $("#cancerChoices").innerHTML = CANCERS.map(([n]) => `<button class="choice" aria-pressed="${draft.cancer === n}" data-cancer="${esc(n)}">${esc(n)}</button>`).join("");
    $("#treatedChoices").innerHTML = TREATED.map(([k, n]) => `<button class="choice" aria-pressed="${draft.treated === k}" data-treated="${k}">${n}</button>`).join("");
    $("#stateSel").innerHTML = `<option value="">Choose state</option>` + STATES.map(([c, n]) => `<option value="${c}" ${draft.state === c ? "selected" : ""}>${n}</option>`).join("");
    $("#postcode").value = draft.postcode || ""; $("#age").value = draft.age || ""; $("#otherText").value = draft.other || "";
    $("#otherWrap").classList.toggle("hidden", draft.cancer !== "Other / not listed");
    $("#next1").disabled = !draft.cancer;
    step(1);
  }
  function step(n) {
    [1, 2, 3].forEach(i => $("#step" + i).classList.toggle("hidden", i !== n));
    document.querySelectorAll(".steps i").forEach((el, i) => el.classList.toggle("on", i < n));
  }

  // ---------- routing ----------
  let current = "home";
  function go(v) {
    if (v === "results" && !profile) v = "home";
    current = v;
    ["home", "results", "shortlist", "glossary", "about"].forEach(x => $("#view-" + x).classList.toggle("hidden", x !== v));
    document.querySelectorAll(".navbtn").forEach(b => b.toggleAttribute("aria-current", b.dataset.go === v) || b.removeAttribute("aria-current"));
    document.querySelectorAll(".navbtn").forEach(b => b.dataset.go === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
    if (location.hash !== "#" + v) history.replaceState(null, "", "#" + v);
    if (v === "home") renderOnboard();
    if (v === "results" && !results.length) search();
    if (v === "shortlist") renderShortlist();
    window.scrollTo(0, 0);
  }

  document.addEventListener("click", e => {
    const g = e.target.closest("[data-go]"); if (g) { e.preventDefault(); return go(g.dataset.go); }
    const c = e.target.closest("[data-cancer]");
    if (c) { draft.cancer = c.dataset.cancer; renderOnboardChoice(); return; }
    const tr = e.target.closest("[data-treated]");
    if (tr) { draft.treated = draft.treated === tr.dataset.treated ? "" : tr.dataset.treated;
      document.querySelectorAll("[data-treated]").forEach(b => b.setAttribute("aria-pressed", b.dataset.treated === draft.treated)); return; }
    const b = e.target.closest("[data-back]"); if (b) return step(+b.dataset.back);
    const s = e.target.closest("[data-save]"); if (s) return toggleSave(s.dataset.save);
  });
  function renderOnboardChoice() {
    document.querySelectorAll("[data-cancer]").forEach(b => b.setAttribute("aria-pressed", b.dataset.cancer === draft.cancer));
    $("#otherWrap").classList.toggle("hidden", draft.cancer !== "Other / not listed");
    $("#next1").disabled = !draft.cancer;
  }
  $("#next1").onclick = () => { draft.other = $("#otherText").value.trim(); step(2); };
  $("#postcode").oninput = e => { const st = postcodeToState(e.target.value.trim()); if (st) $("#stateSel").value = st; };
  $("#next2").onclick = () => { draft.postcode = $("#postcode").value.trim(); draft.state = $("#stateSel").value || postcodeToState(draft.postcode); step(3); };
  $("#finish").onclick = () => {
    draft.age = $("#age").value.trim();
    profile = { ...draft }; save(LS.profile, profile);
    $("#onlyState").checked = !!profile.state;
    results = []; go("results");
  };
  ["#onlyState", "#incSoon", "#sortSel"].forEach(s => $(s).addEventListener("change", applyFilters));
  $("#printBtn").onclick = printSheet;
  $("#recheckBtn").onclick = recheck;
  $("#clearBtn").onclick = () => { if (confirm("Remove all saved trials?")) { shortlist = {}; save(LS.short, shortlist); updateCount(); renderShortlist(); } };

  $("#glossList").innerHTML = Object.keys(window.GLOSSARY).filter(k => !/^(tumor|leukemia|randomized|solid tumor)$/.test(k)).sort()
    .map(k => `<dt>${esc(k)}</dt><dd>${esc(window.GLOSSARY[k])}</dd>`).join("");

  // Live count for the home page stat
  fetch(API + "?" + new URLSearchParams({ "query.cond": "cancer OR neoplasm OR tumor OR lymphoma OR leukemia OR myeloma OR melanoma OR carcinoma OR sarcoma",
    "query.locn": "Australia", "filter.overallStatus": "RECRUITING", countTotal: "true", pageSize: "1", fields: "NCTId" }))
    .then(r => r.json()).then(j => { if (j.totalCount) $("#statTrials").textContent = j.totalCount.toLocaleString("en-AU"); }).catch(() => {});
  document.addEventListener("click", e => { const a = e.target.closest("[data-scroll]"); if (!a) return; e.preventDefault();
    if (current !== "home") go("home"); document.getElementById(a.dataset.scroll).scrollIntoView({ behavior: "smooth" }); });

  updateCount();
  const start = (location.hash || "").slice(1);
  go(["results", "shortlist", "glossary", "about"].includes(start) ? start : profile ? "results" : "home");
})();
