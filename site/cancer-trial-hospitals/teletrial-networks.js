// Filters published examples only. No patient input, storage or requests.
(() => {
  const panel = document.getElementById('teletrial-network');
  if (!panel) return;
  const state = document.getElementById('teletrial-state');
  const count = document.getElementById('teletrial-count');
  const empty = document.getElementById('teletrial-empty');
  const studies = Array.from(panel.querySelectorAll('.teletrial-study'));
  const matches = el => !state.value || el.dataset.satelliteStates.split(' ').includes(state.value);
  function update() {
    let total = 0;
    for (const study of studies) {
      study.hidden = !matches(study);
      if (!study.hidden) total++;
      for (const cluster of study.querySelectorAll('.teletrial-cluster')) cluster.hidden = !matches(cluster);
      if (state.value && !study.hidden) study.open = true;
    }
    count.textContent = total + (total === 1 ? ' documented study example' : ' documented study examples') +
      (state.value ? ' with a listed satellite in ' + state.value : '');
    empty.hidden = total !== 0;
  }
  state.addEventListener('change', update);
  document.getElementById('teletrial-filter').hidden = false;
  update();
})();
