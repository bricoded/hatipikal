import { mountVisual } from "./visuals.js";
/** Six small working versions of the app's modules. All sample data, no storage, no network. */
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in n && k !== "list" ? (n[k] = v) : n.setAttribute(k, v); n.append(...kids.filter((x) => x != null)); return n; };
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const nf = (lang, d = 1) => new Intl.NumberFormat(lang, { minimumFractionDigits: d, maximumFractionDigits: d });

const DATA = [[74.9, 74.6, 74.7, 73.8, 73.1, 72.9, 71.8, 71.2, 71.3, 70.1, 69.2, 68.4], [27.4, 27.2, 26.9, 26.8, 26.1, 25.7, 25.2, 25.0, 24.3, 23.9, 23.2, 22.8], [29.6, 29.6, 29.8, 29.9, 30.1, 30.1, 30.4, 30.5, 30.7, 30.8, 31.1, 31.3]];

function progress(t, lang) {
  const v = el("span", { className: "pg__v" }), u = el("span", { className: "pg__u" }), d = el("span", { className: "pg__d", "aria-live": "off" }), chart = el("div", { className: "pg__chart" }), dot = el("span", { className: "pg__dot" }), line = el("span", { className: "pg__line" });
  const range = el("input", { type: "range", min: 0, max: 110, value: 110, "aria-label": t.d }), pills = t.metrics.map((m, i) => el("button", { type: "button", className: "pick", textContent: m, onclick: () => { cur = i; morph(); } }));
  let cur = 0, shown = [...DATA[0]], raf;
  chart.innerHTML = '<svg viewBox="0 0 110 100" preserveAspectRatio="none" aria-hidden="true"><path class="a" fill="#fffbf5" fill-opacity=".45"/><path class="l" fill="none" stroke="#c9512c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>'; chart.append(line, dot, range);
  const y = (x) => { const a = DATA[cur], lo = Math.min(...a), hi = Math.max(...a); return 88 - ((x - lo) / (hi - lo)) * 74; };
  let ys = DATA[0].map(y);
  const at = (k) => { const i = Math.min(10, Math.floor(k)), f = k - i, s = f * f * (3 - 2 * f); return [ys[i] + (ys[i + 1] - ys[i]) * s, DATA[cur][i] + (DATA[cur][i + 1] - DATA[cur][i]) * s]; };
  const draw = () => {
    let p = ""; for (let i = 0; i <= 88; i++) { const k = i / 8; p += `${i ? "L" : "M"}${(k * 10).toFixed(2)} ${at(k)[0].toFixed(2)}`; }
    chart.querySelector(".l").setAttribute("d", p); chart.querySelector(".a").setAttribute("d", p + "L110 100L0 100Z");
    const k = +range.value / 10, [yy, val] = at(k), diff = val - DATA[cur][0], wk = Math.round(k) + 1; dot.style.left = line.style.left = k / 11 * 100 + "%"; dot.style.top = yy + "%";
    v.textContent = nf(lang).format(val); u.textContent = cur === 1 ? "%" : "kg"; d.innerHTML = `${t.week} ${wk}<br>${diff > 0 ? "+" : diff < 0 ? "−" : ""}${nf(lang).format(Math.abs(diff))} ${t.start}`; range.setAttribute("aria-valuetext", `${t.week} ${wk}, ${v.textContent} ${u.textContent}`);
    pills.forEach((b, i) => b.setAttribute("aria-pressed", i === cur));
  };
  const morph = () => { cancelAnimationFrame(raf); const from = [...ys], to = DATA[cur].map(y), t0 = performance.now(); const go = (n) => { const q = still ? 1 : Math.min(1, (n - t0) / 650), e = 1 - Math.pow(1 - q, 4); ys = to.map((b, i) => from[i] + (b - from[i]) * e); draw(); if (q < 1) raf = requestAnimationFrame(go); }; go(t0); };
  range.oninput = draw; draw();
  return [el("div", { className: "pillrow" }, ...pills), el("div", { className: "pg__top" }, v, u, d), chart];
}

function desk(t) {
  const tone = ["#ecbda6", "#c9d29b", "#a9bff0", "#e5c28a", "#e7a08a"], state = t.rows.map((r) => r[2]); let tab = 0;
  const ul = el("ul", { className: "rows" }), msg = el("p", { className: "empty" }), tabs = t.tabs.map((x, i) => el("button", { type: "button", className: "pick", textContent: x, onclick: () => { tab = i; draw(); } }));
  const draw = () => {
    tabs.forEach((b, i) => b.setAttribute("aria-pressed", i === tab)); ul.textContent = ""; msg.textContent = "";
    t.rows.forEach(([n, s], i) => { if (!tab && state[i] !== 1) return; const li = el("li", {}, el("span", { className: "ava", textContent: n[0], style: `background:${tone[i]}` }), el("span", {}, el("b", { textContent: n }), el("small", { textContent: s })),
      state[i] === 1 ? el("button", { type: "button", className: "pick", textContent: t.reply, ariaLabel: `${t.reply}: ${n}`, onclick: () => { state[i] = 2; if (tab) return draw(); li.classList.add("is-gone"); setTimeout(() => { draw(); (ul.querySelector("button") || tabs[1]).focus({ preventScroll: true }); }, still ? 0 : 320); } }) : state[i] === 2 ? el("em", { textContent: t.done }) : el("span")); ul.append(li); });
    if (!ul.children.length) msg.textContent = t.empty;
  };
  draw(); return [el("div", { className: "pillrow" }, ...tabs), ul, msg];
}

function training(t, lang) {
  let kg = 16, left = 0, timer; const out = el("output", {}), foot = el("p", { className: "tr__foot", role: "status" }), done = [1, 0, 0, 0], reps = [10, 10, 8, 8];
  const f = (x) => nf(lang, x % 1 ? 1 : 0).format(x);
  const sets = reps.map((r, i) => el("button", { type: "button", className: "set", ariaLabel: `${t.set} ${i + 1}, ${r} ${t.reps}`, onclick: () => { done[i] ^= 1; clearInterval(timer); if (done[i] && done.includes(0)) { left = 60; timer = setInterval(() => { left--; if (left <= 0 || !out.isConnected) clearInterval(timer); draw(); }, 1000); } else left = 0; draw(); } }, el("span", { textContent: r }), el("span", { textContent: t.reps })));
  const draw = () => { out.textContent = `${f(kg)} ${t.unit}`; sets.forEach((b, i) => b.setAttribute("aria-pressed", !!done[i])); foot.textContent = done.every(Boolean) ? `${t.done}${f(kg + 2)} ${t.unit}` : left > 0 ? `${t.rest} 0:${String(left % 60).padStart(2, "0")}`.replace("0:00", "1:00") : ""; };
  const step = (d) => el("button", { type: "button", textContent: d < 0 ? "−" : "+", ariaLabel: d < 0 ? t.less : t.more, onclick: () => { kg = Math.min(48, Math.max(4, kg + d)); draw(); } });
  draw(); return [el("div", { className: "tr__top" }, el("b", { textContent: t.ex }), el("div", { className: "step" }, step(-2), out, step(2))), el("div", { className: "sets" }, ...sets), foot];
}

function meals(t) {
  const on = new Set([0]), note = el("div", { className: "note", ariaLive: "polite" });
  const btn = t.m.map(([n], i) => el("button", { type: "button", className: "pick", textContent: n, onclick: () => { on.has(i) ? on.delete(i) : on.add(i); draw(); } }));
  const draw = () => {
    btn.forEach((b, i) => b.setAttribute("aria-pressed", on.has(i))); const sum = new Map();
    for (const i of on) for (const [k, q] of Object.entries(t.m[i][1])) { const [n, u = ""] = q.split(" "); const o = sum.get(k) || [0, u]; sum.set(k, [o[0] + +n, u]); }
    note.textContent = ""; note.append(el("h4", { textContent: t.list })); if (!sum.size) return note.append(el("p", { textContent: t.none }));
    note.append(el("ul", {}, ...[...sum].map(([k, [n, u]], i) => el("li", { style: `--i:${i}` }, el("span", { textContent: k }), el("span", { textContent: `${n} ${u}`.trim() })))));
  };
  draw(); return [el("div", { className: "ml" }, el("div", { className: "ml__m" }, ...btn), note)];
}

function ai(t) {
  const chat = el("div", { className: "chat", role: "log" }), say = (x, me) => { const m = el("div", { className: "msg" + (me ? " me" : "") }); m.append(x); chat.append(m); while (chat.children.length > 3) chat.firstChild.remove(); return m; };
  say(t.hello); say(t.qa[1][0], 1); say(t.qa[1][1]); let busy = 0;
  const btn = t.qa.map(([q, a]) => el("button", { type: "button", className: "pick", textContent: q, onclick: () => {
    if (busy) return; busy = 1; say(q, 1); const m = say(""); m.innerHTML = "<i></i><i></i><i></i>"; const words = a.split(" "); let i = 0;
    setTimeout(() => { m.textContent = ""; if (still) { m.textContent = a; busy = 0; return; } const go = setInterval(() => { m.textContent += (i ? " " : "") + words[i++]; if (i >= words.length) { clearInterval(go); busy = 0; } }, 48); }, still ? 0 : 700);
  } }));
  return [chat, el("div", { className: "pillrow" }, ...btn)];
}

function habits(t) {
  const col = ["#8fb0ff", "#ffb45e", "#ff7a5c"], val = [0.625, 0.75, 0.5], R = [84, 66, 48], C = R.map((r) => 2 * Math.PI * r), wrap = el("div", { className: "hb" });
  wrap.innerHTML = `<svg viewBox="0 0 200 200" role="img" aria-label="${t.rings.join(", ")}">${R.map((r, i) => `<circle cx="100" cy="100" r="${r}" stroke="${col[i]}" stroke-opacity=".2"/><circle class="f" cx="100" cy="100" r="${r}" stroke="${col[i]}" stroke-dasharray="${C[i]}" transform="rotate(-90 100 100)"/>`).join("")}</svg>`;
  const f = [...wrap.querySelectorAll(".f")], btn = t.rings.map((x, i) => { const b = el("button", { type: "button", className: "pick", onclick: () => { val[i] = val[i] >= 1 ? 0.125 : Math.min(1, val[i] + 0.125); draw(); } }); const s = el("span"); s.style.background = col[i]; b.append(s, x); return b; });
  const names = [[t.others[0], 74], [t.me, 0], [t.others[1], 61]], bars = names.map(([n], i) => el("div", { className: "bar" }, el("span", { textContent: n }), el("i"), el("span")));
  const draw = () => { val.forEach((v, i) => { f[i].style.strokeDashoffset = C[i] * (1 - v); btn[i].setAttribute("aria-label", `${t.rings[i]}, ${Math.round(v * 100)}%`); }); const me = Math.round(val.reduce((a, b) => a + b) / 3 * 100); bars.forEach((b, i) => { const v = i === 1 ? me : names[i][1]; b.style.setProperty("--v", v + "%"); if (i === 1) b.style.setProperty("--bc", "#ffb45e"); b.lastChild.textContent = v; }); };
  draw(); wrap.append(el("div", { className: "pillrow" }, ...btn), el("div", { className: "board" }, el("b", { textContent: t.board }), ...bars)); return [wrap];
}

/** One panel per module: its picture (which opens onto the full explanation), and the working demo beside it. */
let live = [];
export function mountTools(root, copy, lang) {
  live.forEach((v) => v.stop()); live = []; root.textContent = "";
  const T = copy.tools, L = copy.modules, demo = { metrics: ["progress", progress], dashboard: ["desk", desk], training: ["training", training], nutrition: ["meals", meals], ai: ["ai", ai], vitality: ["habits", habits] };
  copy.moduleList.forEach((m, i) => {
    const [key, fn] = demo[m.visual], t = T[key], canvas = el("canvas", { "aria-hidden": "true" }), id = "more-" + m.id;
    const more = el("div", { className: "pic__more", id }, el("div", { className: "more" }, el("p", { className: "more__who", textContent: m.audience }), el("p", { className: "more__sum", textContent: m.summary }), el("div", { className: "more__two" }, el("div", {}, el("h4", { textContent: L.challenge }), el("p", { textContent: m.challenge })), el("div", {}, el("h4", { textContent: L.solution }), el("p", { textContent: m.solution })))));
    const btn = el("button", { type: "button", className: "pic__btn", textContent: L.open, "aria-expanded": "false", "aria-controls": id }), pic = el("div", { className: "pic" }, canvas, more, el("span", { className: "pic__tag", textContent: m.label }), btn);
    const set = (on) => { const now = pic.offsetHeight; pic.classList.toggle("is-open", on); more.inert = !on; btn.setAttribute("aria-expanded", on); btn.textContent = on ? L.close : L.open; btn.setAttribute("aria-label", `${btn.textContent}: ${m.title}`); pic.style.minHeight = on ? Math.max(now, more.firstChild.offsetHeight) + "px" : ""; };
    more.inert = true; btn.onclick = () => set(!pic.classList.contains("is-open")); canvas.onclick = () => set(true); pic.addEventListener("keydown", (e) => { if (e.key === "Escape" && pic.classList.contains("is-open")) { set(false); btn.focus(); } });
    btn.setAttribute("aria-label", `${L.open}: ${m.title}`);
    const a = el("article", { className: "mod", id: m.id, style: `--i:${i}` }, el("div", { className: "mod__main" }, pic, el("div", { className: "mod__meta" }, el("h3", { textContent: m.title }), el("p", { className: "mod__tags" }, ...m.tags.map((x) => el("span", { textContent: x }))))),
      el("div", { className: "tool", id: "tool-" + key, role: "group", "aria-label": t.t }, el("p", { className: "tool__d", textContent: t.d }), el("div", { className: "tool__ui" }, ...fn(t, lang))));
    root.append(a); const v = mountVisual(canvas, m.visual); live.push(v); a.cover = v.cover;
    a.addEventListener("pointermove", (e) => { const r = a.getBoundingClientRect(); a.style.setProperty("--x", e.clientX - r.left + "px"); a.style.setProperty("--y", e.clientY - r.top + "px"); v.aim((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); }, { passive: true });
    new ResizeObserver(() => a.style.setProperty("--ph", a.offsetHeight + "px")).observe(a);
  });
}
