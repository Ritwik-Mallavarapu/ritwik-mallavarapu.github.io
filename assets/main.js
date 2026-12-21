/* ============ Ritwik Mallavarapu — shared behaviour ============
   Works with or without GSAP/Lenis (CDN). If they fail to load,
   everything is still visible and readable. */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(hover: none)").matches;
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);
  if (!hasGSAP) document.documentElement.classList.add("no-gsap");
  if (hasGSAP) gsap.registerPlugin(ScrollTrigger);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ss = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis && !reduced && !touch) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    if (hasGSAP) { lenis.on("scroll", ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
    else { const raf = t => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf); }
  }
  function scrollTo(target) { const el = typeof target === "string" ? $(target) : target; if (!el) return; if (lenis) lenis.scrollTo(el, { offset: -20, duration: 1.4 }); else el.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); }
  $$('a[href^="#"]').forEach(a => a.addEventListener("click", e => { const h = a.getAttribute("href"); if (h.length > 1 && $(h)) { e.preventDefault(); closeMenu(); scrollTo(h); } }));

  /* ---------- mobile menu ---------- */
  const mm = $(".mobile-menu"), mb = $(".menu-btn");
  function closeMenu() { if (mm) { mm.classList.remove("open"); if (mb) mb.textContent = "Menu"; } }
  if (mb && mm) mb.addEventListener("click", () => { const o = mm.classList.toggle("open"); mb.textContent = o ? "Close" : "Menu"; });

  /* ---------- cursor ---------- */
  const cur = $(".cursor");
  if (cur && !touch) {
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
    addEventListener("pointermove", e => { x = e.clientX; y = e.clientY; }, { passive: true });
    (function loop() { cx += (x - cx) * 0.22; cy += (y - cy) * 0.22; cur.style.transform = `translate(${cx}px,${cy}px) translate(-50%,-50%)`; requestAnimationFrame(loop); })();
    document.addEventListener("pointerover", e => { const t = e.target.closest("[data-cursor]"); cur.classList.toggle("big", !!t); $("span", cur).textContent = t ? t.dataset.cursor : ""; });
  }

  /* ---------- magnetic ---------- */
  if (!touch && !reduced) $$("[data-magnetic]").forEach(el => {
    el.addEventListener("pointermove", e => { const r = el.getBoundingClientRect(); el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .3}px,${(e.clientY - r.top - r.height / 2) * .4}px)`; });
    el.addEventListener("pointerleave", () => el.style.transform = "");
  });

  /* ---------- split helpers ---------- */
  function splitLines(el) { // each <br>-separated line becomes a mask
    if (el.dataset.done) return; el.dataset.done = 1;
    const parts = el.innerHTML.split(/<br\s*\/?>/i);
    el.innerHTML = parts.map(p => `<span class="ln"><span>${p}</span></span>`).join("");
  }
  function splitWords(el) {
    if (el.dataset.done) return; el.dataset.done = 1;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) { const frag = document.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach(t => { if (!t) return; if (/^\s+$/.test(t)) frag.appendChild(document.createTextNode(t)); else { const s = document.createElement("span"); s.className = "w"; s.textContent = t; frag.appendChild(s); } }); n.replaceWith(frag); }
        else if (n.nodeType === 1) { if (n.matches("b,em,strong,i,.serif,.accent")) { n.classList.add("w"); } else walk(n); }
      });
    };
    walk(el);
  }

  /* ---------- animations ---------- */
  function animateIn(root = document) {
    if (!hasGSAP || reduced) {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .1 });
      $$("[data-reveal]", root).forEach(el => io.observe(el));
      return;
    }
    $$("[data-split]", root).forEach(el => {
      splitLines(el);
      gsap.from($$(".ln > span", el), { yPercent: 110, rotate: 2, duration: 1.1, ease: "expo.out", stagger: .08, scrollTrigger: el.dataset.split === "now" ? null : { trigger: el, start: "top 88%" }, delay: el.dataset.split === "now" ? (+el.dataset.delay || 0) : 0 });
    });
    $$("[data-reveal]", root).forEach(el => { const onScreen = el.getBoundingClientRect().top < innerHeight; gsap.from(el, { y: 60, opacity: 0, duration: 1.1, ease: "expo.out", delay: +(el.dataset.delay || 0), scrollTrigger: onScreen ? null : { trigger: el, start: "top 95%" } }); });
    $$("[data-scrub]", root).forEach(el => {
      splitWords(el);
      gsap.fromTo($$(".w", el), { opacity: .14 }, { opacity: 1, stagger: .1, ease: "none", scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 45%", scrub: true } });
    });
    $$("[data-parallax]", root).forEach(el => gsap.to(el, { yPercent: +el.dataset.parallax, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } }));
  }

  /* ---------- counters ---------- */
  function countUp(el) {
    const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), suf = el.dataset.suffix || "", pre = el.dataset.prefix || "";
    if (reduced) { el.textContent = pre + to.toFixed(dec) + suf; return; }
    const t0 = performance.now(), dur = 1600;
    (function f(t) { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4); el.textContent = pre + (to * e).toFixed(dec) + suf; if (p < 1) requestAnimationFrame(f); })(t0);
  }
  const cio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { countUp(e.target); cio.unobserve(e.target); } }), { threshold: .6 });
  function watchCounters(root = document) { $$("[data-count]", root).forEach(el => cio.observe(el)); }

  /* ---------- lightbox ---------- */
  const lb = $(".lightbox");
  function openLightbox({ src, title, sub, verify }) {
    if (!lb) return;
    $("img", lb).src = src; $("img", lb).alt = title;
    $("figcaption", lb).innerHTML = `<div><div class="h-m" style="font-size:22px">${esc(title)}</div><div style="color:var(--nmuted);font-size:14px">${esc(sub || "")}</div></div><div style="display:flex;gap:10px">${verify ? `<a class="btn line" href="${esc(verify)}" target="_blank" rel="noopener">Verify online <span class="arr">→</span></a>` : ""}<a class="btn solid" href="${esc(src)}" target="_blank" rel="noopener">Full size</a></div>`;
    lb.classList.add("open"); if (lenis) lenis.stop(); document.body.style.overflow = "hidden";
  }
  function closeLightbox() { if (!lb) return; lb.classList.remove("open"); if (lenis) lenis.start(); document.body.style.overflow = ""; }
  if (lb) { lb.addEventListener("click", e => { if (e.target === lb || e.target.closest(".x")) closeLightbox(); }); addEventListener("keydown", e => { if (e.key === "Escape") closeLightbox(); }); }

  /* ---------- preloader ---------- */
  function preloader(done) {
    const pl = $(".preloader");
    if (!pl || reduced || ss.get("rm_seen")) { if (pl) pl.classList.add("gone"); done(); return; }
    ss.set("rm_seen", "1");
    const c = $(".pl-count", pl), bar = $(".pl-bar", pl); const t0 = performance.now(), dur = 1500;
    (function f(t) {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      c.textContent = String(Math.round(e * 100)).padStart(3, "0"); bar.style.width = e * 100 + "%";
      if (p < 1) return requestAnimationFrame(f);
      if (hasGSAP) gsap.to(pl, { yPercent: -100, duration: 1, ease: "expo.inOut", onComplete: () => pl.classList.add("gone") }), setTimeout(done, 350);
      else { pl.classList.add("gone"); done(); }
    })(t0);
  }

  /* ---------- generative visuals (canvas) ---------- */
  const C = { o: "#FF2B2B", b: "#1D4BFF", l: "#FF2B2B", p: "#F3F2EE", g: "#ffffff22" };
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function seeded(n) { let s = n * 9301 + 49297; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
  const VIS = {
    ook(c, w, h, t) {
      c.clearRect(0, 0, w, h);
      const bits = "1011001110001011010011101100101101", bw = Math.max(18, w / 16), off = (t * 0.8) % (bits.length * bw);
      [[.35, C.o], [.55, C.p], [.75, C.b]].forEach(([fy, col], row) => {
        const y0 = h * fy, amp = Math.min(40, h * .08);
        c.beginPath(); c.lineWidth = 2; c.strokeStyle = col;
        for (let x = 0; x <= w; x += 2) { const i = Math.floor((x + off + row * 41) / bw) % bits.length; const on = bits[i] === "1"; const y = on ? y0 - amp + Math.sin(x * 1.4 + t * .5) * amp * .18 : y0; x ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.stroke();
      });
    },
    fpga(c, w, h, t) {
      c.clearRect(0, 0, w, h);
      const n = Math.max(8, Math.round(w / 46)), cs = w / n, rows = Math.floor(h / cs), r = seeded(3);
      for (let y = 0; y < rows; y++) for (let x = 0; x < n; x++) {
        const ph = Math.sin((x + y) * .6 - t * .05) * .5 + .5, k = r(); const on = ph > .74 || (k > .92 && Math.sin(t * .08 + k * 40) > .2);
        c.fillStyle = on ? (k > .5 ? C.o : C.p) : "#ffffff0d"; c.globalAlpha = on ? .3 + ph * .7 : 1;
        rr(c, x * cs + 3, y * cs + 3, cs - 6, cs - 6, 5); c.fill();
      }
      c.globalAlpha = 1; const cx = w / 2, cy = rows * cs / 2;
      c.fillStyle = "#0A0A0B"; c.strokeStyle = C.o; c.lineWidth = 1.5; rr(c, cx - cs * 1.6, cy - cs * 1.1, cs * 3.2, cs * 2.2, 10); c.fill(); c.stroke();
      c.fillStyle = C.p; c.font = `600 ${Math.max(12, cs * .36)}px JetBrains Mono`; c.textAlign = "center"; c.fillText("RISC-V", cx, cy + cs * .12); c.textAlign = "left";
    },
    tyre(c, w, h, t) {
      c.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * .32;
      c.save(); c.translate(cx, cy); c.rotate(t * .025);
      c.fillStyle = "#1e1e1e"; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
      for (let i = 0; i < 30; i++) { c.rotate(Math.PI * 2 / 30); c.fillStyle = "#2e2e2e"; c.fillRect(R * .86, -R * .045, R * .14, R * .09); }
      c.fillStyle = "#0d0d0d"; c.beginPath(); c.arc(0, 0, R * .6, 0, 7); c.fill();
      for (let i = 0; i < 5; i++) { c.rotate(Math.PI * 2 / 5); c.fillStyle = "#3a3a3a"; rr(c, R * .12, -R * .05, R * .42, R * .1, 4); c.fill(); }
      c.fillStyle = C.o; c.beginPath(); c.arc(R * .53, 0, R * .055, 0, 7); c.fill(); c.restore();
      const p = .55 + Math.sin(t * .02) * .25;
      c.lineWidth = 6; c.lineCap = "round"; c.strokeStyle = "#ffffff18"; c.beginPath(); c.arc(cx, cy, R * 1.2, Math.PI * .75, Math.PI * 2.25); c.stroke();
      c.strokeStyle = C.o; c.beginPath(); c.arc(cx, cy, R * 1.2, Math.PI * .75, Math.PI * (.75 + 1.5 * p)); c.stroke();
      c.fillStyle = C.p; c.font = `600 ${Math.max(13, R * .2)}px JetBrains Mono`; c.textAlign = "center"; c.fillText((24 + p * 12).toFixed(1) + " psi", cx, cy + R * 1.5); c.textAlign = "left";
    },
    piezo(c, w, h, t) {
      c.clearRect(0, 0, w, h);
      const y0 = h * .4, period = w * .5; c.lineWidth = 2; c.strokeStyle = C.l; c.beginPath();
      for (let x = 0; x <= w; x += 2) { const ph = ((x + t * 2) % period) / period; const v = Math.exp(-ph * 9) * Math.sin(ph * 70) * h * .22; x ? c.lineTo(x, y0 - v) : c.moveTo(x, y0 - v); }
      c.stroke();
      const fill = (t * .004) % 1, bx = w * .3, by = h * .72, bw = w * .4, bh = Math.min(44, h * .12);
      c.strokeStyle = "#ffffff66"; c.lineWidth = 2; rr(c, bx, by, bw, bh, 8); c.stroke(); c.fillStyle = "#ffffff66"; c.fillRect(bx + bw, by + bh * .3, 6, bh * .4);
      c.fillStyle = C.l; rr(c, bx + 5, by + 5, (bw - 10) * fill, bh - 10, 5); c.fill();
    },
    rssi(c, w, h, t) {
      c.clearRect(0, 0, w, h);
      const n = 26, bw = w / n, base = h * .85;
      for (let i = 0; i < n; i++) { const peak = Math.exp(-Math.pow((i - n / 2 - Math.sin(t * .015) * 5) / 2.4, 2)); const v = (.08 + peak * .8 + Math.abs(Math.sin(i * 3.1 + t * .12)) * .1) * h * .7; c.fillStyle = peak > .5 ? C.o : C.b; rr(c, i * bw + 2, base - v, bw - 4, v, 3); c.fill(); }
      c.fillStyle = C.p; c.font = `600 ${Math.max(13, w * .04)}px JetBrains Mono`; c.fillText(`${(-30 - Math.abs(Math.sin(t * .02)) * 60).toFixed(1)} dBm`, 14, 28);
    },
    bifurcation(c, w, h, t) {
      if (!VIS._b) { const pts = []; for (let i = 0; i < 700; i++) { const r = 2.8 + 1.2 * i / 700; let x = .5; for (let k = 0; k < 180; k++) x = r * x * (1 - x); for (let k = 0; k < 50; k++) { x = r * x * (1 - x); pts.push([i / 700, x]); } } VIS._b = pts; }
      c.clearRect(0, 0, w, h); const scan = (t * .003) % 1.15;
      for (const [u, x] of VIS._b) { if (u > scan) continue; c.fillStyle = u > scan - .04 ? C.o : (u < .5 ? "#6E8BFF" : "#F3F2EE99"); c.fillRect(u * w, h * .08 + (1 - x) * h * .84, 1.3, 1.3); }
      c.strokeStyle = C.o; c.lineWidth = 1.5; c.beginPath(); c.moveTo(Math.min(scan, 1) * w, 0); c.lineTo(Math.min(scan, 1) * w, h); c.stroke();
    },
    network(c, w, h, t) {
      c.clearRect(0, 0, w, h); const r = seeded(7), N = 28, P = [];
      for (let i = 0; i < N; i++) { const a = r() * 6.28, s = .3 + r(); P.push([w * (.08 + r() * .84) + Math.cos(t * .01 * s + a) * w * .05, h * (.1 + r() * .8) + Math.sin(t * .012 * s + a) * h * .05, r()]); }
      const L = Math.min(w, h) * .4;
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d < L) { c.strokeStyle = `rgba(243,242,238,${.3 * (1 - d / L)})`; c.lineWidth = 1; c.beginPath(); c.moveTo(P[i][0], P[i][1]); c.lineTo(P[j][0], P[j][1]); c.stroke(); } }
      P.forEach(([x, y, k]) => { c.fillStyle = k > .75 ? C.o : C.p; c.beginPath(); c.arc(x, y, 2 + k * 4, 0, 7); c.fill(); });
    },
    samara(c, w, h, t) {
      c.clearRect(0, 0, w, h); const cx = w / 2, H = h * .9;
      for (let k = 0; k < 40; k++) { const tt = t - k * 2, y = (tt * .9) % H, a = tt * .12, x = cx + Math.cos(a) * w * .18; c.fillStyle = `rgba(255,77,26,${.5 - k * .012})`; c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); }
      const y = (t * .9) % H, a = t * .12, x = cx + Math.cos(a) * w * .18, s = Math.min(w, h) * .25;
      c.save(); c.translate(x, y); c.rotate(a * 3); c.fillStyle = "#F3F2EEcc"; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * .2, -s * .3, s * .8, -s * .25, s, 0); c.bezierCurveTo(s * .8, s * .12, s * .25, s * .12, 0, 0); c.fill(); c.fillStyle = C.o; c.beginPath(); c.ellipse(0, 0, s * .12, s * .08, 0, 0, 7); c.fill(); c.restore();
    },
    hero(c, w, h, t) { // slow carrier + OOK burst line for the hero
      c.clearRect(0, 0, w, h);
      const bits = "0101001001001001010101000101011101001001010010110100110101000001";
      const bw = 14, off = (t * 1.2) % (bits.length * bw), y0 = h * .5, amp = h * .32;
      c.beginPath(); c.lineWidth = 1.6; c.strokeStyle = "#FF2B2B";
      for (let x = 0; x <= w; x += 1) { const i = Math.floor((x + off) / bw) % bits.length; const on = bits[i] === "1"; const y = on ? y0 - amp * Math.sin((x + t * 4) * .7) : y0; x ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
    }
  };
  const anims = [];
  function visual(canvas, kind) {
    const ctx = canvas.getContext("2d"), a = { canvas, ctx, kind, t: Math.random() * 400, on: false, speed: 1 };
    a.size = () => { const d = Math.min(2, devicePixelRatio || 1); a.w = canvas.clientWidth; a.h = canvas.clientHeight; canvas.width = a.w * d; canvas.height = a.h * d; ctx.setTransform(d, 0, 0, d, 0, 0); if (reduced) VIS[kind](ctx, a.w, a.h, 200); };
    a.size(); new IntersectionObserver(([e]) => a.on = e.isIntersecting).observe(canvas); anims.push(a); return a;
  }
  addEventListener("resize", () => anims.forEach(a => a.size()));
  if (!reduced) (function loop() { anims.forEach(a => { if (a.on && a.w) { a.t += a.speed; VIS[a.kind](a.ctx, a.w, a.h, a.t); } }); requestAnimationFrame(loop); })();
  function autoVisuals(root = document) { $$("canvas[data-vis]", root).forEach(cv => { const a = visual(cv, cv.dataset.vis); const host = cv.closest("[data-vis-host]"); if (host) { host.addEventListener("pointerenter", () => a.speed = 2.4); host.addEventListener("pointerleave", () => a.speed = 1); } }); }


  /* ---------- contact & profile links (edit here, shows everywhere) ---------- */
  const LINKS = {
    email: "ritwik.mallavarapu@gmail.com",
    phone: "+91 91484 25123",
    phoneRaw: "+919148425123",
    linkedin: "",                                   // paste your LinkedIn profile URL here
    orcid: "0009-0009-5477-0688",
    github: "Ritwik-Mallavarapu"
  };
  function linkList() {
    const L = [
      { k: "email", ic: "@", label: "Email", val: LINKS.email, href: "mailto:" + LINKS.email },
      { k: "whatsapp", ic: "wa", label: "WhatsApp", val: LINKS.phone, href: "https://wa.me/" + LINKS.phoneRaw.replace(/\D/g, ""), ext: true },
      { k: "phone", ic: "☏", label: "Phone", val: LINKS.phone, href: "tel:" + LINKS.phoneRaw },
      { k: "linkedin", ic: "in", label: "LinkedIn", val: LINKS.linkedin.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), href: LINKS.linkedin, ext: true },
      { k: "orcid", ic: "iD", label: "ORCID", val: LINKS.orcid, href: "https://orcid.org/" + LINKS.orcid, ext: true },
      { k: "github", ic: "gh", label: "GitHub", val: "@" + LINKS.github, href: "https://github.com/" + LINKS.github, ext: true }
    ];
    return L.filter(l => l.href && l.val);
  }
  function renderLinks() {
    const t = l => l.ext ? ' target="_blank" rel="noopener"' : "";
    $$("[data-links]").forEach(el => {
      const mode = el.dataset.links, L = linkList().filter(l => !(el.dataset.only || "").length || el.dataset.only.split(",").includes(l.k));
      if (mode === "chips") el.innerHTML = L.filter(l => l.k !== "phone").map(l => `<a class="lchip" href="${esc(l.href)}"${t(l)} data-cursor="${esc(l.label.toLowerCase())}"><i>${esc(l.ic)}</i>${esc(l.label)}</a>`).join("");
      else if (mode === "cards") el.innerHTML = L.map(l => `<a class="lcard" href="${esc(l.href)}"${t(l)} data-cursor="open"><span class="lic">${esc(l.ic)}</span><span class="ltx"><small>${esc(l.label)}</small><b>${esc(l.val)}</b></span><span class="arr">↗</span></a>`).join("");
      else el.innerHTML = L.map(l => `<a href="${esc(l.href)}"${t(l)}>${esc(l.label)}</a>`).join("<span>·</span>");
    });
  }

  /* ---------- nav highlight ---------- */
  function navSpy() {
    const links = $$('.header nav a[href^="#"]'); if (!links.length) return;
    const secs = links.map(a => $(a.getAttribute("href"))).filter(Boolean);
    addEventListener("scroll", () => { let cur = null; secs.forEach(s => { if (s.getBoundingClientRect().top < innerHeight * .45) cur = s; }); links.forEach(a => a.classList.toggle("on", cur && a.getAttribute("href") === "#" + cur.id)); }, { passive: true });
  }

  window.Site = { LINKS, renderLinks, $, $$, esc, hasGSAP, reduced, touch, lenis: () => lenis, scrollTo, animateIn, watchCounters, openLightbox, preloader, visual, autoVisuals, navSpy, splitLines };

  document.addEventListener("DOMContentLoaded", () => {
    renderLinks(); autoVisuals(); navSpy();
    const y = $$("[data-year]"); y.forEach(e => e.textContent = new Date().getFullYear());
    preloader(() => { animateIn(); watchCounters(); if (window.onSiteReady) window.onSiteReady(); if (hasGSAP) ScrollTrigger.refresh(); });
  });
})();
