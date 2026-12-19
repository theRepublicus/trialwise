'use strict'
const by = id => document.getElementById(id)
const cancer = by('cancer'), state = by('state'), recruiting = by('recruiting')
const form = document.querySelector('form')
const save = createBookmarkSaver('../')
const shortlist = createShortlist(by('results').parentElement)
const date = new Intl.DateTimeFormat('en-AU', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'})
const isRecruiting = study => study.studyStatus === 'Listed as recruiting'
const total = n => n === 1 ? '1 study' : n + ' studies'
let studies = [], limit = 6

function element(parent, tag, content, cls = '') {
  const node = document.createElement(tag)
  node.textContent = content
  node.className = cls
  parent.append(node)
  return node
}

function card(study) {
  const article = element(by('results'), 'article', '')
  const meta = element(article, 'div', '', 'meta')
  element(meta, 'span', study.studyStatus, isRecruiting(study) ? 'open' : '')
  element(meta, 'small', study.cancer)
  element(article, 'h3', study.name)
  element(article, 'p', study.summary)
  const sites = study.sites.filter(site => !state.value || site.state === state.value)
  const places = sites.map(site => site.name + ' (' + site.state + ')')
  element(article, 'p', places.join(' · '), 'places')
  element(article, 'small', study.id + '  ·  Listing checked ' + date.format(new Date(study.listingChecked)))
  const actions = element(article, 'div', '', 'actions')
  const guide = element(actions, 'a', 'Study details →')
  guide.href = study.citationURL.replace('https://trialwise.com.au/', '../')
  const source = element(actions, 'a', 'Original source →')
  source.href = study.sourceURL
  for (const link of [guide, source]) {
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.setAttribute('aria-label', link.textContent + ' for ' + study.name + ' (new tab)')
  }
  const button = element(actions, 'button', 'Save study')
  button.setAttribute('aria-label','Save study ' + study.name)
  button.onclick = () => save(study)
  shortlist(actions, {...study, sites})
}

function empty() {
  const panel = element(by('results'), 'article', '')
  element(panel, 'h3', 'Try a wider search')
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
  element(panel, 'a', 'Search ANZCTR →', 'registry').href = 'https://www.anzctr.org.au/TrialSearch.aspx'
}

function update() {
  limit = 6
  const matches = studies.filter(study =>
    (!cancer.value || study.cancer === cancer.value) &&
    (!state.value || study.sites.some(site => site.state === state.value)) &&
    (!recruiting.checked || isRecruiting(study)))
  by('results').replaceChildren()
  by('count').textContent = total(matches.length)
  by('jump').textContent = matches.length ? 'View ' + total(matches.length) + ' →' : 'View other options →'
  by('context').textContent = [cancer.selectedOptions[0].text, state.selectedOptions[0].text,
    recruiting.checked ? 'Listed as recruiting' : 'All statuses'].join(' · ')
  if (!matches.length) empty()
  matches.slice(0, limit).forEach(card)
  const more = by('more')
  more.hidden = matches.length <= limit
  more.onclick = () => {
    const first = limit
    limit += 6
    matches.slice(first, limit).forEach(card)
    more.hidden = matches.length <= limit
    const heading = by('results').children[first].querySelector('h3')
    heading.tabIndex = -1
    heading.focus()
  }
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
    by('scope').textContent = 'Explore ' + total(studies.length) + ' selected by Trialwise across ' + types.length + ' cancer types. Only the study team can confirm eligibility and places at each hospital.'
    document.querySelector('.layout').hidden = false
  } catch {
    by('scope').textContent = 'We couldn’t load the study list. Try again or browse the cancer guides below.'
    by('retry').hidden = false
  }
}

by('retry').onclick = load
form.onchange = update
form.onreset = event => {
  event.preventDefault()
  cancer.value = state.value = ''
  recruiting.checked = false
  update()
}
form.onsubmit = event => {
  event.preventDefault()
  by('count').focus()
  by('count').scrollIntoView()
}
by('edit').onclick = () => { cancer.focus(); form.scrollIntoView() }
load()
