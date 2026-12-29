import { CONFIG } from "./config.js";
import { COPY } from "./i18n.js";
import { mountTools } from "./tools.js";
import { toggleSound, soundTick, silence } from "./sound.js";
import { HOURS } from "./world/hours.js";
import Lenis from "../vendor/lenis.mjs";

const stacks = matchMedia("(min-width: 1081px) and (min-height: 640px)");
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches, body = document.body, P_END = 6.86;
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
let lang = new URLSearchParams(location.search).get("lang") || read("lang") || (navigator.language || "en").slice(0, 2); if (!COPY[lang]) lang = "en";
let world = null, copy = COPY[lang], stops = [], railBtns = [], mods = [];

/* ---------- words ---------- */
const lines = (arr) => { let i = 0; return arr.map((l) => `<span class="ln">${l.split(" ").map((w) => `<span class="wd" style="--i:${i++}">${w}</span>`).join(" ")}</span>`).join(" "); };
const hhmm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
const mins = (t) => { const [h, m] = t.split(":"); return +h * 60 + +m; };
const localNow = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const X = (m) => clamp((m - 360) / 1080) * 100;

function paint() {
  copy = COPY[lang]; document.documentElement.lang = lang; document.title = copy.meta.title; $('meta[name="description"]').content = copy.meta.desc;
  $$("[data-t]").forEach((n) => { n.textContent = n.dataset.t.split(".").reduce((o, k) => o[k], copy); });
  $$("[data-app]").forEach((a) => { a.href = CONFIG.appUrl[lang]; });
  $$("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === lang));
  $("#hero-h").innerHTML = lines(copy.hero.h);
  $("#stops").innerHTML = copy.stops.map((s) => `<article class="stop is-off"><h2>${lines(s.h)}</h2><p>${s.p}</p></article>`).join(""); stops = $$(".stop");
  $$("#rail-scale button").forEach((b) => b.remove());
  railBtns = copy.stops.map((s, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = s.rail; b.setAttribute("aria-label", `${HOURS[i + 1].time}, ${s.rail}`); b.style.left = X(mins(HOURS[i + 1].time)) + "%"; b.onclick = () => goP(i + 1.08); $("#rail-scale").append(b); return b; });
  $("#sound").setAttribute("aria-label", copy.sound[$("#sound").getAttribute("aria-pressed") === "true" ? 1 : 0]);
  $("#again-h").innerHTML = `<span class="a">${copy.again.a}</span> <span class="b">${copy.again.b.replace("hatipikal", '<span class="wide">hatipikal</span>')}</span>`;
  body.classList.remove("is-down"); $("#tab-clients").textContent = copy.for.tabs[0]; $("#tab-coaches").textContent = copy.for.tabs[1];
  $("#for-panels").innerHTML = ["clients", "coaches"].map((k) => `<div class="panel" role="tabpanel" id="panel-${k}" aria-labelledby="tab-${k}"><h2>${copy.for[k].h}</h2><dl>${copy.for[k].items.map(([a, b], i) => `<div style="--i:${i}"><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl></div>`).join("");
  mountTools($("#grid"), copy, lang); mods = $$(".mod"); mountForm(); clockText(); world?.relabel(); side = -1; tick0 = true;
}
function clockText() { const m = localNow(), n = $("#rail-now"); $("#contact-h").innerHTML = copy.contact.h(hhmm(m), m < 450).map((l) => `<span>${l}</span>`).join(" "); n.textContent = copy.now; const inside = m >= 360; n.hidden = !inside; n.style.left = clamp(X(m), 3, 97) + "%"; }
$$(".word").forEach((w) => { if (CONFIG.logo) w.innerHTML = `<img src="${CONFIG.logo}" alt="">`; });
$("#mail").textContent = CONFIG.email; $("#mail").href = "mailto:" + CONFIG.email;
CONFIG.socials.forEach((s) => { const a = document.createElement("a"); a.href = s.url; a.textContent = s.name; a.rel = "noopener"; $("#social").append(a); });
$$("[data-lang]").forEach((b) => (b.onclick = () => { lang = b.dataset.lang; save("lang", lang); paint(); }));

/* ---------- contact ---------- */
function mountForm() {
  const t = copy.contact, f = $("#form"), keep = Object.fromEntries(new FormData(f)), fld = (id, label, ctl, w) => `<div class="f${w ? " w" : ""}"><label for="f-${id}">${label}</label>${ctl}<span class="err" id="e-${id}"></span></div>`;
  f.innerHTML = fld("name", t.name, `<input id="f-name" name="name" autocomplete="name" aria-describedby="e-name">`, 1) + fld("email", t.email, `<input id="f-email" name="email" type="email" autocomplete="email" aria-describedby="e-email">`, 1) + fld("phone", t.phone, `<input id="f-phone" name="phone" type="tel" autocomplete="tel">`) + fld("role", t.role, `<select id="f-role" name="role">${t.roles.map((r) => `<option>${r}</option>`).join("")}</select>`) + fld("message", t.msg, `<textarea id="f-message" name="message" aria-describedby="e-message"></textarea>`, 1) + `<input class="hp" name="company_site" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="door" type="submit">${t.send}</button><p class="form__msg" role="status"></p>`;
  for (const k of ["name", "email", "phone", "message"]) if (keep[k]) f.elements[k].value = keep[k];
}
$("#form").addEventListener("submit", async (e) => {
  e.preventDefault(); const t = copy.contact, f = e.target, d = Object.fromEntries(new FormData(f)), out = $(".form__msg", f), btn = $("button", f); if (d.company_site) return;
  const bad = { name: d.name.trim() ? "" : t.eName, email: /^\S+@\S+\.\S{2,}$/.test(d.email.trim()) ? "" : t.eEmail, message: d.message.trim() ? "" : t.eMsg };
  for (const [k, m] of Object.entries(bad)) { $("#e-" + k).textContent = m; f.elements[k].setAttribute("aria-invalid", !!m); }
  const first = Object.keys(bad).find((k) => bad[k]); if (first) return f.elements[first].focus();
  if (!CONFIG.formEndpoint) { const b = `${d.message}\n\n${d.name}\n${d.email}${d.phone ? "\n" + d.phone : ""}\n${d.role}`; location.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent("Hatipikal: " + d.name)}&body=${encodeURIComponent(b)}`; out.textContent = t.mail; return; }
  btn.disabled = true; btn.textContent = t.sending; delete d.company_site;
  try { const r = await fetch(CONFIG.formEndpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(d) }); if (!r.ok) throw 0; out.textContent = t.ok; f.reset(); } catch { out.textContent = t.fail + CONFIG.email; }
  btn.disabled = false; btn.textContent = t.send;
});

/* ---------- scroll ---------- */
const lenis = reduced ? null : new Lenis({ lerp: 0.1, wheelMultiplier: 0.9, anchors: false });
const secs = Object.fromEntries(["day", "again", "for", "tools", "contact"].map((k) => [k, $("#" + k)])); let M = {}, VH = innerHeight;
function measure() { VH = innerHeight; for (const k in secs) { M[k] = { top: secs[k].offsetTop, h: secs[k].offsetHeight }; } }
const scrollTo = (y, d) => { lenis ? lenis.scrollTo(y, { duration: d ?? clamp(Math.abs(y - scrollY) / (VH * 2.2), 0.9, 3.2), easing: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }) : window.scrollTo(0, y); };
const goP = (p) => scrollTo((p / P_END) * (M.day.h - VH));
document.addEventListener("click", (e) => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const t = $(a.getAttribute("href")); if (!t) return; e.preventDefault(); menu(false); scrollTo(t.id === "day" ? 0 : t.offsetTop + (t.id === "tools" ? 0 : t.id === "for" ? VH * 0.05 : 0)); if (a.classList.contains("skip")) { t.tabIndex = -1; t.focus({ preventScroll: true }); } });
const sheet = $("#sheet"), burger = $("#burger");
function menu(open) { sheet.hidden = !open; burger.setAttribute("aria-expanded", open); $("span", burger).textContent = open ? copy.nav.close : copy.nav.menu; body.classList.toggle("is-menu", open); open ? lenis?.stop() : lenis?.start(); }
burger.onclick = () => menu(sheet.hidden); addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) { menu(false); burger.focus(); } });
const tabs = [$("#tab-clients"), $("#tab-coaches")]; tabs.forEach((b, i) => { b.onclick = () => scrollTo(M.for.top + (M.for.h - VH) * (i ? 0.86 : 0.08), 1.5); b.onkeydown = (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { tabs[1 - i].focus(); tabs[1 - i].click(); } }; });
$("#sound").onclick = (e) => { const on = toggleSound(); e.currentTarget.setAttribute("aria-pressed", on); e.currentTarget.setAttribute("aria-label", copy.sound[on ? 1 : 0]); };
let ptr = [innerWidth / 2, innerHeight / 2]; addEventListener("pointermove", (e) => { ptr = [e.clientX, e.clientY]; world?.pointer(e.clientX, e.clientY); }, { passive: true });
document.addEventListener("visibilitychange", () => silence(document.hidden));

/* keyboard focus never lands on a panel that another one is covering */
$("#grid").addEventListener("focusin", (e) => { const n = e.target.closest(".mod"), i = mods.indexOf(n); if (i < 0 || !stacks.matches || reduced || +(n.style.getPropertyValue("--back") || 0) < 0.12) return; const y = $("#grid").getBoundingClientRect().top + scrollY + mods.slice(0, i).reduce((s, x) => s + x.offsetHeight + 16, 0); lenis ? lenis.scrollTo(y - 76, { immediate: true }) : window.scrollTo(0, y - 76); });

/* the clock holds still at each stop and runs between them */
const T = HOURS.map((h) => mins(h.time));
function clock(p) { const k = Math.min(6, Math.floor(p + 0.16)), f = p - k; if (k === 6) return T[6] + ss(0.3, 0.8, f) * (1440 + T[0] - T[6]); return T[k] + (k === 0 ? clamp(f / 0.82) : ss(0.28, 0.84, f)) * (T[k + 1] - T[k]); }

const hovers = matchMedia("(hover:hover)").matches; let lastY = 0, side = -1, stop = -2, tick0 = true, zoom = 0, place = "", lastT = performance.now(), slow = 0, fast = 0, avg = 16, raised = 0, warm = 0;
const railSun = $("#rail-sun"), railTime = $("#rail-time"), tag = $("#tag"), hero = $("#hero"), hint = $("#hint"), forHint = $(".for__hint");
function frame(now) {
  const raw = now - lastT, dt = Math.min(raw / 1000, 0.05); lastT = now; lenis?.raf(now);
  const y = scrollY, vis = (k) => y + VH > M[k].top && y < M[k].top + M[k].h;
  const p = clamp(y / (M.day.h - VH)) * P_END, inDay = vis("day"), inFor = vis("for"), inEnd = vis("contact");
  const where = y < M.day.top + M.day.h - VH * 0.6 ? "day" : y < M.for.top - VH * 0.5 ? "again" : y < M.tools.top - VH * 0.08 ? "for" : y < M.contact.top - VH * 0.08 ? "tools" : "contact";
  if (where !== place) { place = where; body.dataset.place = where; tick0 = true; }
  if (Math.abs(y - lastY) > 6) { body.classList.toggle("is-down", y > lastY && (where === "tools" || where === "again" || where === "contact")); lastY = y; }
  const near = Math.round(p), here = where === "day" ? (Math.abs(p - near - 0.06) < 0.27 ? near : -1) : -2;
  if (here !== stop || tick0) {
    stop = here; hero.classList.toggle("is-off", !(where === "day" && p < 0.24)); stops.forEach((s, i) => s.classList.toggle("is-off", stop !== i + 1)); railBtns.forEach((b, i) => stop === i + 1 ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"));
  }
  const room = world ? world.state.room : near; body.dataset.ink = where === "day" ? HOURS[clamp(room, 0, 6)].ink : where === "again" || where === "tools" ? "dark" : "light"; tick0 = false;
  hint.classList.toggle("is-on", where === "day" && p < 0.12 && ready && matchMedia("(hover:hover)").matches);
  if (where === "day") { const m = clock(p), w = m % 1440; railTime.textContent = hhmm(m); railSun.style.left = X(w) + "%"; railSun.style.opacity = w < 360 ? 0.25 : 1; }
  if (vis("again")) { const k = clamp((y + VH - M.again.top) / (M.again.h + VH * 0.2)); $(".wide").style.setProperty("--w", 62 + 63 * ss(0.42, 0.86, k) + "%"); }
  /* panels stack like a deck: each one eases back as the next slides over it */
  if (vis("tools") && stacks.matches && !reduced) { const tops = mods.map((n) => n.getBoundingClientRect().top); mods.forEach((n, i) => { const h = n.offsetHeight, c = i < mods.length - 1 ? clamp(1 - (tops[i + 1] - tops[i] - 14) / h) : 0; n.style.setProperty("--back", c.toFixed(3)); n.cover(c > 0.93); }); }
  if (inFor) {
    const f = clamp((y - M.for.top) / (M.for.h - VH)); zoom = ss(0.3, 0.72, f); const s = f > 0.5 ? 1 : 0;
    if (s !== side) { side = s; tabs.forEach((b, i) => { b.setAttribute("aria-selected", i === s); b.tabIndex = i === s ? 0 : -1; }); $$(".panel").forEach((n, i) => n.classList.toggle("is-off", i !== s)); }
    forHint.classList.toggle("is-on", f > 0.72 && matchMedia("(hover:hover)").matches);
    const c = world?.facade.cell, on = hovers && !!c && where === "for" && !(ptr[0] < innerWidth * 0.45); tag.classList.toggle("is-on", on);
    if (on) { const n = Math.abs(c[0] * 7 + c[1] * 13), key = n + lang; if (tag.dataset.k !== key) { tag.dataset.k = key; tag.innerHTML = `<b>${copy.for.people[n % 12]}</b> ${copy.for.states[(n * 5 + 3) % 8]}`; } tag.style.transform = `translate(${Math.min(ptr[0] + 18, innerWidth - 300)}px, ${ptr[1] - 52}px)`; }
  } else if (tag.classList.contains("is-on")) tag.classList.remove("is-on");
  if (world && ready && !document.hidden) {
    let drew = true;
    world.state.off = inEnd && innerWidth > 860 ? -0.255 : 0;
    if (inFor) world.facadeFrame(dt, zoom); else if (inEnd) { if (world.state.target !== 0) world.jump(0); world.frame(dt); } else if (inDay || (where === "again" && y < M.again.top)) { world.set(p); if (Math.abs(world.state.p - p) > 2.4) world.jump(p + Math.sign(world.state.p - p) * 0.5); world.frame(dt); soundTick(p, world.items[6].uBeat.value); } else drew = false;
    /* keep it smooth on any machine: trade pixels for frames */
    if (drew && raw < 200 && ++warm > 40) { avg += (raw - avg) * 0.06; if (avg > 23) { if (++slow > 45) { slow = 0; world.quality(world.dpr - 0.15); } } else slow = 0; if (avg < 18 && raised < 2) { if (++fast > 200) { fast = 0; raised++; world.quality(world.dpr + 0.25); } } else fast = 0; }
  }
  if (!world && document.documentElement.classList.contains("no-gl")) { const h = HOURS[clamp(near, 0, 6)]; document.documentElement.style.setProperty("--h1", where === "for" ? "#0b1c3c" : h.wall); document.documentElement.style.setProperty("--h2", where === "for" ? "#24408a" : h.haze); }
  requestAnimationFrame(frame);
}

/* ---------- start ---------- */
let ready = false; paint(); measure(); new ResizeObserver(() => { measure(); }).observe(document.querySelector("main")); addEventListener("resize", () => { measure(); world?.resize(); }); setInterval(clockText, 20000);
const loader = $("#loader"), lt = $("#loader-time"); let shown = 0, goal = 0.02;
const count = () => { shown += (goal - shown) * 0.16; lt.textContent = hhmm(shown * 410); loader.style.setProperty("--k", shown); if (!ready) setTimeout(count, 30); }; count();
async function start() {
  try { const { createWorld } = await import("./world/world.js"); world = await createWorld($("#stage"), { getCopy: () => copy.tablet, reduced, onProgress: (k) => { goal = k; } }); world.resize(); await world.warm(); } catch (e) { console.warn("3D is off:", e); world = null; document.documentElement.classList.add("no-gl"); }
  goal = 1; shown = 1; lt.textContent = "06:50"; ready = true; measure();
  const y = scrollY; if (world && y > VH) world.jump(clamp(y / (M.day.h - VH)) * P_END);
  if (world && !reduced && y < VH) { world.state.dawn = 0; const t0 = performance.now(); const rise = (n) => { const k = clamp((n - t0 - 350) / 2900); world.state.dawn = k * k * (3 - 2 * k); if (k < 1) requestAnimationFrame(rise); }; requestAnimationFrame(rise); }
  loader.classList.add("is-done"); lastT = performance.now(); setTimeout(() => body.classList.remove("is-loading"), reduced ? 0 : 750); window.__ready = true; window.__w = world;
}
requestAnimationFrame(frame); start();
