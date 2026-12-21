// Reuse the server-rendered list. All papers remain accessible without JavaScript.
const controls = document.getElementById("paper-controls");
const filter = document.getElementById("paper-filter");
const order = document.getElementById("paper-order");
const years = document.getElementById("paper-years");
const papers = Array.from(years.querySelectorAll("li"), item => {
  const [issue, online] = item.querySelectorAll("time");
  return {item, issue: issue.dateTime, online: online?.dateTime || ""};
});

function showPapers() {
  const field = order.value;
  const selected = papers.filter(({item}) => !filter.value || item.dataset.cancer === filter.value);
  selected.sort((a, b) => b[field].localeCompare(a[field]));
  const groups = new Map();
  for (const paper of selected) {
    const label = paper[field].slice(0, 4) || "Online date unconfirmed";
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(paper.item);
  }
  years.replaceChildren();
  for (const [label, items] of groups) {
    const group = document.createElement("details");
    group.open = Boolean(filter.value) || !years.childElementCount;
    const heading = document.createElement("summary");
    heading.textContent = label + " · " + items.length + (items.length === 1 ? " paper" : " papers");
    const list = document.createElement("ul");
    list.append(...items);
    group.append(heading, list);
    years.append(group);
  }
  controls.querySelector('[role="status"]').textContent = selected.length + " of " + papers.length + " papers";
}

filter.addEventListener("change", showPapers);
order.addEventListener("change", showPapers);
showPapers();
controls.hidden = false;

// Keep the original list in this tab without storing a cancer choice or adding it to URLs.
const tabs = document.createElement("label");
tabs.className = "paper-tabs";
tabs.innerHTML = '<input type="checkbox" autocomplete="off"><span>Open papers and guides in a new tab<small>Keep your filtered list open here.</small></span>';
const toggle = tabs.querySelector("input");
const notice = document.createElement("span");
notice.hidden = true;
notice.id = "paper-tab-notice";
notice.textContent = "Opens in a new tab";
controls.append(tabs, notice);

// Include papers currently detached by the filter, as well as their source links.
const links = papers.flatMap(({item}) => Array.from(item.querySelectorAll("a"), link => ({
  link, originalRel: link.rel
})));
function updateTabs() {
  for (const {link, originalRel} of links) {
    if (toggle.checked) {
      link.target = "_blank";
      link.relList.add("noopener", "noreferrer");
      link.setAttribute("aria-describedby", notice.id);
    } else {
      link.removeAttribute("target");
      if (originalRel) link.rel = originalRel;
      else link.removeAttribute("rel");
      link.removeAttribute("aria-describedby");
    }
  }
}
toggle.addEventListener("change", updateTabs);
