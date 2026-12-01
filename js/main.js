(function(){
  "use strict";

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- header / progress ---------- */
  const header = document.getElementById("site-header");
  const progress = document.getElementById("scroll-progress");
  const railLinks = Array.from(document.querySelectorAll(".rail-link"));
  const sections = ["top","calibrate","route","history","manifesto"]
    .map(id => document.getElementById(id))
    .filter(Boolean);

  /* 文档高度与区块偏移只在加载 / 尺寸变化时量一次，滚动中不再读布局 */
  let docMax = 0;
  let sectionOffsets = [];

  function measureStatic(){
    docMax = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    sectionOffsets = sections.map(sec => sec.getBoundingClientRect().top + y);
  }

  let ticking = false;
  function onScroll(){
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY || document.documentElement.scrollTop;
      if (header) header.classList.toggle("scrolled", y > 24);

      if (progress && docMax > 0) {
        progress.style.width = Math.min(100, (y / docMax) * 100) + "%";
      }

      let current = "top";
      const anchor = y + window.innerHeight * 0.42;
      for (let i = 0; i < sections.length; i++) {
        if (sectionOffsets[i] <= anchor) current = sections[i].id;
      }
      railLinks.forEach(link => {
        link.classList.toggle("active", link.dataset.target === current);
      });
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, {passive:true});

  measureStatic();
  window.addEventListener("load", measureStatic);
  window.addEventListener("resize", () => {
    clearTimeout(measureStatic._t);
    measureStatic._t = setTimeout(measureStatic, 150);
  });
  onScroll();

  /* ---------- mobile menu ---------- */
  const menuToggle = document.getElementById("menu-toggle");
  const navPanel = document.getElementById("nav-panel");
  if (menuToggle && navPanel) {
    const closeMenu = () => {
      document.body.classList.remove("menu-open");
      menuToggle.setAttribute("aria-expanded","false");
      menuToggle.setAttribute("aria-label","打开菜单");
    };
    menuToggle.addEventListener("click", () => {
      const open = !document.body.classList.contains("menu-open");
      document.body.classList.toggle("menu-open", open);
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "关闭菜单" : "打开菜单");
    });
    navPanel.querySelectorAll("a").forEach(a => a.addEventListener("click", closeMenu));
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") closeMenu();
    });
  }

  /* ---------- reveal on scroll ---------- */
  const revealEls = Array.from(document.querySelectorAll(".reveal"));
  if (prefersReduced || !("IntersectionObserver" in window)) {
    revealEls.forEach(el => el.classList.add("in"));
  } else {
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          revealObserver.unobserve(entry.target);
        }
      });
    }, {threshold:.12, rootMargin:"0px 0px -8% 0px"});
    revealEls.forEach(el => revealObserver.observe(el));
  }

  /* ---------- myth cards ---------- */
  document.querySelectorAll(".myth-toggle").forEach(btn => {
    btn.addEventListener("click", () => {
      const card = btn.closest(".myth-card");
      const open = !card.classList.contains("open");
      card.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", String(open));
    });
  });

  /* ---------- route accordion ---------- */
  const routeRows = Array.from(document.querySelectorAll(".route-row"));
  routeRows.forEach(row => {
    const btn = row.querySelector(".route-head");
    btn.addEventListener("click", () => {
      const willOpen = !row.classList.contains("open");
      routeRows.forEach(other => {
        other.classList.remove("open");
        other.querySelector(".route-head").setAttribute("aria-expanded","false");
      });
      if (willOpen) {
        row.classList.add("open");
        btn.setAttribute("aria-expanded","true");
      }
    });
  });

  /* ---------- palette ---------- */
  const PALETTE = ["#d8ff4f","#7ee8ff","#ff7eb6"];

  /* ---------- generative canvas ---------- */
  const canvas = document.getElementById("gen-canvas");
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, DPR = 1;
    let particles = [];
    let rings = [];
    let mouse = {x:0, y:0, tx:0, ty:0};
    let rafId = null;
    let running = true;
    let currentPalette = PALETTE.slice();
    let targetPalette = currentPalette.slice();
    let colorMix = 0;
    let burst = 0;

    function hexToRgb(hex){
      const h = hex.replace("#","");
      return {
        r: parseInt(h.slice(0,2),16),
        g: parseInt(h.slice(2,4),16),
        b: parseInt(h.slice(4,6),16)
      };
    }
    function mixColor(a, b, t){
      const ca = hexToRgb(a), cb = hexToRgb(b);
      const r = Math.round(ca.r + (cb.r - ca.r) * t);
      const g = Math.round(ca.g + (cb.g - ca.g) * t);
      const bl = Math.round(ca.b + (cb.b - ca.b) * t);
      return "rgb(" + r + "," + g + "," + bl + ")";
    }

    function buildParticles(){
      particles = [];
      rings = [];
      const count = W < 420 ? 190 : 260;
      const maxR = Math.min(W, H) * 0.39;

      for (let r = 0; r < 5; r++) {
        const ringCount = Math.floor(count / 5) + (r % 2 === 0 ? 4 : 0);
        const baseRadius = maxR * (0.34 + r * 0.16);
        const ringParticles = [];
        for (let i = 0; i < ringCount; i++) {
          const angle = (i / ringCount) * Math.PI * 2 + r * 0.42;
          const radiusJitter = (Math.random() - 0.5) * maxR * 0.075;
          const p = {
            angle: angle,
            radius: baseRadius + radiusJitter,
            speed: (0.00013 + Math.random() * 0.00022) * (r % 2 === 0 ? 1 : -1),
            size: 0.6 + Math.random() * 1.7,
            phase: Math.random() * Math.PI * 2,
            ring: r,
            alpha: 0.24 + Math.random() * 0.58
          };
          particles.push(p);
          ringParticles.push(p);
        }
        rings.push(ringParticles);
      }

      for (let r = 0; r < 4; r++) {
        const a = rings[r], b = rings[r + 1];
        for (let i = 0; i < a.length; i += 5) {
          const j = Math.floor(i / a.length * b.length);
          const p = a[i], q = b[j];
          p.nextRing = q;
        }
      }
    }

    function resize(){
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      buildParticles();
      if (prefersReduced) draw(0, true);
    }

    function draw(time, staticFrame){
      if (!W || !H) return;
      ctx.clearRect(0, 0, W, H);

      const cx = W * 0.5 + mouse.x;
      const cy = H * 0.455 + mouse.y;
      const maxR = Math.min(W, H) * 0.39;

      // central glow
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 1.3);
      glow.addColorStop(0, "rgba(216,255,79,0.10)");
      glow.addColorStop(0.28, "rgba(126,232,255,0.07)");
      glow.addColorStop(0.62, "rgba(255,126,182,0.035)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // orbit rings
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 0.000035);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        const rr = maxR * (0.27 + i * 0.21);
        ctx.ellipse(0, 0, rr, rr * 0.63, i * 0.22, 0, Math.PI * 2);
        ctx.strokeStyle = i === 1 ? "rgba(216,255,79,0.16)" : "rgba(242,240,231,0.075)";
        ctx.lineWidth = 0.7;
        ctx.setLineDash(i === 2 ? [2, 7] : i === 3 ? [1, 10] : []);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();

      // particle web
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      particles.forEach((p, idx) => {
        p.angle += staticFrame ? 0 : p.speed * 16;
        const wobble = Math.sin(time * 0.0007 + p.phase) * (0.012 + p.ring * 0.002);
        const radius = p.radius * (1 + wobble) * (1 + burst * 0.035);
        const a = p.angle;
        const x = cx + Math.cos(a) * radius;
        const y = cy + Math.sin(a) * radius * 0.64 + Math.sin(a * 2 + p.phase) * 2.2;
        p.x = x; p.y = y;

        const color = mixColor(currentPalette[p.ring % 3], targetPalette[p.ring % 3], colorMix);
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.globalAlpha = p.alpha * (0.78 + 0.22 * Math.sin(time * 0.001 + p.phase));
        ctx.fill();

        // connect to next in ring
        const ring = rings[p.ring];
        const next = ring[(ring.indexOf(p) + 1) % ring.length];
        if (next && next.x !== undefined) {
          const dx = x - next.x, dy = y - next.y;
          const dist = Math.sqrt(dx*dx + dy*dy);
          if (dist < maxR * 0.19) {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(next.x, next.y);
            ctx.strokeStyle = color;
            ctx.globalAlpha = 0.1;
            ctx.lineWidth = 0.55;
            ctx.stroke();
          }
        }

        // radial connectors
        if (p.nextRing && p.nextRing.x !== undefined) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(p.nextRing.x, p.nextRing.y);
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.045;
          ctx.lineWidth = 0.45;
          ctx.stroke();
        }
      });
      ctx.restore();

      // central aperture
      ctx.save();
      ctx.translate(cx, cy);
      const pulse = 1 + Math.sin(time * 0.0012) * 0.025;
      const coreR = Math.min(W, H) * 0.075 * pulse;
      const core = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR * 2.6);
      core.addColorStop(0, "rgba(216,255,79,0.95)");
      core.addColorStop(0.18, "rgba(216,255,79,0.55)");
      core.addColorStop(0.55, "rgba(126,232,255,0.09)");
      core.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 2.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, coreR * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(8,10,12,0.9)";
      ctx.fill();
      ctx.strokeStyle = "rgba(242,240,231,0.55)";
      ctx.lineWidth = 0.7;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, coreR * 1.3, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(216,255,79,0.22)";
      ctx.lineWidth = 0.7;
      ctx.setLineDash([3, 9]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // crosshair ticks
      ctx.save();
      ctx.strokeStyle = "rgba(242,240,231,0.16)";
      ctx.lineWidth = 0.6;
      const tickR = maxR * 1.12;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + 0.2;
        const x1 = cx + Math.cos(a) * tickR;
        const y1 = cy + Math.sin(a) * tickR;
        const x2 = cx + Math.cos(a) * (tickR + 8);
        const y2 = cy + Math.sin(a) * (tickR + 8);
        ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
      }
      ctx.restore();

      if (colorMix < 1) colorMix = Math.min(1, colorMix + 0.03);
      if (colorMix >= 1) currentPalette = targetPalette.slice();
      if (burst > 0) burst = Math.max(0, burst - 0.02);
    }

    function loop(time){
      if (!running) return;
      draw(time, false);
      rafId = requestAnimationFrame(loop);
    }

    canvas.addEventListener("pointermove", e => {
      const r = canvas.getBoundingClientRect();
      mouse.tx = ((e.clientX - r.left) / r.width - 0.5) * 24;
      mouse.ty = ((e.clientY - r.top) / r.height - 0.5) * 18;
    });
    canvas.addEventListener("pointerleave", () => {
      mouse.tx = 0; mouse.ty = 0;
    });

    // smooth pointer movement
    if (!prefersReduced) {
      (function follow(){
        mouse.x += (mouse.tx - mouse.x) * 0.06;
        mouse.y += (mouse.ty - mouse.y) * 0.06;
        requestAnimationFrame(follow);
      })();
    }

    const stage = canvas.closest(".stage-frame");
    if ("IntersectionObserver" in window) {
      const stageObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            running = true;
            if (!rafId) rafId = requestAnimationFrame(loop);
          } else {
            running = false;
            if (rafId) cancelAnimationFrame(rafId);
            rafId = null;
          }
        });
      }, {threshold: 0.05});
      stageObserver.observe(stage);
    } else {
      rafId = requestAnimationFrame(loop);
    }

    resize();
    window.addEventListener("resize", () => {
      clearTimeout(resize._t);
      resize._t = setTimeout(resize, 150);
    });

    if (prefersReduced) {
      draw(0, true);
    } else {
      rafId = requestAnimationFrame(loop);
    }
  }



/* ---------- page turning ---------- */
  const pageEls = Array.from(document.querySelectorAll("[data-page]"));
  const pageNavItems = Array.from(document.querySelectorAll(".page-nav-item"));
  const scroller = document.scrollingElement || document.documentElement;

  /* 停靠点 = 每一屏的页顶 + 文档最底部（marquee / 页脚作为最后一屏）
     滚轮只在停靠点之间整屏移动，任何时候都不交给原生滚动，避免“动画被吞” */
  let stops = [];
  let activeNav = -1;

  const currentY = () => scroller.scrollTop;

  const measurePages = () => {
    const y = currentY();
    const tops = pageEls.map(el => el.getBoundingClientRect().top + y);
    const bottom = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (tops.length && bottom > tops[tops.length - 1] + 8) tops.push(bottom);
    stops = tops;
  };

  const nearestStop = () => {
    const y = currentY();
    let best = 0, bestD = Infinity;
    for (let i = 0; i < stops.length; i++) {
      const d = Math.abs(stops[i] - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  };

  /* 正好停在某个停靠点时返回它的序号，否则 -1 */
  const alignedStop = () => {
    const y = currentY();
    for (let i = 0; i < stops.length; i++) {
      if (Math.abs(stops[i] - y) < 2) return i;
    }
    return -1;
  };

  function syncPageNav(){
    if (!stops.length) return;
    const idx = Math.min(nearestStop(), pageEls.length - 1);
    if (idx === activeNav) return;
    activeNav = idx;
    pageNavItems.forEach((item, i) => {
      const on = i === idx;
      item.classList.toggle("is-active", on);
      if (on) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
  }

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      measurePages();
      syncPageNav();
    }, 120);
  });

  window.addEventListener("load", () => {
    measurePages();
    syncPageNav();
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      measurePages();
      syncPageNav();
    });
  }

  if (pageEls.length > 1) {
    let turning = false;
    let turnRaf = 0;
    let turnId = 0;
    /* 上一次翻页结束的时刻：只用来判断“是不是同一个手势的余量” */
    let lastTurnEnd = 0;
    let acc = 0, accDir = 0, accTime = 0;

    const rootStyle = document.documentElement.style;

    /* fullPage 式缓动：慢起、快走、慢收，整屏一次滑到位 */
    const easeInOutQuart = t =>
      t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;

    const finishTurn = () => {
      cancelAnimationFrame(turnRaf);
      turning = false;
      lastTurnEnd = performance.now();
      rootStyle.scrollBehavior = "";
      acc = 0;
      syncPageNav();
    };

    const turnTo = i => {
      if (!stops.length) return;

      const my = ++turnId;
      /* 每次翻页前重测一次（单次布局读取，不在动画帧里），抵消字体/回流偏移 */
      measurePages();
      i = Math.max(0, Math.min(stops.length - 1, i));

      const target = stops[i];
      const startY = currentY();
      const dist = target - startY;

      turning = true;
      cancelAnimationFrame(turnRaf);

      if (i < pageEls.length && history.replaceState) {
        history.replaceState(null, "", "#" + pageEls[i].id);
      }

      /* 逐帧写 scrollTop，必须关掉 CSS 的平滑滚动，否则每帧都会重新起滑 */
      rootStyle.scrollBehavior = "auto";

      if (prefersReduced || Math.abs(dist) < 0.5) {
        scroller.scrollTop = target;
        finishTurn();
        return;
      }

      /* 距离越短动画越短：整屏 720ms，小吸附不至于拖满 */
      const dur = Math.round(Math.min(720, Math.max(280, Math.abs(dist) * 1.6)));
      const t0 = performance.now();
      const step = now => {
        if (my !== turnId) return;
        const p = Math.min(1, (now - t0) / dur);
        scroller.scrollTop = startY + dist * easeInOutQuart(p);
        if (p < 1) {
          turnRaf = requestAnimationFrame(step);
        } else {
          scroller.scrollTop = target;
          finishTurn();
        }
      };
      turnRaf = requestAnimationFrame(step);

      /* 兜底：标签页被挂起等情况，避免一直锁死 */
      setTimeout(() => {
        if (my === turnId && turning) {
          scroller.scrollTop = target;
          finishTurn();
        }
      }, dur + 900);
    };

    window.addEventListener("wheel", e => {
      if (e.ctrlKey || e.metaKey) return;

      const delta = e.deltaMode === 1 ? e.deltaY * 16
        : e.deltaMode === 2 ? e.deltaY * window.innerHeight
        : e.deltaY;
      if (!delta) return;
      if (Math.abs(e.deltaX) > Math.abs(delta)) return;

      const now = performance.now();

      /* 动画进行中：只吞事件，不交还原生滚动，否则动画会被抢走 */
      if (turning) {
        e.preventDefault();
        return;
      }

      const dir = delta > 0 ? 1 : -1;
      const at = alignedStop();

      /* 停在两屏之间（拖过滚动条）：吸附到最近一屏，一定带动画 */
      if (at < 0) {
        e.preventDefault();
        turnTo(nearestStop());
        return;
      }

      const target = at + dir;

      /* 到头了：锁住，不滑出页脚 */
      if (target < 0 || target >= stops.length) {
        e.preventDefault();
        return;
      }

      e.preventDefault();

      /* 同方向手势内累计，避免 1px 抖动就翻页；
         刚翻完 300ms 内的余量要一次实打实的滚动才继续翻，免得惯性连跳 */
      if (now - accTime > 320 || dir !== accDir) {
        acc = 0;
        accDir = dir;
      }
      accTime = now;
      acc += delta;

      const need = now - lastTurnEnd < 300 ? 60 : 8;
      if (Math.abs(acc) < need) return;

      acc = 0;
      turnTo(target);
    }, {passive: false});

    /* 键盘：方向键 / 翻页键 / 空格 整屏翻 */
    window.addEventListener("keydown", e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;

      let dir = 0;
      if (e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)) dir = 1;
      else if (e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey)) dir = -1;
      if (!dir) return;

      if (turning) { e.preventDefault(); return; }

      const at = alignedStop();
      if (at < 0) {
        e.preventDefault();
        turnTo(nearestStop());
        return;
      }

      const target = at + dir;
      if (target < 0 || target >= stops.length) { e.preventDefault(); return; }

      e.preventDefault();
      turnTo(target);
    });

    /* 右侧页码直接跳转，同样走缓动 */
    pageNavItems.forEach(item => {
      item.addEventListener("click", e => {
        const href = item.getAttribute("href") || "";
        const idx = pageEls.findIndex(el => href === "#" + el.id);
        if (idx < 0) return;
        e.preventDefault();
        if (turning) return;
        turnTo(idx);
      });
    });

    /* 滚动事件只做一次 rAF 节流的状态同步，不读布局 */
    let navTick = false;
    window.addEventListener("scroll", () => {
      if (navTick) return;
      navTick = true;
      requestAnimationFrame(() => {
        navTick = false;
        syncPageNav();
      });
    }, {passive: true});

    measurePages();
    syncPageNav();
  } else {
    measurePages();
    syncPageNav();
  }

  /* ---------- page 04 · pick a tool ---------- */
  const picker = document.querySelector(".picker");
  if (picker) {
    const pickCards = Array.from(picker.querySelectorAll(".picker-card"));
    const pickTabs = Array.from(picker.querySelectorAll(".pick-tab"));
    const pickPanels = Array.from(picker.querySelectorAll(".pick-panel"));
    const pickBack = picker.querySelector(".pick-back");
    let pickId = "pick-office";

    function syncPick(){
      pickPanels.forEach(p => {
        const on = p.id === pickId;
        p.classList.toggle("is-active", on);
        p.setAttribute("aria-hidden", on ? "false" : "true");
      });
      pickTabs.forEach(t => {
        t.setAttribute("aria-pressed", t.dataset.pick === pickId ? "true" : "false");
      });
    }

    function openPick(id, focus){
      if (!pickPanels.some(p => p.id === id)) return;
      pickId = id;
      picker.classList.add("is-open");
      syncPick();
      if (focus) {
        const heading = picker.querySelector("#" + id + " h3");
        if (heading) {
          heading.setAttribute("tabindex", "-1");
          heading.focus({ preventScroll: true });
        }
      }
    }

    function closePick(){
      picker.classList.remove("is-open");
      const card = pickCards.find(c => (c.getAttribute("href") || "") === "#" + pickId);
      if (card) card.focus({ preventScroll: true });
    }

    pickCards.forEach(card => {
      card.addEventListener("click", e => {
        e.preventDefault();
        openPick((card.getAttribute("href") || "").replace("#", ""), true);
      });
    });

    pickTabs.forEach(tab => {
      tab.addEventListener("click", () => openPick(tab.dataset.pick, true));
    });

    if (pickBack) pickBack.addEventListener("click", closePick);

    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && picker.classList.contains("is-open")) {
        e.preventDefault();
        closePick();
      }
    });

    syncPick();
  }
})();
