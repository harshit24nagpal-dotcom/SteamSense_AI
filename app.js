const $ = (id) => document.getElementById(id);

const FU = {
  coal: { n: "Coal", ef: 96.1, pr: 425, c: 1, qf: 5, qu: 1, m: 3, op: 6.5, o: 3.5 },
  bio: {
    n: "Biomass pellets",
    ef: 0,
    pr: 560,
    c: 1.08,
    qf: 11,
    qu: 1,
    m: 4,
    op: 8,
    o: 4.5,
    nt: "biogenic CO₂ not counted as fossil",
  },
  gas: { n: "Natural gas", ef: 56.1, pr: 1050, c: 0.9, qf: 10, qu: 0, m: 2, op: 5, o: 2.5 },
};

const S = {
  load: 8,
  fuel: "coal",
  o2: 6.5,
  foul: 0,
  leak: 0,
  ew: 0,
  auto: false,
  clean: false,
  eff: [],
  tfg: [],
  exp: [],
  log: [],
  seen: {},
};

const Ta = 30;
const H = 6000;
const expT = (L) => 130 + 6 * L;
const rn = (a) => (Math.random() - 0.5) * 2 * a;

function eff(L, o2, tf, f) {
  const ea = (100 * o2) / (21 - o2);
  const qA = (tf - Ta) * (0.045 + 0.00065 * ea) * f.c;
  const qr = 15 / L;
  const d = Math.max(0, f.m - o2);
  const qc = 0.9 * d * d;
  return { e: 100 - qA - qr - f.qf - f.qu - qc, ea, qA };
}

function eco(L, e, f) {
  const g = (L * 2.443) / (e / 100);
  return { g, cost: g * f.pr, co2: g * f.ef };
}

const fm = (n, d = 0) =>
  n.toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });

function say(t, m) {
  S.log.push({ t: new Date().toLocaleTimeString("en-IN"), g: t, m });
  if (S.log.length > 40) S.log.shift();
  $("log").innerHTML = S.log
    .slice(-9)
    .reverse()
    .map((x) => `${x.t} <b>${x.g}</b> ${x.m}`)
    .join("<br>");
}

function poly(a, lo, hi, col, w = 300, h = 100) {
  if (a.length < 2) return "";
  const pts = a
    .map((v, i) => {
      const x = ((i / 59) * w).toFixed(1);
      const y = (h - Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * h).toFixed(1);
      return `${x},${y}`;
    })
    .join(" ");
  return `<polyline fill="none" stroke="${col}" stroke-width="2" points="${pts}"/>`;
}

function snap() {
  const f = FU[S.fuel];
  const o2 = S.o2 + S.leak;
  const tf = expT(S.load) + 0.6 * S.foul;
  const cur = eff(S.load, o2, tf, f);
  const opt = eff(S.load, f.o, expT(S.load), f);
  const a = eco(S.load, cur.e, f);
  const b = eco(S.load, opt.e, f);
  return { f, o2, tf, cur, opt, a, b };
}

function tick() {
  const f = FU[S.fuel];
  if (S.auto) {
    if (Math.abs(S.o2 - f.o) > 0.01) {
      S.o2 = S.o2 > f.o ? Math.max(f.o, S.o2 - 0.1) : Math.min(f.o, S.o2 + 0.1);
    }
    if (S.clean && S.foul > 0) {
      S.foul = Math.max(0, S.foul - 3);
    }
    if (Math.abs(S.o2 - f.o) <= 0.01 && S.foul === 0) {
      S.auto = false;
      S.clean = false;
      say(
        "ACT",
        `Setpoints applied: O₂ ${fm(f.o, 1)}%, soot-blowing complete. Efficiency recovered.`
      );
    }
    $("o2").value = S.o2;
  }

  const s = snap();
  const tm = s.tf + rn(1.5);
  const ef = eff(S.load, s.o2 + rn(0.05), tm, f).e;

  S.eff.push(ef);
  S.tfg.push(tm);
  S.exp.push(expT(S.load));
  [S.eff, S.tfg, S.exp].forEach((arr) => {
    if (arr.length > 60) arr.shift();
  });

  S.ew = 0.85 * S.ew + 0.15 * (tm - expT(S.load));
  const foulOn = S.ew > 15;
  const leakOn = S.leak > 0.8;

  if (foulOn && !S.seen.f) {
    S.seen.f = 1;
    say("OBSERVE", `Flue gas ${fm(tm)} °C vs ${fm(expT(S.load))} °C expected at ${S.load} TPH`);
    say("DIAGNOSE", `Heat-transfer fouling suspected (residual +${fm(S.ew)} °C)`);
    say("RECOMMEND", `Schedule soot-blowing and trim O₂ to ${fm(f.o, 1)}%`);
  }
  if (!foulOn && S.seen.f && S.ew < 8) S.seen.f = 0;

  if (leakOn && !S.seen.l) {
    S.seen.l = 1;
    say("DIAGNOSE", `Measured O₂ is ${fm(S.leak, 1)} pts above setpoint: air in-leakage suspected`);
    say("RECOMMEND", "Inspect casing, doors and economiser seals");
  }
  if (!leakOn) S.seen.l = 0;

  S.fo = foulOn;
  S.lk = leakOn;
  S.ln = s;
  render(s, ef);
}

function render(s, ef) {
  const f = s.f;
  const a = s.a;
  $("lv").textContent = S.load;
  $("ov").textContent = fm(S.o2, 1);

  $("kpis").innerHTML = [
    [
      "Efficiency",
      fm(ef, 1),
      "%",
      `Optimal ${fm(s.opt.e, 1)}% (${s.opt.e - s.cur.e >= 0 ? "+" : ""}${fm(
        s.opt.e - s.cur.e,
        1
      )} pts)`,
    ],
    ["Excess air", fm(s.cur.ea), "%", `O₂ ${fm(s.o2, 1)}% in flue gas`],
    ["Fuel cost", fm(a.cost), "₹/hr", `${f.n} · ${fm(a.g, 1)} GJ/h`],
    ["Scope-1 CO₂", fm(a.co2), "kg/hr", f.nt || "fossil CO₂ at current efficiency"],
  ]
    .map(
      (k) =>
        `<div class="c"><h2>${k[0]}</h2><div class="k">${k[1]} <span class="u">${k[2]}</span></div><div class="d">${k[3]}</div></div>`
    )
    .join("");

  const dc = a.cost - s.b.cost;
  const dq = a.co2 - s.b.co2;
  $("rec").innerHTML =
    `<div class="rec"><b>Set O₂ to ${fm(f.o, 1)}%</b> (now ${fm(S.o2, 1)}%)${
      S.fo ? " <b>+ soot-blow</b>" : ""
    }<br>Saves <b>₹${fm(dc)}/hr</b> · ${fm(dq)} kg CO₂/hr<br><span class="u">≈ ₹${fm(
      (dc * H) / 1e5,
      1
    )} lakh and ${fm((dq * H) / 1000)} t CO₂ per year (${fm(
      H
    )} h)</span></div><div class="u">Human-in-the-loop: the agent acts only after approval.</div>`;

  $("alr").innerHTML =
    (S.fo
      ? `<div class="al"><b>Fouling suspected</b> · confidence ${Math.min(
          99,
          Math.round(50 + S.ew * 1.2)
        )}%<br>Flue gas +${fm(S.ew)} °C above expected</div>`
      : "") +
    (S.lk
      ? '<div class="al"><b>Air in-leakage suspected</b><br>Measured O₂ above setpoint</div>'
      : "") +
    (!S.fo && !S.lk
      ? '<div class="rec"><b>All systems normal</b><br>Residual within ±15 °C of model</div>'
      : "");

  const optY = 100 - ((s.opt.e - 70) / 20) * 100;
  $("c1").innerHTML =
    `<line x1="0" x2="300" y1="${optY}" y2="${optY}" stroke="currentColor" stroke-dasharray="4" opacity=".35"/>` +
    poly(S.eff, 70, 90, "#0b7a55");

  $("c2").innerHTML = poly(S.exp, 150, 270, "#2563eb") + poly(S.tfg, 150, 270, "#c2410c");

  const L = (h) => Math.max(3, Math.min(10, S.load + 2 * Math.sin(((h - 6) / 24) * 6.283)));
  const B = [];
  const O = [];
  for (let h = 0; h < 24; h++) {
    B.push(eco(L(h), s.cur.e, f).co2);
    O.push(eco(L(h), s.opt.e, f).co2);
  }
  const mx = Math.max(...B, 1);
  $("c3").innerHTML = B.map((v, h) => {
    const x = h * 25;
    const y1 = 120 - (v / mx) * 105;
    const y2 = 120 - (O[h] / mx) * 105;
    return (
      `<rect x="${x + 2}" y="${y1}" width="10" height="${120 - y1}" fill="#c2410c" opacity=".8"/>` +
      `<rect x="${x + 13}" y="${y2}" width="10" height="${120 - y2}" fill="#0b7a55"/>` +
      (h % 3 === 0 ? `<text x="${x + 2}" y="130" font-size="8" fill="currentColor">${h}h</text>` : "")
    );
  }).join("");

  const savedT = (B.reduce((p, c) => p + c, 0) - O.reduce((p, c) => p + c, 0)) / 1000;
  $("fc").textContent = `Orange: current operation · Green: AI-optimised · Forecast saving ${fm(
    savedT,
    2
  )} t CO₂ over 24 h (±6% band)`;
}

$("load").oninput = (e) => {
  S.load = +e.target.value;
};

$("o2").oninput = (e) => {
  S.o2 = +e.target.value;
  S.auto = false;
};

$("fuel").onchange = (e) => {
  S.fuel = e.target.value;
  S.o2 = FU[S.fuel].op;
  $("o2").value = S.o2;
  say("OBSERVE", `Fuel switched to ${FU[S.fuel].n}`);
};

$("bf").onclick = () => {
  S.foul = 60;
  say("OBSERVE", "Fault injected: fouling on convection pass");
};

$("bl").onclick = () => {
  S.leak = 1.5;
  say("OBSERVE", "Fault injected: air in-leakage");
};

$("br").onclick = () => {
  S.foul = 0;
  S.leak = 0;
  S.o2 = FU[S.fuel].op;
  S.ew = 0;
  S.auto = false;
  S.clean = false;
  $("o2").value = S.o2;
  say("OBSERVE", "Plant reset to baseline");
};

$("ap").onclick = () => {
  S.auto = true;
  S.clean = true;
  S.leak = 0;
  say("ACT", "Operator approved. Ramping O₂ and running soot-blowing");
};

$("rp").onclick = () => {
  const s = S.ln;
  const f = s.f;
  const L = S.load;
  const sg = L * 24;
  const gj = s.a.g * 24;
  const co = (s.a.co2 * 24) / 1000;
  const sv = (s.a.cost - s.b.cost) * 24;

  $("rt").textContent = [
    "PLANT: Unit-2 Boiler (simulated) · Period: last 24 h",
    `Steam generated: ${fm(sg)} t`,
    `Fuel: ${f.n} · ${fm(gj)} GJ`,
    `Boiler efficiency (current): ${fm(s.cur.e, 1)}%`,
    `Specific energy: ${fm(gj / sg, 2)} GJ per t steam`,
    `Scope-1 CO₂: ${fm(co, 1)} t${f.nt ? ` (${f.nt})` : ""}`,
    "",
    "AI-identified savings if approved:",
    `  Efficiency to ${fm(s.opt.e, 1)}% (+${fm(s.opt.e - s.cur.e, 1)} pts)`,
    `  Fuel cost: ₹${fm(sv)}/day · CO₂: ${fm(((s.a.co2 - s.b.co2) * 24) / 1000, 2)} t/day`,
    "",
    `Actions this session: ${S.log.filter((x) => x.g === "ACT").length}`,
    "Note: simulated data; BRSR-style fields for demonstration.",
  ].join("\n");

  $("cp").textContent = "Copy report";
  $("md").classList.add("o");
  say("REPORT", "Sustainability report generated");
};

$("cl").onclick = () => $("md").classList.remove("o");

$("cp").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("rt").textContent);
    $("cp").textContent = "Copied ✓";
  } catch (e) {
    $("cp").textContent = "Select text and copy";
  }
};

say("OBSERVE", "Telemetry stream connected (simulated, 1 Hz)");
tick();
setInterval(tick, 1000);
