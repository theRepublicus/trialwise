// Public directory filters and a temporary, in-tab appointment list.
// No storage, analytics, network requests or URL changes for selections.
(() => {
  const by = id => document.getElementById(id);
  const q = by('find'), count = by('count');
  const normalise = value => value.toLowerCase().replace(/[’']/g, '').replace(/,/g, ' ').trim();
  const groups = Array.from(document.querySelectorAll('main section'), section => {
    const region = normalise(section.querySelector('h2').textContent);
    const rows = Array.from(section.querySelectorAll('article'), a => ({
      a, state: section.id.toUpperCase(),
      text: region + ' ' + normalise(Array.from(a.querySelectorAll('.meta,h3,p,small'), item => item.textContent).join(' ')),
      check: a.querySelector('.appointment-choice input')
    }));
    return {section, rows};
  });
  const codes = new Set(groups.map(group => group.section.id));
  function filter() {
    const terms = normalise(q.value).split(/\s+/);
    let n = 0;
    for (const {section, rows} of groups) {
      let matches = 0;
      for (const {a, text} of rows) {
        a.hidden = !terms.every(term => codes.has(term) ? section.id === term : text.includes(term));
        if (!a.hidden) matches++;
      }
      section.hidden = !!q.value.trim() && !matches;
      n += matches;
    }
    count.textContent = !q.value.trim() ? '' : n ? n + ' study and state listings' : 'Try another spelling or clear the search. This directory is a sample.';
  }
  q.oninput = filter;
  function resetSearch() { q.value = ''; filter(); }
  document.querySelector('.regions').onclick = resetSearch;
  // Reveal the target before native fragment navigation, even for a repeated link.
  by('location-evidence')?.addEventListener('click', event => {
    if (event.target.closest('a[href^="#"]')) resetSearch();
  });
  addEventListener('hashchange', resetSearch);
  by('filter').hidden = false;

  const all = groups.flatMap(group => group.rows);
  const panel = by('appointment-list'), list = by('appointment-rows');
  function refreshList() {
    const selected = all.filter(row => row.check.checked);
    by('appointment-count').textContent = selected.length;
    by('appointment-empty').hidden = selected.length !== 0;
    by('appointment-sheet').hidden = selected.length === 0;
    list.replaceChildren();
    for (const row of selected) {
      const item = document.createElement('li');
      const state = document.createElement('strong');
      state.textContent = row.state;
      item.append(state);
      // Reuse the exact public record and original source link, without copying
      // controls or adding new trial facts. Keep the state explicit in print.
      for (const selector of ['.meta', 'h3', 'p', 'small']) {
        item.append(row.a.querySelector(selector).cloneNode(true));
      }
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove-appointment';
      remove.textContent = 'Remove';
      const trial = row.a.querySelector('small').textContent.split(' · ')[0];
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
