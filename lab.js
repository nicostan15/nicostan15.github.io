// Small replay of what the homelab does when someone logs in to the honeypot.
// Nothing here talks to the real server. 192.0.2.44 is a documentation address.
(function () {
  const button = document.getElementById("lab-button");
  const note = document.getElementById("lab-note");
  const rows = [...document.querySelectorAll("#lab tr")];
  const startNote = note.textContent;
  const startLabel = button.textContent;
  const original = rows.map((row) => row.cells[1].textContent);
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  let blocked = false;

  function hit(row, text) {
    row.classList.add("hit");
    row.cells[1].textContent = text;
  }

  function reset() {
    rows.forEach((row, i) => {
      row.classList.remove("hit");
      row.cells[1].textContent = original[i];
    });
    note.textContent = startNote;
    button.textContent = startLabel;
    blocked = false;
  }

  async function attack() {
    button.disabled = true;
    hit(rows.find((r) => r.dataset.role === "honeypot"), "Login attempt from 192.0.2.44");
    await wait(700);
    hit(rows.find((r) => r.dataset.role === "siem"), "Rule 100201, level 14");
    await wait(700);
    for (const row of rows) {
      if (row.dataset.role) continue;
      hit(row, "192.0.2.44 blocked");
      await wait(60);
    }
    note.textContent = "Just a replay, but the real one is about as fast: blocked everywhere within 2 seconds, for 10 minutes, with an alert on my phone.";
    button.textContent = "Lift the block";
    button.disabled = false;
    button.focus({ preventScroll: true });
    blocked = true;
  }

  button.hidden = false;
  button.addEventListener("click", () => (blocked ? reset() : attack()));
})();
