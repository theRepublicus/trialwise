// Only filter the existing public HTML. Keep all years available without JS.
const controls = document.getElementById("paper-controls");
const filter = document.getElementById("paper-filter");
const years = document.querySelectorAll("#research-tracker details");
const total = document.querySelectorAll("#research-tracker li").length;

function showPapers() {
  let visible = 0;
  years.forEach((year, index) => {
    let count = 0;
    for (const paper of year.querySelectorAll("li")) {
      paper.hidden = Boolean(filter.value && paper.dataset.cancer !== filter.value);
      if (!paper.hidden) count++;
    }
    year.hidden = count === 0;
    year.open = count > 0 && (Boolean(filter.value) || index === 0);
    year.querySelector("summary span").textContent = count + (count === 1 ? " paper" : " papers");
    visible += count;
  });
  controls.querySelector('[role="status"]').textContent = visible + " of " + total + " papers";
}

filter.addEventListener("change", showPapers);
showPapers();
controls.hidden = false;
