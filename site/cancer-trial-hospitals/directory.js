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
      const names = a.querySelector('p').textContent.split(' · ');
      const link = a.querySelector('h3 a');
      const id = a.querySelector('small').textContent.split(' · ')[0];
      const original = link.textContent;
      const plain = window.studyBrief?.title({id});
      if (plain) link.textContent = plain + ' →';
      // Search both names. Keep the registry name on the appointment sheet.
      const title = normalise(original + ' ' + link.textContent);
      const common = region + ' ' + normalise(a.querySelector('.meta b').textContent + ' ' +
        a.querySelector('small').textContent.split(' · ')[0]);
      return {a, why, names, title, original, common, state: section.id.toUpperCase(),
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
  function filter(compact = false) {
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
  for (const panel of [by('location-evidence'), by('campus-check'), by('st-vincents')]) {
    panel?.addEventListener('click', event => {
      if (event.target.closest('a[href^="#"]')) resetSearch();
    });
  }
  // A second click on the same fragment does not fire hashchange.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href="#st-vincents"], a[href="#campus-check"]');
    if (link) by(link.hash.slice(1)).open = true;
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
  summary.after(back);
  let origin = null;

  function forgetOrigin() {
    origin = null;
    back.hidden = true;
  }
  panel.addEventListener('toggle', () => {
    if (!panel.open) forgetOrigin();
  });
  q.addEventListener('input', forgetOrigin);
  back.onclick = () => {
    const target = origin.check;
    panel.open = false;
    target.focus({preventScroll: true});
    target.scrollIntoView({block: 'center'});
  };

  function addListShortcut(row) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'appointment-view';
    button.setAttribute('aria-controls', panel.id);
    button.onclick = () => {
      origin = row;
      back.hidden = false;
      panel.open = true;
      summary.focus({preventScroll: true});
      summary.scrollIntoView({block: 'start'});
    };
    row.a.append(button);
    return button;
  }

  // Store only the listed name on this study/state row while it is selected.
  // Read the names before adding any source-locality notes to the printed copy.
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
      row.hospital = select.value;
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
        row.hospital = '';
        row.shortcut?.remove();
        row.shortcut = null;
      }
    }
    const selected = all.filter(row => row.check.checked);
    by('appointment-count').textContent = selected.length;
    by('appointment-empty').hidden = selected.length !== 0;
    by('appointment-sheet').hidden = selected.length === 0;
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
        item.append(row.a.querySelector(selector).cloneNode(true));
      }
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
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove-appointment';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove ' + trial + ' in ' + row.state);
      remove.onclick = () => {
        const index = Array.from(list.children).indexOf(item);
        row.check.checked = false;
        refreshList();
        (list.children[Math.min(index, list.children.length - 1)]?.querySelector('button') || panel.querySelector('summary')).focus();
      };
      item.append(remove);
      list.append(item);
    }
  }
  for (const row of all) {
    row.check.checked = false;
    row.check.onchange = refreshList;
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
