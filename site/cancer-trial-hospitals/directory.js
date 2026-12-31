// Public directory filters and a temporary, in-tab appointment list.
// No storage, analytics, network requests or URL changes for selections.
(() => {
  const by = id => document.getElementById(id);
  const q = by('find'), count = by('count');
  const normalise = value => value.toLowerCase().replace(/[’']/g, '').replace(/,/g, ' ').trim();
  const groups = Array.from(document.querySelectorAll('main section'), section => {
    const region = normalise(section.querySelector('h2').textContent);
    const rows = Array.from(section.querySelectorAll('article'), a => {
      const why = document.createElement('span');
      why.className = 'match-field';
      why.hidden = true;
      a.querySelector('h3').after(why);
      const places = a.querySelector('p');
      const names = places.textContent.split(' · ');
      const link = a.querySelector('h3 a');
      const id = a.querySelector('small').textContent.split(' · ')[0];
      const original = link.textContent;
      const plain = window.studyBrief?.title({id});
      if (plain) link.textContent = plain + ' →';
      // Search both names. Keep the registry name on the appointment sheet.
      const title = normalise(original + ' ' + link.textContent);
      const common = region + ' ' + normalise(a.querySelector('.meta b').textContent + ' ' +
        a.querySelector('small').textContent.split(' · ')[0]);
      return {a, why, names, places, hospital: '', title, original, common, state: section.id.toUpperCase(),
        check: a.querySelector('.appointment-choice input')};
    });
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'more-locations';
    more.textContent = 'Show all ' + rows.length + ' listings in ' + section.id.toUpperCase();
    more.hidden = true;
    more.onclick = () => {
      rows.forEach(row => row.a.hidden = false);
      more.hidden = true;
      rows[3].a.focus();
    };
    section.append(more);
    return {section, rows, more};
  });
  const codes = new Set(groups.map(group => group.section.id));
  // Keep a listing outside the search separate from the counted results.
  // Move the original article so its checkbox, source and ID stay unique.
  let preview = null;
  function closePreview(keepCampus = false) {
    if (!preview) return;
    if (!keepCampus && preview.box.contains(campusOrigin)) clearCampusReturn();
    const {row, placeholder, box} = preview;
    if (box.contains(notesBack)) notesBack.remove();
    row.a.hidden = true;
    placeholder.replaceWith(row.a);
    box.remove();
    preview = null;
  }

  function filter(compact = false) {
    clearCampusReturn();
    closePreview();
    const terms = normalise(q.value).split(/\s+/).filter(Boolean);
    let n = 0;
    for (const {section, rows, more} of groups) {
      let matches = 0;
      more.hidden = !compact || rows.length <= 3;
      for (const {a, why, names, title, common} of rows) {
        const words = terms.filter(term => !codes.has(term) && !common.includes(term));
        const matchesWords = text => words.every(term => normalise(text).includes(term));
        const locations = names.filter(matchesWords);
        const titleMatch = matchesWords(title);
        // A query cannot combine fragments of two different hospitals.
        const match = terms.every(term => !codes.has(term) || section.id === term)
          && (locations.length || titleMatch || names.some(name => matchesWords(name + ' ' + title)));
        a.hidden = !match || (compact && matches >= 3);
        why.hidden = !match || !words.length;
        if (!why.hidden) {
          why.textContent = locations.length ? 'Listed location · ' + locations.join(' · ')
            : titleMatch ? 'Matched study title' : 'Matched title and location';
        }
        if (match) matches++;
      }
      section.hidden = !!terms.length && !matches;
      n += matches;
    }
    count.textContent = !terms.length ? '' : n ? n + ' study and state listing' + (n === 1 ? '' : 's') : 'Try another spelling or clear the search. This directory is a sample.';
  }
  q.oninput = () => filter(!q.value.trim());
  function resetSearch() { q.value = ''; filter(); }
  document.querySelector('.regions').onclick = resetSearch;
  // Keep the exact link in memory. The same study can appear in several
  // states, in the appointment list and in a preview outside the search.
  const campusBack = document.createElement('button');
  campusBack.type = 'button';
  campusBack.className = 'campus-back';
  const notesBack = document.createElement('button');
  notesBack.type = 'button';
  notesBack.className = 'notes-back';
  let campusOrigin = null;
  let campusFromIndex = false;
  function clearCampusReturn() {
    campusOrigin = null;
    campusFromIndex = false;
    campusBack.remove();
    notesBack.remove();
  }
  function returnToHospital() {
    const link = campusOrigin;
    const row = all.find(r => r.a.contains(link));
    const restoreSearch = campusFromIndex;
    clearCampusReturn();
    // The original hospital may itself have been in an out-of-search preview.
    if (row?.a.hidden) showListing(row);
    else if (!preview?.box.contains(link)) closePreview();
    if (restoreSearch && row) addSearchReturn(row);
    focusOn(link);
  }
  campusBack.onclick = returnToHospital;
  function plainClick(event) {
    return !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
  }
  const hospitalIndex = by('location-evidence');
  for (const panel of [hospitalIndex, by('campus-check'), by('st-vincents')]) {
    panel?.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || !plainClick(event)) return;
      // Keep native fragment links for unfiltered browsing and modified clicks.
      const fromIndex = panel === hospitalIndex && q.value.trim() !== '';
      if (fromIndex || (campusOrigin && panel.contains(campusBack))) {
        const row = all.find(r => '#' + r.a.id === link.hash);
        if (row) {
          event.preventDefault();
          if (!fromIndex && link.hash === campusBack.dataset.listing) {
            returnToHospital();
          } else {
            if (fromIndex) clearCampusReturn();
            showListing(row, link);
          }
          return;
        }
      }
      resetSearch();
    });
  }
  // A second click on the same fragment does not fire hashchange.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href="#st-vincents"], a[href="#campus-check"]');
    if (!link || !plainClick(event)) return;
    const guide = by(link.hash.slice(1));
    guide.open = true;
    const item = link.closest('article, #appointment-rows li');
    if (!item) return;
    const id = item.id || item.querySelector('.appointment-show').getAttribute('aria-controls');
    const trial = item.querySelector('small').textContent.split(' · ')[0];
    // The shared button may be reused for another study while the notes are open.
    campusFromIndex = item.contains(notesBack) && notesBack.onclick === returnToSearch;
    notesBack.remove();
    campusOrigin = link;
    campusBack.textContent = 'Back to ' + link.textContent + ' · ' + trial;
    campusBack.dataset.listing = '#' + id;
    const heading = guide.querySelector('summary');
    heading.after(campusBack);
    requestAnimationFrame(() => {
      if (campusOrigin === link) heading.focus({preventScroll: true});
    });
  });
  function revealCampusCheck() {
    for (const id of ['campus-check', 'st-vincents']) {
      if (location.hash === '#' + id && by(id)) by(id).open = true;
    }
  }
  revealCampusCheck();
  addEventListener('hashchange', () => {
    revealCampusCheck();
    if (!['#st-vincents', '#campus-check'].includes(location.hash)) resetSearch();
  });
  filter(!location.hash && !q.value);
  let collapsed = [];
  addEventListener('beforeprint', () => {
    collapsed = groups.filter(group => !group.more.hidden);
    for (const group of collapsed) group.rows.forEach(row => row.a.hidden = false);
  });
  addEventListener('afterprint', () => {
    for (const group of collapsed) group.rows.slice(3).forEach(row => row.a.hidden = true);
    collapsed = [];
  });
  by('filter').hidden = false;

  const all = groups.flatMap(group => group.rows);
  const panel = by('appointment-list'), list = by('appointment-rows');
  // A fragment change would clear the directory search. Move focus in place.
  const summary = panel.querySelector('summary');
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'appointment-back';
  back.textContent = 'Back to listing';
  back.hidden = true;
  const searchBack = document.createElement('button');
  searchBack.type = 'button';
  searchBack.className = 'appointment-search-back';
  searchBack.textContent = 'Back to search';
  searchBack.hidden = true;
  summary.after(searchBack, back);
  let origin = null;
  let originFromIndex = false;

  function forgetOrigin() {
    origin = null;
    originFromIndex = false;
    back.hidden = true;
    searchBack.hidden = true;
  }
  panel.addEventListener('toggle', () => {
    if (panel.contains(campusOrigin)) clearCampusReturn();
    if (panel.open) closePreview();
    else forgetOrigin();
  });
  q.addEventListener('input', forgetOrigin);
  function focusOn(target) {
    target.focus({preventScroll: true});
    target.scrollIntoView({block: 'center'});
  }

  function returnToSearch() {
    notesBack.remove();
    closePreview();
    hospitalIndex.open = false;
    focusOn(q);
  }
  function addSearchReturn(row) {
    notesBack.textContent = 'Back to search';
    notesBack.onclick = returnToSearch;
    row.a.prepend(notesBack);
  }
  function showListing(row, noteLink = null, restoreIndex = false) {
    notesBack.remove();
    // Leave the original appointment list open when following a campus example.
    if (!noteLink) panel.open = false;
    closePreview(!!noteLink);
    if (row.a.hidden && !q.value.trim()) {
      row.a.closest('section').querySelector('.more-locations').click();
    }
    if (row.a.hidden) {
      const placeholder = document.createComment('listing');
      const box = document.createElement('aside');
      const heading = document.createElement('h2');
      heading.textContent = row.state + ' · Outside your current search';
      heading.tabIndex = -1;
      if (row.hospital) heading.setAttribute('aria-describedby', row.check.getAttribute('aria-describedby'));
      row.a.replaceWith(placeholder);
      row.a.hidden = false;
      box.className = 'appointment-preview';
      box.append(heading, row.a);
      panel.after(box);
      preview = {row, placeholder, box};
    }
    if (restoreIndex || (noteLink && hospitalIndex.contains(noteLink))) {
      addSearchReturn(row);
    } else if (noteLink) {
      notesBack.textContent = 'Back to campus notes';
      row.a.prepend(notesBack);
      notesBack.onclick = () => {
        notesBack.remove();
        closePreview();
        noteLink.closest('details').open = true;
        focusOn(noteLink);
      };
    }
    focusOn(preview ? preview.box.querySelector('h2') : (noteLink || restoreIndex) ? row.a : row.check);
  }
  back.onclick = () => showListing(origin, null, originFromIndex);
  searchBack.onclick = () => {
    panel.open = false;
    forgetOrigin();
    returnToSearch();
  };

  function addListShortcut(row) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'appointment-view';
    button.setAttribute('aria-controls', panel.id);
    button.onclick = () => {
      // A listing opened through the hospital index has an extra return
      // route. Retain it when moving between the listing and its sheet.
      const fromIndex = row.a.contains(notesBack) && notesBack.onclick === returnToSearch;
      if (preview?.row === row) {
        closePreview();
        if (!fromIndex) {
          forgetOrigin();
          panel.open = true;
          focusOn(row.show);
          return;
        }
      }
      origin = row;
      originFromIndex = fromIndex;
      back.hidden = false;
      searchBack.hidden = !fromIndex;
      panel.open = true;
      summary.focus({preventScroll: true});
      summary.scrollIntoView({block: 'start'});
    };
    row.a.append(button);
    return button;
  }

  // Keep the original paragraph intact for the search, sheet and reset.
  // Move the chosen name to the front without losing its campus link.
  function showHospital(row) {
    const id = row.a.id + '-hospital';
    const current = row.a.querySelector('p');
    if (current.contains(campusOrigin)) clearCampusReturn();
    if (!row.hospital) {
      if (current !== row.places) current.replaceWith(row.places);
      row.check.removeAttribute('aria-describedby');
      return;
    }
    const links = new Map(Array.from(row.places.querySelectorAll('a'), a => [a.textContent, a]));
    const site = name => links.get(name)?.cloneNode(true) || name;
    const places = document.createElement('p');
    const choice = document.createElement('span');
    choice.id = id;
    choice.className = 'chosen-hospital';
    choice.append('Ask about ', site(row.hospital));
    places.append(choice, 'Also listed · ');
    row.names.filter(name => name !== row.hospital).forEach((name, index) => {
      if (index) places.append(' · ');
      places.append(site(name));
    });
    current.replaceWith(places);
    row.check.setAttribute('aria-describedby', id);
  }

  function hospitalQuestion(item, row, trial) {
    if (row.names.length < 2) return;
    const label = document.createElement('label');
    label.className = 'ask-hospital';
    label.textContent = 'Hospital to ask about (optional)';
    const select = document.createElement('select');
    select.autocomplete = 'off';
    select.setAttribute('aria-label', label.textContent + ' for ' + trial + ' in ' + row.state);
    select.add(new Option('No preference', ''));
    for (const name of row.names) select.add(new Option(name, name));
    label.append(select);
    const question = document.createElement('p');
    question.className = 'hospital-question';
    question.setAttribute('role', 'status');
    item.append(label, question);
    select.value = row.hospital || '';
    function updateQuestion() {
      if (row.hospital !== select.value) {
        row.hospital = select.value;
        showHospital(row);
      }
      question.textContent = row.hospital
        ? 'Is ' + row.hospital + ' taking people for this study group? Who can I contact there?'
        : '';
    }
    select.onchange = updateQuestion;
    updateQuestion();
  }

  function refreshList() {
    for (const row of all) {
      if (!row.check.checked) {
        if (row.hospital) {
          row.hospital = '';
          showHospital(row);
        }
        row.show = null;
        row.shortcut?.remove();
        row.shortcut = null;
      }
    }
    const selected = all.filter(row => row.check.checked);
    by('appointment-count').textContent = selected.length;
    by('appointment-empty').hidden = selected.length !== 0;
    by('appointment-sheet').hidden = selected.length === 0;
    // Checking a second study rebuilds the sheet. Reconnect the original
    // campus link on the same study and state, never by hospital name alone.
    const fromSheet = list.contains(campusOrigin) ? campusOrigin : null;
    list.replaceChildren();
    for (const row of selected) {
      row.shortcut ??= addListShortcut(row);
      row.shortcut.textContent = 'View appointment list (' + selected.length + ')';
      const item = document.createElement('li');
      const state = document.createElement('strong');
      state.textContent = row.state;
      item.append(state);
      // Reuse the exact public record and original source link, without copying
      // controls or adding new trial facts. Keep the state explicit in print.
      for (const selector of ['.meta', 'h3', 'p', 'small']) {
        const source = selector === 'p' ? row.places : row.a.querySelector(selector);
        item.append(source.cloneNode(true));
      }
      const evidence = row.a.querySelector('.teletrial-evidence');
      if (evidence) item.append(evidence.cloneNode(true));
      item.querySelector('h3 a').textContent = row.original;
      // Add the source wording beside its hospital, never to the whole state row.
      for (const site of item.querySelectorAll('[data-locality]')) {
        const note = document.createElement('span');
        note.className = 'source-locality';
        note.textContent = ' (source lists ' + site.dataset.locality + ')';
        site.after(note);
      }
      const trial = row.a.querySelector('small').textContent.split(' · ')[0];
      hospitalQuestion(item, row, trial);
      const notes = document.createElement('div');
      notes.className = 'visit-notes';
      for (const label of ['Campus and street address', 'Building and entrance']) {
        const line = document.createElement('div');
        line.textContent = label;
        notes.append(line);
      }
      item.append(notes);
      const show = document.createElement('button');
      show.type = 'button';
      show.className = 'appointment-show';
      show.textContent = 'Show listing';
      show.setAttribute('aria-label', 'Show listing for ' + trial + ' in ' + row.state);
      show.setAttribute('aria-controls', row.a.id);
      show.onclick = () => showListing(row, null, origin === row && originFromIndex);
      row.show = show;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove-appointment';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove ' + trial + ' in ' + row.state);
      remove.onclick = () => {
        const index = Array.from(list.children).indexOf(item);
        row.check.checked = false;
        refreshList();
        (list.children[Math.min(index, list.children.length - 1)]?.querySelector('.remove-appointment') || panel.querySelector('summary')).focus();
      };
      const actions = document.createElement('div');
      actions.className = 'appointment-actions';
      actions.append(show, remove);
      item.append(actions);
      list.append(item);
      if (fromSheet && '#' + row.a.id === campusBack.dataset.listing) {
        campusOrigin = Array.from(item.querySelectorAll('a[data-locality]')).find(link =>
          link.hash === fromSheet.hash && link.textContent === fromSheet.textContent);
      }
    }
    if (fromSheet && !list.contains(campusOrigin)) clearCampusReturn();
  }
  for (const row of all) {
    row.check.checked = false;
    row.check.onchange = () => {
      if (preview?.row === row && !row.check.checked) {
        closePreview();
        focusOn(summary);
      }
      refreshList();
    };
    row.check.closest('label').hidden = false;
  }
  by('clear-appointment').onclick = () => {
    for (const row of all) row.check.checked = false;
    refreshList();
    panel.querySelector('summary').focus();
  };
  by('print-appointment').onclick = () => {
    if (!all.some(row => row.check.checked)) return;
    document.body.classList.add('print-appointment');
    window.print();
  };
  addEventListener('afterprint', () => document.body.classList.remove('print-appointment'));
  refreshList();
  panel.hidden = false;
})();
