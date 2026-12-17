// The homelab at the top of the page. Nothing here talks to the real server:
// it replays what happens when someone logs in to the honeypot.
(function () {
  const $ = (id) => document.getElementById(id);
  const hero = $("hero"), net = $("net"), bus = $("bus"), packet = $("packet");
  const trap = $("trap"), siem = $("siem"), status = $("status"), lift = $("lift"), count = $("count");
  const machines = [...net.querySelectorAll(".machine")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  let state = "open"; // open, caught, blocked
  let timer;

  // Centre of an element, relative to the drawing
  function centre(el) {
    const a = el.getBoundingClientRect(), b = net.getBoundingClientRect();
    return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2, w: a.width };
  }

  // Follow the cable: to the bus, along it, and into the machine
  async function send(from, to) {
    if (calm.matches) return;
    const a = centre(from), b = centre(to), line = centre(bus);
    const across = bus.offsetWidth > bus.offsetHeight;
    const stops = across
      ? [a, { x: a.x, y: line.y }, { x: b.x, y: line.y }, b]
      : [a, { x: line.x, y: a.y }, { x: line.x, y: b.y }, b];
    const lengths = stops.slice(1).map((p, i) => Math.hypot(p.x - stops[i].x, p.y - stops[i].y));
    const total = lengths.reduce((sum, n) => sum + n, 0);
    let done = 0;
    const frames = stops.map((p, i) => {
      if (i) done += lengths[i - 1];
      return { transform: `translate(${p.x}px, ${p.y}px)`, offset: Math.min(1, done / total), opacity: 1 };
    });
    await packet.animate(frames, { duration: Math.min(1100, 350 + total * 0.9), easing: "ease-in-out" }).finished;
  }

  async function spring() {
    state = "caught";
    machines.forEach((m) => m.classList.remove("open"));
    status.textContent = "Logging in to NAS-BACKUP…";
    await send($("you"), trap);
    trap.textContent = "Honeypot";
    trap.classList.add("alarm");
    status.textContent = "That's not a NAS. It's a honeypot, and it just wrote down your address.";
    await wait(1300);
    await send(trap, siem);
    siem.classList.add("alarm");
    status.textContent = "Wazuh sees the login. Rule 100201, level 14: block this address everywhere.";
    await wait(1300);

    const start = centre(siem);
    const order = machines
      .filter((m) => m !== trap && m !== siem && !m.classList.contains("off"))
      .sort((a, b) => dist(centre(a), start) - dist(centre(b), start));
    for (const m of order) { m.classList.add("shut"); if (!calm.matches) await wait(70); }

    hero.classList.add("blocked");
    state = "blocked";
    status.textContent = "You're blocked on every machine. At home this takes two seconds, lasts ten minutes and sends an alert to my phone.";
    let left = 10;
    count.textContent = left;
    lift.hidden = false;
    timer = setInterval(() => { left -= 1; count.textContent = left; if (left <= 0) release(); }, 1000);
  }

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function release() {
    clearInterval(timer);
    const hadFocus = document.activeElement === lift;
    hero.classList.remove("blocked");
    machines.forEach((m) => m.classList.remove("shut", "alarm"));
    lift.hidden = true;
    if (hadFocus) trap.focus({ preventScroll: true });
    state = "open";
    status.textContent = "Block lifted. You know which one to avoid now.";
  }

  net.addEventListener("click", (event) => {
    const m = event.target.closest(".machine");
    if (!m || state === "caught") return;
    if (state === "blocked") { status.textContent = `${m.textContent} doesn't answer. You're still blocked.`; return; }
    if (m === trap) { spring(); return; }
    machines.forEach((other) => other.classList.toggle("open", other === m));
    status.textContent = m.dataset.info;
  });
  lift.addEventListener("click", release);
})();

// Failover demo: the database moves to whichever node is still up.
(function () {
  const cluster = document.getElementById("cluster");
  const app = cluster.querySelector(".app"), appState = document.getElementById("app-state");
  const note = document.getElementById("cluster-note");
  const nodes = [...cluster.querySelectorAll(".node")].map((el) => ({
    el, name: el.querySelector("strong").textContent, up: true,
    label: el.querySelector(".state"), button: el.querySelector("button"),
  }));
  let active = nodes[0];

  function draw() {
    for (const n of nodes) {
      n.el.classList.toggle("active", n === active);
      n.el.classList.toggle("down", !n.up);
      n.label.textContent = !n.up ? "Off" : n === active ? "Runs the database" : "Standing by, in sync";
      n.button.textContent = n.up ? "Shut down" : "Start";
      n.button.setAttribute("aria-label", `${n.button.textContent} ${n.name}`);
    }
    app.classList.toggle("down", !active);
    appState.textContent = active ? "Online" : "No database";
  }

  nodes.forEach((n, i) => n.button.addEventListener("click", () => {
    const other = nodes[1 - i];
    n.up = !n.up;
    if (n.up) {
      if (active) note.textContent = `${n.name} is back and catches up with ${active.name}.`;
      else { active = n; note.textContent = `${n.name} is back, and so is the app.`; }
    } else if (active === n) {
      active = other.up ? other : null;
      note.textContent = active ? `${other.name} took over. The app stayed online.` : "Both nodes are off. High availability has its limits.";
    } else {
      note.textContent = `${n.name} is off. ${active.name} keeps running, but there is no backup left.`;
    }
    draw();
  }));

  draw();
  cluster.hidden = false;
})();
