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

  let ticking = false;
  function onScroll(){
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY || document.documentElement.scrollTop;
      if (header) header.classList.toggle("scrolled", y > 24);

      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + "%";

      let current = "top";
      const anchor = window.innerHeight * 0.42;
      sections.forEach(sec => {
        if (sec.getBoundingClientRect().top <= anchor) current = sec.id;
      });
      railLinks.forEach(link => {
        link.classList.toggle("active", link.dataset.target === current);
      });
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, {passive:true});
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

  /* ---------- prompt regeneration ---------- */
  const prompts = [
    {
      text:"一座漂浮在云海上的图书馆，清晨，薄雾，电影感光线",
      tags:["文生图","扩散模型","电影感"],
      palette:["#d8ff4f","#7ee8ff","#ff7eb6"]
    },
    {
      text:"一只由透明玻璃构成的鲸，穿过深蓝色的城市夜空，体积光",
      tags:["文生图","概念艺术","体积光"],
      palette:["#7ee8ff","#6f8cff","#d8ff4f"]
    },
    {
      text:"未来植物园，巨大的发光叶片，雨后，湿润的金属与苔藓",
      tags:["文生图","生态幻想","微距"],
      palette:["#d8ff4f","#68ffb0","#ffcf6e"]
    },
    {
      text:"一台正在做梦的旧收音机，漂浮的声波，暖色胶片颗粒",
      tags:["文生图","复古未来","胶片"],
      palette:["#ff9e6e","#ff7eb6","#d8ff4f"]
    }
  ];
  let promptIndex = 0;
  const promptText = document.getElementById("prompt-text");
  const promptTags = document.getElementById("prompt-tags");
  const promptStatus = document.getElementById("prompt-status");
  const regenBtn = document.getElementById("regen");
  let isGenerating = false;

  function setPromptContent(item){
    promptText.innerHTML = "";
    const textNode = document.createTextNode(item.text);
    promptText.appendChild(textNode);
    const caret = document.createElement("span");
    caret.className = "caret";
    caret.setAttribute("aria-hidden","true");
    promptText.appendChild(caret);

    promptTags.innerHTML = "";
    item.tags.forEach(tag => {
      const span = document.createElement("span");
      span.textContent = tag;
      promptTags.appendChild(span);
    });
  }

  function typePrompt(text, done){
    if (prefersReduced) {
      promptText.textContent = text;
      const caret = document.createElement("span");
      caret.className = "caret";
      caret.setAttribute("aria-hidden","true");
      promptText.appendChild(caret);
      done();
      return;
    }
    promptText.innerHTML = "";
    const caret = document.createElement("span");
    caret.className = "caret";
    caret.setAttribute("aria-hidden","true");
    promptText.appendChild(caret);
    let i = 0;
    const timer = setInterval(() => {
      if (i >= text.length) {
        clearInterval(timer);
        done();
        return;
      }
      promptText.insertBefore(document.createTextNode(text.charAt(i)), caret);
      i++;
    }, 26);
  }

  regenBtn.addEventListener("click", () => {
    if (isGenerating) return;
    isGenerating = true;
    promptIndex = (promptIndex + 1) % prompts.length;
    const item = prompts[promptIndex];
    regenBtn.disabled = true;
    promptStatus.textContent = "GENERATING...";
    promptStatus.style.color = "var(--cyan)";

    if (window.__genBloom) window.__genBloom.regenerate(item.palette);

    setTimeout(() => {
      typePrompt(item.text, () => {
        promptTags.innerHTML = "";
        item.tags.forEach(tag => {
          const span = document.createElement("span");
          span.textContent = tag;
          promptTags.appendChild(span);
        });
        promptStatus.textContent = "READY";
        promptStatus.style.color = "";
        regenBtn.disabled = false;
        isGenerating = false;
      });
    }, prefersReduced ? 180 : 760);
  });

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
    let currentPalette = prompts[0].palette;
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

    window.__genBloom = {
      regenerate(palette){
        targetPalette = palette.slice(0,3);
        colorMix = 0;
        burst = 1;
        if (prefersReduced) {
          currentPalette = targetPalette.slice();
          colorMix = 1;
          draw(0, true);
        }
      }
    };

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
})();