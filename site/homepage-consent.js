(() => {
  const home = 'https://trialwise.com.au/';
  const key = 'tw.homepageAnalytics.v1';
  const panel = document.getElementById('tw-metrics');
  if (!panel || window !== top || location.origin + location.pathname !== home) return;
  const choice = panel.querySelector('#tw-choice');
  const settings = panel.querySelector('#tw-settings');
  const status = panel.querySelector('[role=status]');
  let frame;
  function read() {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function refresh() {
    const value = read();
    choice.hidden = value === 'yes' || value === 'no';
    settings.hidden = !choice.hidden;
    panel.hidden = false;
    if (value !== 'yes' || location.href !== home || navigator.globalPrivacyControl) {
      frame?.remove();
      frame = null;
      if (value !== 'no') return;
      for (const name of ['_ga','_ga_94PTRVD32E']) {
        for (const domain of ['', '; Domain=trialwise.com.au']) {
          document.cookie = name + '=; Path=/; Max-Age=0; Secure' + domain;
        }
      }
      return;
    }
    if (frame) return;
    frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden','true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:absolute;width:1px;height:1px;border:0;pointer-events:none;visibility:hidden';
    frame.title = 'Homepage analytics';
    frame.referrerPolicy = 'no-referrer';
    frame.src = '/homepage-metrics.html';
    panel.append(frame);
  }
  settings.onclick = () => {
    choice.hidden = false;
    settings.hidden = true;
    choice.querySelector('button').focus();
  };
  for (const button of choice.querySelectorAll('button')) {
    button.onclick = () => {
      try { localStorage.setItem(key, button.dataset.choice); } catch {}
      refresh();
      status.textContent = !choice.hidden ? 'Choice could not be saved. Analytics stays off.' :
        frame ? 'Homepage analytics on.' : 'Analytics off.';
      if (!settings.hidden) settings.focus();
    };
  }
  addEventListener('storage', refresh);
  addEventListener('hashchange', refresh);
  addEventListener('pageshow', e => { if (e.persisted) refresh(); });
  refresh();
})();