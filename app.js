const $ = (id) => document.getElementById(id);

const C = { cost: 424.7, ef: 96.0, hpt: 2.443, hrs: 6000, opt: 3.5 };
const EA = (o) => o / (21 - o);
const tfgOf = (l, f) => 180 + 4 * (l - 8) + 30 * f;

function model(l, o, t) {
  const dry = 0.04444 * (1 + 1.45 * EA(o)) * (t - 30);
  const rad = (1.9 * 8) / l;
  const unb = 1 + Math.max(0, 3 - o) * 1.5;
  return 100 - (dry + 5 + rad + unb);
}

const fuel = (l, e) => (l * C.hpt) / (e / 100);

const S = {
  load: 8,
  set: 6.5,
  o2: 6.5,
  foul: 0,
  foulT: 0,
  leak: 0,
  leakT: 0,
  h: [],
  lg: [],
  det: { f: false, l: false },
  done: [],
  t: 0,
};

const pad = (n) => String(n).padStart(2, "0");

function log(tag, msg) {
  const d = new Date();
  S.lg.push(
    `<span class="t">${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(
      d.getSeconds()
    )}</span> <span class="tg">${tag}</span> ${msg}`
  );
  if (S.lg.length > 40) S.lg.shift();
  $("lg").innerHTML = S.lg.join("\n");
  $("lg").parentNode.scrollTop = 1e6;
}

function meas() {
  const t = tfgOf(S.load, S.foul) - 6 * S.leak + (Math.random() - 0.5) * 1.6;
  const o = S.o2 + 2 * S.leak + (Math.random() - 0.5) * 0.06;
  return {
    t,
    o,
    e: model(S.load, o, t),
    x: tfgOf(S.load, 0),
    ec: model(S.load, S.o2 + 2 * S.leak, tfgOf(S.load, S.foul) - 6 * S.leak),
    oc: S.o2 + 2 * S.leak,
  };
}

const x0 = (m) => m.x;

function plan(m) {
  const a = [];
  const fd = m.t - m.x > 15;
  const ld = m.o - S.o2 > 1;
  if (fd) a.push({ k: "soot", txt: `Soot-blow now (flue-temp residual +${(m.t - m.x).toFixed(0)} °C)` });
  if (ld) {
    a.push({
      k: "leak",
      txt: `Raise work order: air in-leakage (O₂ reads +${(m.o - S.o2).toFixed(1)} % vs damper-expected)`,
    });
  }
  if (S.set > C.opt + 0.1) {
    a.push({ k: "o2", txt: `Ramp O₂ setpoint to ${C.opt.toFixed(1)} % (now ${S.set.toFixed(1)} %)` });
  }
  const eo = model(S.load, C.opt, x0(m));
  const fn = fuel(S.load, m.ec);
  const fo = fuel(S.load, eo);
  return { a, fd, ld, eo, sv: (fn - fo) * C.cost, co: (fn - fo) * C.ef };
}

let cur = meas();
let pl = plan(cur);
let lastRec = "";

function spark(id, ser, lo, hi, cols, dash) {
  const W = 300;
  const H = 120;
  const sv = $(id);
  let s = "";
  ser.forEach((a, i) => {
    if (dash && dash[i] != null) {
      const y = H - ((dash[i] - lo) / (hi - lo)) * H;
      s += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="${cols[i]}" stroke-dasharray="4 3" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
      return;
    }
    const p = a
      .map(
        (v, j) =>
          `${((j / 59) * W).toFixed(1)},${(
            H -
            ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * H
          ).toFixed(1)}`
      )
      .join(" ");
    s += `<polyline fill="none" stroke="${cols[i]}" stroke-width="2" vector-effect="non-scaling-stroke" points="${p}"/>`;
  });
  sv.innerHTML = s;
}

function forecast() {
  const b = [];
  let a = 0;
  let c = 0;
  let mx = 0;
  for (let h = 0; h < 24; h++) {
    const l = S.load * (0.9 + 0.2 * Math.sin(((h - 6) / 24) * 2 * Math.PI));
    const en = model(l, cur.oc, tfgOf(l, S.foul) - 6 * S.leak);
    const eo = model(l, C.opt, tfgOf(l, 0));
    const kn = fuel(l, en) * C.ef;
    const ko = fuel(l, eo) * C.ef;
    a += kn;
    c += ko;
    mx = Math.max(mx, kn, ko);
    b.push([kn, ko]);
  }
  $("fc").innerHTML = b
    .map(
      (v) =>
        `<div><i style="height:${(v[0] / mx) * 100}%;background:var(--b1)"></i><i style="height:${
          (v[1] / mx) * 100
        }%;background:var(--b2)"></i></div>`
    )
    .join("");
  $("fcl").innerHTML = `<span style="color:var(--b1)">■</span> current operation · <span style="color:var(--b2)">■</span> AI-optimised · Forecast saving ${(
    (a - c) /
    1000
  ).toFixed(2)} t CO₂ over 24 h (baseline load-profile forecast; LSTM planned)`;
}

function render() {
  const m = cur;
  const p = pl;
  const fn = fuel(S.load, m.ec);
  const eo = p.eo;

  $("k1").textContent = m.ec.toFixed(1);
  $("k1n").textContent = `Optimal ${eo.toFixed(1)} % (${eo - m.ec >= 0 ? "+" : ""}${(
    eo - m.ec
  ).toFixed(1)} pts)`;
  $("k2").textContent = (EA(m.oc) * 100).toFixed(0);
  $("k2n").textContent = `O₂ ${m.oc.toFixed(1)} % in flue gas`;
  $("k3").textContent = Math.round(fn * C.cost).toLocaleString("en-IN");
  $("k3n").textContent = `Coal · ${fn.toFixed(1)} GJ/h`;
  $("k4").textContent = Math.round(fn * C.ef).toLocaleString("en-IN");
  $("k4n").textContent = "fossil CO₂ at current efficiency";

  const ann = p.sv > 15;
  let h;
  if (!p.a.length && !ann) {
    h = "Operating near optimum. No action needed.";
  } else {
    h =
      p.a.map((x) => `<div class="act">• ${x.txt}</div>`).join("") ||
      '<div class="act">• Hold current setpoints</div>';
    h += `<small>Saves ₹${Math.round(p.sv)}/hr · ${Math.round(
      p.co
    )} kg CO₂/hr<br>≈ ₹${((p.sv * C.hrs) / 1e5).toFixed(1)} lakh and ${(
      (p.co * C.hrs) /
      1000
    ).toFixed(0)} t CO₂ per year (${C.hrs.toLocaleString("en-IN")} h)</small>`;
  }

  if (h !== lastRec) {
    $("rec").innerHTML = h;
    lastRec = h;
  }
  $("ap").disabled = !p.a.length;

  const f = $("fd");
  f.innerHTML =
    !p.fd && !p.ld
      ? '<div class="box">All systems normal<small>Residual within ±15 °C of model; O₂ matches damper position</small></div>'
      : (p.fd
          ? `<div class="box bad"><b>Fouling suspected</b><small>Flue gas ${(
              m.t - m.x
            ).toFixed(0)} °C above model → heat-transfer surfaces losing efficiency</small></div>`
          : "") +
        (p.ld
          ? `<div class="box bad" style="margin-top:6px"><b>Air in-leakage suspected</b><small>O₂ ${(
              m.o - S.o2
            ).toFixed(1)} % above damper-expected value</small></div>`
          : "");

  if (p.fd && !S.det.f) {
    log("DIAGNOSE", "Flue-gas residual above 15 °C → fouling. Simulated best action: soot-blow + O₂ trim.");
    log("RECOMMEND", "Soot-blow request raised, awaiting operator approval.");
  }
  if (p.ld && !S.det.l) {
    log("DIAGNOSE", "Measured O₂ above damper-expected → air in-leakage after the furnace.");
    log("RECOMMEND", "Maintenance work order proposed, awaiting approval.");
  }
  S.det = { f: p.fd, l: p.ld };
}

function tick() {
  S.foul += (S.foulT - S.foul) * 0.15;
  S.leak += (S.leakT - S.leak) * 0.15;
  S.o2 += Math.max(-0.2, Math.min(0.2, S.set - S.o2));
  cur = meas();
  pl = plan(cur);
  S.h.push([cur.e, cur.t, cur.x, pl.eo]);
  if (S.h.length > 60) S.h.shift();
  const H = S.h;
  while (H.length < 60) H.unshift(H[0]);
  spark("c1", [H.map((r) => r[0]), null], 77, 86, ["#2fa874", "#8aa"], [null, pl.eo]);
  spark("c2", [H.map((r) => r[1]), H.map((r) => r[2])], 150, 230, ["#d9531e", "#3b82f6"]);
  render();
  if (S.t++ % 5 === 0) forecast();
}

$("load").oninput = (e) => {
  S.load = +e.target.value;
  $("lv").textContent = S.load.toFixed(1);
  log("OBSERVE", `Steam load set to ${S.load.toFixed(1)} TPH`);
};

$("o2").oninput = (e) => {
  S.set = +e.target.value;
  $("ov").textContent = S.set.toFixed(1);
  if (S.set < 3) {
    log("OBSERVE", "O₂ setpoint below 3.0 % safety floor: unburnt carbon and CO would rise");
  }
};

$("bf").onclick = () => {
  S.foulT = 1;
  log("OBSERVE", "Fault injected: fouling of heat-transfer surfaces");
};

$("bl").onclick = () => {
  S.leakT = 1;
  log("OBSERVE", "Fault injected: air in-leakage");
};

$("br").onclick = () => {
  Object.assign(S, { foulT: 0, leakT: 0, foul: 0, leak: 0, set: 6.5, o2: 6.5, load: 8, done: [] });
  $("o2").value = 6.5;
  $("ov").textContent = "6.5";
  $("load").value = 8;
  $("lv").textContent = "8.0";
  $("rpc").hidden = true;
  log("OBSERVE", "Simulation reset to baseline");
};

$("ap").onclick = () => {
  pl.a.forEach((x) => {
    if (x.k === "soot") {
      S.foulT = 0;
      S.done.push("Soot-blow");
      log("ACT", "Operator approved: soot-blow cycle started");
    }
    if (x.k === "leak") {
      S.leakT = 0;
      S.done.push("Air-leak work order");
      log("ACT", "Operator approved: work order raised, leak sealed (simulated)");
    }
    if (x.k === "o2") {
      S.set = C.opt;
      $("o2").value = C.opt;
      $("ov").textContent = C.opt.toFixed(1);
      S.done.push("O₂ trim to 3.5 %");
      log("ACT", "Operator approved: O₂ ramping down to 3.5 % (floor 3.0 %)");
    }
  });
};

$("rp").onclick = () => {
  const m = cur;
  const fn = fuel(S.load, m.ec);
  const p = pl;
  $("rpt").textContent = [
    "STEAMSENSE AI · ENERGY & SCOPE-1 SUMMARY (simulated data)",
    `Unit-2 coal boiler · load ${S.load.toFixed(1)} TPH`,
    `Efficiency: ${m.ec.toFixed(1)} % (optimum ${p.eo.toFixed(1)} %)`,
    `Fuel: ${fn.toFixed(1)} GJ/h · ₹${Math.round(fn * C.cost).toLocaleString("en-IN")}/hr`,
    `Scope-1 CO₂: ${Math.round(fn * C.ef).toLocaleString("en-IN")} kg/h`,
    `Active faults: ${
      p.a
        .filter((x) => x.k !== "o2")
        .map((x) => (x.k === "soot" ? "fouling" : "air in-leakage"))
        .join(", ") || "none"
    }`,
    `Actions approved: ${S.done.join(", ") || "none yet"}`,
    `Potential if applied: ₹${((p.sv * C.hrs) / 1e5).toFixed(1)} lakh and ${(
      (p.co * C.hrs) /
      1000
    ).toFixed(0)} t CO₂ per year (${C.hrs} h)`,
    `Assumptions: coal ₹${C.cost}/GJ, ${C.ef} kg CO₂/GJ, ${C.hpt} GJ per tonne steam.`,
  ].join("\n");
  $("rpc").hidden = false;
  $("rpc").scrollIntoView({ behavior: "smooth", block: "nearest" });
  log("REPORT", "Energy and Scope-1 summary generated");
};

log("OBSERVE", "Telemetry stream connected (simulated, 1 Hz)");
for (let i = 0; i < 3; i++) tick();
forecast();
setInterval(tick, 1000);
