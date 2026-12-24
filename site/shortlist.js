// Page-local only. A selected study keeps the locations shown when it was added.
function createShortlist(container) {
  const chosen = new Map();
  function add(parent, tag, label, css) {
    const element = document.createElement(tag);
    element.textContent = label;
    if (css) element.className = css;
    if (tag === 'button') element.type = 'button';
    parent.append(element);
    return element;
  }
  let lastPick;
  const bar = add(container, 'div', '', 'tw-tray');
  bar.hidden = true;
  const count = add(bar, 'span', '');
  count.setAttribute('role', 'status');
  const review = add(bar, 'button', '');
  const dialog = add(document.body, 'dialog', '', 'tw-review');
  dialog.setAttribute('aria-labelledby', 'tw-review-title');
  const top = add(dialog, 'div', '', 'tw-review-top');
  const title = add(top, 'h2', '');
  title.id = 'tw-review-title';
  const close = add(top, 'button', 'Close ×');
  dialog.onclose = () => {
    if (lastPick?.isConnected && !lastPick.disabled) lastPick.focus();
  };
  close.onclick = () => dialog.close();
  add(dialog, 'p', 'Locations reflect your filters when each study was added. Confirm local openings and eligibility with the study team.');
  const content = add(dialog, 'div', '');
  add(dialog, 'p', 'Ask the team: Can my local hospital participate as a satellite for this or a similar open study? Which visits require travel, and which can happen locally or by video?');
  const print = add(dialog, 'button', 'Print list');
  print.onclick = () => window.print();
  add(dialog, 'small', 'Temporary list · Clears on reload. Keep printed copies private.');
  function sync() {
    for (const button of container.querySelectorAll('[data-shortlist]')) {
      const selected = chosen.has(button.dataset.shortlist);
      button.setAttribute('aria-pressed', String(selected));
      button.setAttribute('aria-label', (selected ? 'On list · Remove ' : 'Compare · ') + button.closest('article').querySelector('h3').textContent);
      button.disabled = !selected && chosen.size === 2;
      button.textContent = selected ? 'On list' : 'Compare';
    }
    bar.hidden = !chosen.size;
    count.textContent = chosen.size === 2 ? '2 of 2 · List full' : '1 of 2 selected';
    review.textContent = chosen.size === 2 ? 'Compare studies' : 'View list';
  }
  function render() {
    content.replaceChildren();
    title.textContent = chosen.size === 2 ? 'Compare studies' : 'Appointment list';
    const entries = [...chosen.values()];
    entries.forEach((study, i) => {
      const row = add(content, 'div', '', 'tw-review-row');
      add(row, 'strong', (i+1) + '. ' + (window.studyBrief?.title(study) || study.name));
      const remove = add(row, 'button', 'Remove');
      remove.setAttribute('aria-label', 'Remove ' + (window.studyBrief?.title(study) || study.name));
      remove.onclick = () => {
        chosen.delete(study.id);
        sync();
        if (!chosen.size) {
          dialog.close();
          const first = container.querySelector('[data-shortlist]');
          (first || document.getElementById('count') || document.getElementById('result-title')).focus();
        } else {
          render();
          close.focus();
        }
      };
    });
    for (const [label, value] of [
      ['Listed locations', r => r.sites.map(s => s.name + ' (' + s.state + ')').join(' · ')],
      ['Study status', r => r.studyStatus + ' · Local places unconfirmed'],
      ['What is being studied?', r => window.studyBrief?.overview(r) || r.summary],
      ['Source and date', r => r.id + ' · Listing checked ' + r.listingChecked]
    ]) {
      add(content, 'h3', label);
      const pair = add(content, 'div', '', 'tw-review-pair');
      entries.forEach((study, i) => {
        const cell = add(pair, 'div', '');
        add(cell, 'strong', (i+1) + '. ' + (window.studyBrief?.title(study) || study.name));
        add(cell, 'div', value(study));
        if (label === 'Source and date') {
          const a = add(cell, 'a', 'Original study source ↗');
          a.href = study.sourceURL;
          a.target = '_blank';
          a.rel = 'noreferrer';
          a.setAttribute('aria-label', 'Original study source for ' + study.id + ' (new tab)');
        }
      });
    }
  }
  review.onclick = () => { render(); dialog.showModal(); dialog.scrollTop = 0; };
  return function attach(actions, study) {
    const button = add(actions, 'button', 'Compare', 'tw-pick');
    button.dataset.shortlist = study.id;
    button.setAttribute('aria-label', 'Compare · ' + (window.studyBrief?.title(study) || study.name));
    button.onclick = () => {
      lastPick = button;
      if (chosen.has(study.id)) chosen.delete(study.id);
      else if (chosen.size < 2) chosen.set(study.id, study);
      sync();
    };
    sync();
  };
}
