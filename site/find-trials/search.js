'use strict'
const by = id => document.getElementById(id)
const cancer = by('cancer'), state = by('state'), recruiting = by('recruiting')
const form = document.querySelector('form')
const save = createBookmarkSaver('../')
const shortlist = createShortlist(by('results').parentElement)
const date = new Intl.DateTimeFormat('en-AU', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'})
const isRecruiting = study => study.studyStatus === 'Listed as recruiting'
const total = n => n === 1 ? '1 study' : n + ' studies'
let studies = [], limit = 3

function element(parent, tag, content, cls = '') {
  const node = document.createElement(tag)
  node.textContent = content
  node.className = cls
  parent.append(node)
  return node
}

// Editorial links to study topics, never suitability rules. Check each source before
// adding a question. IDs are scoped to the current cancer, location and status.
const topics = []
// section is a reading aid for the linked record, never a filter or a verdict.
function topic(ids, label, question, check, section = '') {
  topics.push({ids:ids.split('|'), label, question, check, section})
}
topic('NCT07413939', 'HER2', 'Does your report say HER2-positive?', 'How would the study team confirm HER2 status?')
topic('NCT07413939', 'Previous treatment', 'Have you had treatment targeting HER2 for advanced breast cancer?', 'Which previous HER2 treatments count for this study?')
topic('NCT05866458', 'Breast surgery', 'Did you have breast surgery after chemotherapy?', 'What does the surgery report need to show?')

topic('ACTRN12619001735145', 'Glioblastoma', 'Has your team called the brain tumour a glioblastoma?', 'When would I have scans during treatment?')
topic('ACTRN12623000096651', 'Cancer came back', 'Has your team said the brain tumour called a glioma has come back?', 'How does the study confirm that the glioma has returned?')
topic('ACTRN12623000096651', 'Glioma grade', 'Was the glioma grade 2 or 3 when first diagnosed?', 'Which report shows the grade when the tumour was first found?')
topic('ACTRN12623000096651', 'IDH', 'Does your brain tumour report say “IDH-mutant”?', 'How does the team check the IDH result?')

const lungIDs = 'NCT07135882|NCT07222566'
topic(lungIDs, 'NSCLC', 'Has your team said this is non-small cell lung cancer (NSCLC)?', 'Which lung cancer types does the study cover?')
topic(lungIDs, 'EGFR', 'Has your team found a change in the EGFR gene?', 'Some EGFR changes can rule out joining. What does my result mean for this study?', 'Key exclusion criteria')
topic(lungIDs, 'ALK', 'Has your team found a change in the ALK gene?', 'Some ALK changes can rule out joining. What does the team need to check?', 'Key exclusion criteria')
topic('NCT07222566', 'PD-L1', 'Do you have a PD-L1 test result?', 'Can the team use my local PD-L1 report?')

topic('NCT07659795', 'KRAS G12D', 'Does your report specifically say KRAS G12D?', 'How would the team confirm the exact KRAS change?')
topic('NCT07221357', 'BRAF V600E', 'Has your team found a gene change called BRAF V600E?', 'The study specifies no known BRAF V600E mutation. How is this checked?', 'Key inclusion criteria')
topic('NCT07221357', 'MSI / MMR', 'Has your team described the tumour as MSI-high or dMMR?', 'The study specifies no known MSI-high or dMMR cancer. Which test report is needed?', 'Key inclusion criteria')

topic('NCT07213804|NCT06682988', 'Platinum response', 'Has your team said the cancer resists platinum chemotherapy (“platinum-resistant”)?', 'How does the time since platinum treatment affect the study group?')
topic('NCT07213804', 'Type of ovarian cancer', 'Does your report mention high-grade serous or endometrioid ovarian cancer?', 'Which types of ovarian cancer are included in each group?')
topic('NCT07213804', 'BRCA', 'Has your team found a change in the BRCA1 or BRCA2 gene?', 'Some BRCA results can rule out Part C. Which group and past treatments should I ask about?', 'Key exclusion criteria, Part C')
topic('NCT06682988', 'Folate receptor', 'Has your team mentioned a high folate receptor alpha (FRα) result?', 'Which FRα test and result does the team need?')

topic('ANZUP 2205', 'Cancer spread', 'Has your team said the prostate cancer has spread to distant parts of the body?', 'How does the team check where the cancer has spread?')
topic('ANZUP 2205', 'Hormone resistance', 'Has your team said the prostate cancer keeps growing despite low testosterone (“castration-resistant”)?', 'How do you check if hormone treatment is still working?')
topic('ANZUP 2102', 'Active surveillance', 'Has your team discussed regular checks instead of treatment right away (active surveillance)?', 'Which risk group is the study looking at?')

topic('NCT06163820', 'Spread to the brain', 'Has your team said the melanoma has spread to the brain?', 'What symptoms and past treatment does the team need to review?')
topic('NCT07070232', 'BRAF', 'Has your team found a change in the BRAF gene in the melanoma?', 'If I have a BRAF gene change, which treatments must I have had for group 1A?')
topic('NCT07070232', 'Earlier immune treatment', 'Have you had a PD-1 or PD-L1 immunotherapy for melanoma?', 'Which earlier immunotherapies count for group 1A?')

topic('NCT06330064', 'Return or spread', 'Has your team said the cervical cancer has come back or spread?', 'Is the cervical cancer group open, and which past treatments count?')
topic('NCT07489495', 'Clear cell', 'Does your report say that some or all of the kidney cancer is “clear cell”?', 'How do you check for clear cell cancer?')
topic('ACTRN12623000900617', 'AML treatment', 'Has your team discussed venetoclax and azacitidine for acute myeloid leukaemia (AML)?', 'At what stage of treatment is the study discussed?')
topic('ACTRN12625000824460', 'FLT3', 'Has your team found a change in the FLT3 gene in the leukaemia?', 'Which tests show the FLT3 result and any leukaemia left after treatment?')
topic('ACTRN12621001444875', 'Early HCC', 'Has your team described the liver cancer as early hepatocellular carcinoma (HCC)?', 'Which scans show the stage of the cancer?')
topic('NCT07082803', 'Non-Hodgkin lymphoma', 'Has your non-Hodgkin lymphoma come back or stopped responding to treatment?', 'Which lymphoma types and past treatments does this study cover?')
topic('NCT06297226', 'Myeloma treatment', 'Has your myeloma come back or stopped responding to treatment?', 'Which treatments should I list when asking about the CAR T-cell study?')
topic('NCT06673017', 'Type of pancreatic cancer', 'Does your report say pancreatic ductal adenocarcinoma (PDAC)?', 'How does the team assess whether surgery is possible?')
topic('ACTRN12621000901808', 'Skin cancer surgery', 'Has your team discussed surgery for cutaneous squamous cell carcinoma (cSCC)?', 'When would the study treatment take place in relation to surgery?')
topic('NCT06731478', 'HER2', 'Does the stomach cancer report say HER2-positive?', 'How is HER2 status checked for this study?')

topic('NCT06330064', 'Previous treatment', 'Have you had treatment that travels through the body (systemic treatment) for advanced cervical cancer?', 'Which previous treatments count for the cervical cancer group?')
topic('NCT07489495', 'Earlier immune treatment', 'Have you had PD-1 or PD-L1 immunotherapy for kidney cancer?', 'Which earlier immunotherapy and treatment records should I bring?')
topic('ACTRN12621001444875', 'Number of tumours', 'Has your team said there is just one liver tumour?', 'Which scan should the team review to check the number of tumours?')
topic('NCT07082803', 'Type of lymphoma', 'Does your report mention large B-cell lymphoma?', 'Which lymphoma types does each group include?')
topic('NCT06297226', 'Past treatment', 'Have you had a treatment targeting BCMA for myeloma?', 'Which previous BCMA treatments count in this study?')
topic('NCT06673017', 'Surgery assessment', 'Has your team used the term “borderline resectable” or “locally advanced” for the pancreatic cancer?', 'Which scans will the team use to assess this?')
topic('ACTRN12621000901808', 'Cancer extent', 'Has your team described the skin cancer as locally advanced?', 'How do you check how far the skin cancer has grown before surgery?')
topic('NCT06731478', 'Cancer spread', 'Has your team said the stomach cancer has spread to distant parts of the body?', 'How does the team check where the cancer has spread?')

// Key by question identity, never by the position in a filtered list.
const answers = new Map()
function nextQuestion() {
  const next = questions.findIndex(q => !answers.has(q))
  return next < 0 ? questions.length : next
}
let questions = [], step = -1, selected = [], focused = false
function action(parent, label, fn, cls = '') {
  const button = element(parent, 'button', label, cls)
  button.type = 'button'
  button.onclick = fn
  return button
}

function resetTopics(rows) {
  questions = cancer.value ? topics.filter(q => rows.some(s => q.ids.includes(s.id))) : []
  step = questions.some(q => answers.has(q)) ? nextQuestion() : -1
  focused = false
  renderQuestions()
}

// Only the entry mode is in the link. Reuse the normal filters and question set.
let guided = location.hash === '#guided' ? 'cancer' : ''
const layout = document.querySelector('.layout')
function guideActions() {
  const last = guided === 'state' && !questions.length
  by('guide-skip').hidden = last
  by('guide-next').textContent = last ? 'See studies →' : guided === 'cancer' ? 'Next →' : 'More questions →'
}
function guideScreen(screen) {
  guided = screen
  layout.dataset.guide = screen
  const choosing = screen === 'cancer' || screen === 'state'
  const title = by('guide-heading').querySelector('h2')
  by('guide-heading').hidden = !choosing
  by('guide-nav').hidden = !screen
  by('guide-next').disabled = !choosing
  by('guide-next').hidden = !choosing
  by('guide-back').hidden = screen === 'cancer'
  by('jump').hidden = !!screen
  by('scope').hidden = !!screen
  for (const select of [cancer,state]) {
    if (screen === select.id) select.setAttribute('aria-labelledby','guide-question')
    else select.removeAttribute('aria-labelledby')
  }
  guideActions()
  if (choosing) {
    title.textContent = screen === 'cancer' ? 'Which cancer are you looking for?' : 'Which state or territory?'
    by('guide-heading').querySelector('small').textContent = screen === 'cancer' ? '1 of 2' : '2 of 2 · ' + cancer.selectedOptions[0].text
    title.focus({preventScroll:true})
  }
}
function showResults() {
  guideScreen('')
  by('count').focus()
  by('count').scrollIntoView()
}
by('guide-next').onclick = () => form.requestSubmit()
by('guide-skip').onclick = () => {
  // Keep any answers for review without leaving an unanswered question above the results.
  if (step >= 0 && step < questions.length) {
    step = -1
    renderQuestions()
    update(true)
  }
  showResults()
}
by('guide-back').onclick = () => {
  if (guided === 'topics' && step > 0) return moveTo(step - 1)
  guideScreen(guided === 'topics' ? 'state' : 'cancer')
}

function moveTo(index) {
  if (guided && (index === questions.length || index < 0)) {
    step = index
    renderQuestions()
    update(true)
    showResults()
    return
  }
  step = index
  focused = false
  renderQuestions()
  update(true)
  by('deeper').querySelector(step < 0 ? 'button' : 'h3').focus()
}

function renderQuestions() {
  const panel = by('deeper')
  panel.replaceChildren()
  panel.hidden = !questions.length && !answers.size
  form.classList.toggle('asking', step >= 0)
  if (step < 0 && answers.size && !questions.some(q => answers.has(q))) {
    element(panel, 'p', 'Your previous answers are paused for these filters.')
    action(panel, 'Clear answers', () => {
      answers.clear()
      update()
      cancer.focus()
    }, 'text')
  }
  if (!questions.length) return
  if (step < 0) {
    action(panel, questions.some(q => answers.has(q)) ? 'Continue questions' : questions.length === 1 ? 'Refine with one question' : 'Refine with questions (' + questions.length + ')', () => moveTo(nextQuestion()), 'start-topics')
    return
  }
  const done = step === questions.length
  const row = element(panel, 'div', '', 'row')
  const progress = done ? 'Your topics' : 'Question ' + (step + 1) + ' of ' + questions.length
  element(row, 'strong', progress)
  action(row, 'Clear answers', () => { answers.clear(); moveTo(-1) }, 'text')
  const heading = element(panel, 'h3', done ? 'Review your answers' : questions[step].question)
  heading.tabIndex = -1
  heading.setAttribute('aria-label', progress + '. ' + heading.textContent)
  if (done) {
    questions.forEach((q,i) => action(panel, q.label + ' · ' + answers.get(q) + ' ✎', () => moveTo(i), 'revise')
      .setAttribute('aria-label', 'Edit ' + q.label + ', ' + answers.get(q)))
    element(panel, 'p', 'Only relevant answers are shown. Changing cancer type or reloading clears all answers.')
    return
  }
  const group = element(panel, 'div', '', 'answer-options')
  for (const answer of ['Yes','No','I’m not sure']) {
    const button = action(group, answer, () => {
      answers.set(questions[step], answer)
      moveTo(nextQuestion())
    })
    button.setAttribute('aria-pressed', answers.get(questions[step]) === answer)
  }
  element(panel, 'p', 'No need to guess. “Yes” flags things to check. It doesn’t mean you can join.')
  if (step && !guided) action(panel, '← Back', () => moveTo(step - 1), 'text')
}

function topicResults(rows) {
  selected = questions.filter((q,i) => answers.get(q) === 'Yes')
  const related = rows.filter(s => selected.some(q => q.ids.includes(s.id)))
  const tools = by('topic-tools')
  tools.replaceChildren()
  tools.hidden = !questions.some(q => answers.has(q))
  if (tools.hidden) return rows
  const unsure = questions.filter((q,i) => answers.get(q) === 'I’m not sure')
  const cautions = selected.filter(q => q.section)
  if (cautions.length) {
    element(tools, 'strong', 'Possible exclusion · ' + cautions.map(q => q.label).join(', '), 'caution-title')
    element(tools, 'p', 'A study can appear because it mentions a reason someone may not be able to join. Check the rule with the study team.')
  }
  if (unsure.length) {
    const details = element(tools, 'details', '')
    element(details, 'summary', 'Questions to take to your team (' + unsure.length + ')')
    const list = element(details, 'ul', '')
    for (const q of unsure) {
      const names = rows.filter(s => q.ids.includes(s.id)).map(s => window.studyBrief?.title(s) || s.name)
      const item = element(list, 'li', '')
      element(item, 'strong', names.join(' / ') + ' — ' + q.label)
      element(item, 'p', q.check)
    }
  }
  if (related.length && related.length < rows.length) {
    const label = cautions.length === selected.length ? 'Review possible exclusions' : 'Show only these topics'
    action(tools, focused ? 'Show all ' + rows.length + ' studies' : label, () => {
      focused = !focused
      update(true)
      by('count').focus()
    })
  }
  if (step >= 0 && step < questions.length) action(tools, 'Continue questions', () => moveTo(step), 'text')
  tools.hidden = !tools.childElementCount
  return focused ? related : rows
}

function explainResult(article, study, topics, hasCaution) {
  const reasons = []
  if (cancer.value) reasons.push(study.cancer)
  if (state.value) reasons.push('Site listed in ' + state.value)
  if (recruiting.checked) reasons.push(study.studyStatus)
  if (topics.length) reasons.push('Related topics: ' + topics.map(q => q.label).join(', '))
  if (!reasons.length) return

  const box = element(article, 'div', '', hasCaution ? 'search-reason' : 'search-reason highlighted')
  if (!hasCaution) element(box, 'span', '👍 ').setAttribute('aria-hidden', 'true')
  element(box, 'strong', 'Why you’re seeing this')
  element(box, 'div', reasons.join(' · '))
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const rotations = []
setInterval(() => {
  if (!document.hidden && !reducedMotion.matches) rotations.forEach(rotate => rotate())
}, 6000)

function locationPanel(parent, places, title) {
  const panel = element(parent, 'div', '', 'location-panel')
  panel.setAttribute('role', 'group')
  panel.setAttribute('aria-label', 'Listed locations for ' + title)
  const label = element(panel, 'div', 'Listed location', 'places')
  const names = element(panel, 'div', '', 'site-names')
  const slides = places.map(place => element(names, 'div', place))
  if (places.length < 2) return
  let index = 0, paused = false
  const controls = element(panel, 'div', '', 'site-controls')
  function show(next) {
    index = (next + places.length) % places.length
    label.textContent = 'Location ' + (index + 1) + ' of ' + places.length
    slides.forEach((node, i) => node.setAttribute('aria-hidden', String(index !== i)))
  }
  function pause(value) {
    paused = value
    toggle.textContent = paused ? 'Play' : 'Pause'
    names.setAttribute('aria-live', paused ? 'polite' : 'off')
  }
  function browse(delta) {
    pause(true)
    show(index + delta)
  }
  action(controls, '‹', () => browse(-1)).setAttribute('aria-label', 'Previous location')
  const toggle = action(controls, 'Pause', () => pause(!paused), 'text')
  action(controls, '›', () => browse(1)).setAttribute('aria-label', 'Next location')
  show(0)
  rotations.push(() => {
    if (!paused && panel.offsetWidth) show(index + 1)
  })
}

function card(study) {
  const card = element(by('results'), 'article', '')
  const top = element(card, 'div', '', 'study-overview')
  const article = element(top, 'div', '', 'study-description')
  const title = window.studyBrief?.title(study) || study.name
  const notes = selected.filter(q => q.ids.includes(study.id))
  const cautions = notes.filter(q => q.section)
  if (cautions.length) {
    element(article, 'h3', title)
    const box = element(article, 'div', '', 'topic-note caution')
    element(box, 'strong', 'Possible exclusion · ' + cautions.map(q => q.label).join(', '), 'caution-title')
    for (const q of cautions) element(box, 'p', q.check)
    const source = element(box, 'a', 'Read ' + cautions[0].section + ' on ANZCTR ↗')
    source.href = study.sourceURL
    source.target = '_blank'
    source.rel = 'noopener noreferrer'
    source.setAttribute('aria-label', source.textContent + ' for ' + title + ' (new tab)')
  }
  const meta = element(article, 'div', '', 'meta')
  element(meta, 'span', study.studyStatus, isRecruiting(study) ? 'open' : '')
  window.studyBrief?.accessBadge(meta)
  if (!cancer.value) element(meta, 'small', study.cancer)
  if (!cautions.length) element(article, 'h3', title)
  const other = notes.filter(q => !q.section)
  explainResult(article, study, other, cautions.length > 0)
  if (window.studyBrief) {
    studyBrief.summary(article, study)

  } else element(article, 'p', study.summary)
  window.studyBrief?.evidenceLink?.(article,study)
  const sites = study.sites.filter(site => !state.value || site.state === state.value)
  const places = sites.map(site => site.name + ' (' + site.state + ')')
  locationPanel(top, places, title)
  const detail = element(card, 'div', '', 'study-body')
  studyControls(card, study, save, detail)
  window.studyBrief?.steps(detail, study, false, true)
  if (places.length > 1) {
    const locations = element(detail, 'details', '', 'study-locations')
    element(locations, 'summary', 'All ' + places.length + ' matching sites')
    const list = element(locations, 'ul', '')
    for (const place of places) element(list, 'li', place)
  }
  const prefix = detail.querySelector('.copy-questions') ? '' : study.id + ' · '
  element(detail, 'small', prefix + 'Listing checked ' + date.format(new Date(study.listingChecked)))
  const actions = element(detail, 'div', '', 'actions minor-actions')
  const guide = element(actions, 'a', 'Cancer guide →')
  guide.href = study.citationURL.replace('https://trialwise.com.au/', '../')
  const source = element(actions, 'a', 'Original source →')
  source.href = study.sourceURL
  for (const link of [guide, source]) {
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.setAttribute('aria-label', link.textContent + ' for ' + title + ' (new tab)')
  }
  shortlist(actions, {...study, sites})
}

function empty() {
  const panel = element(by('results'), 'article', '')
  element(panel, 'h3', state.value ? 'No listings for these filters in ' + state.value : 'Try a wider search')
  element(panel, 'p', 'Our selection covers only some Australian trials. Ask your cancer care team about other studies or search the Australian New Zealand Clinical Trials Registry.')
  // Keep cancer type fixed. Offer only changes that return actual records.
  const candidates = studies.filter(s => !cancer.value || s.cancer === cancer.value)
  function offer(label, rows, widenArea, widenStatus) {
    if (!rows.length) return
    const button = element(panel, 'button', label + ' (' + rows.length + ')')
    button.onclick = () => {
      if (widenArea) state.value = ''
      if (widenStatus) recruiting.checked = false
      update()
      by('count').focus()
    }
  }
  if (recruiting.checked) offer('Include all study statuses', candidates.filter(s =>
    !state.value || s.sites.some(site => site.state === state.value)), false, true)
  if (state.value) offer('Search all of Australia', candidates.filter(s =>
    !recruiting.checked || isRecruiting(s)), true, false)
  if (!panel.querySelector('button')) offer('All states and statuses', candidates, true, true)
  if (state.value) {
    const elsewhere = candidates.filter(s => !recruiting.checked || isRecruiting(s))
    if (elsewhere.length) {
      const alternatives = element(panel, 'div', '', 'elsewhere')
      element(alternatives, 'strong', 'Explore other states and territories')
      for (const option of state.options) {
        const code = option.value
        if (!code || code === state.value) continue
        const count = elsewhere.filter(s => s.sites.some(site => site.state === code)).length
        if (!count) continue
        action(alternatives, code + ' · ' + total(count), () => {
          state.value = code
          update()
          by('count').focus()
        }).setAttribute('aria-label', code + ' · ' + total(count) + ' in ' + option.text)
      }
      element(alternatives, 'small', 'One study can appear in several states. Check local openings with the study team.')
    }
  }
  element(panel, 'p', 'A listed city hospital may not be the only place to ask about. No local arrangements are inferred.')
  element(panel, 'a', 'Explore teletrial hospital networks →', 'registry').href = '../cancer-trial-hospitals/#teletrial-network'
  element(panel, 'a', 'Search ANZCTR →', 'registry').href = 'https://www.anzctr.org.au/TrialSearch.aspx'
}

function update(keepTopics = false) {
  limit = 3
  const rows = studies.filter(study =>
    (!cancer.value || study.cancer === cancer.value) &&
    (!state.value || study.sites.some(site => site.state === state.value)) &&
    (!recruiting.checked || isRecruiting(study)))
  if (!keepTopics) resetTopics(rows)
  const matches = topicResults(rows)
  rotations.length = 0
  by('results').replaceChildren()
  by('count').textContent = total(matches.length)
  by('jump').textContent = matches.length ? 'View ' + total(matches.length) + ' →' : 'View other options →'
  by('context').textContent = [cancer.selectedOptions[0].text, state.selectedOptions[0].text,
    recruiting.checked ? 'Listed as recruiting' : 'All statuses'].join(' · ')
  if (!matches.length) empty()
  const all=studies.filter(s=>!cancer.value||s.cancer===cancer.value)
  const wider=matches.length<all.length?{
    label:'All states and statuses · '+total(all.length),
    run:()=>{state.value='';recruiting.checked=false;update();by('count').focus()}
  }:null
  matches.slice(0, limit).forEach(s=>card(s))
  function progress() {
    const refine = questions.length && step < 0 ? () => moveTo(nextQuestion()) : null
    resultProgress(by('more'), Math.min(limit, matches.length), matches.length, wider, () => {
      const first = limit
      limit += 3
      matches.slice(first, limit).forEach(s=>card(s))
      progress()
      const heading = by('results').children[first].querySelector('h3')
      heading.tabIndex = -1
      heading.focus()
    }, refine, () => {
      // Reopen in place, even when the URL already ends in #guided.
      guideScreen('cancer')
      form.scrollIntoView({block:'start'})
    })
  }
  progress()
}

async function load() {
  by('retry').hidden = true
  by('scope').textContent = 'Loading Australian studies…'
  try {
    const response = await fetch('../study-index.json')
    if (!response.ok) throw Error()
    const data = await response.json()
    if (!data.studies?.length || data.studyCount !== data.studies.length) throw Error()
    studies = data.studies
    const types = [...new Set(studies.map(s => s.cancer))].sort()
    cancer.length = 1
    types.forEach(type => cancer.add(new Option(type, type)))
    update()
    by('scope').textContent = total(studies.length) + ' selected across ' + types.length + ' cancer types. Study teams confirm eligibility and places.'
    layout.hidden = false
    if (guided) guideScreen(guided)
  } catch {
    by('scope').textContent = 'We couldn’t load the study list. Try again or browse the cancer guides below.'
    by('retry').hidden = false
  }
}

by('retry').onclick = load
form.onchange = event => {
  if (event.target === cancer) answers.clear()
  update()
  if (guided === 'state') guideActions()
}
// A browser may restore a page from memory when someone presses Back.
window.addEventListener('pageshow', event => {
  if (event.persisted && studies.length) {
    answers.clear()
    update()
    if (guided) guideScreen('cancer')
  }
})
form.onreset = event => {
  event.preventDefault()
  answers.clear()
  cancer.value = state.value = ''
  recruiting.checked = false
  update()
}
form.onsubmit = event => {
  event.preventDefault()
  if (guided === 'cancer') return guideScreen('state')
  if (guided === 'state' && questions.length) {
    guideScreen('topics')
    return moveTo(0)
  }
  showResults()
}
by('edit').onclick = () => { cancer.focus(); form.scrollIntoView() }
load()
