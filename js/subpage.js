/* 日常办公子页：阅读进度与目录高亮 */
(() => {
  const progress = document.getElementById("scroll-progress");
  const tocBar = document.querySelector(".toc-progress i");
  const links = Array.from(document.querySelectorAll('.toc a[href^="#"]'));
  if (!links.length) return;

  const sections = links
    .map(link => document.getElementById(decodeURIComponent(link.hash.slice(1))))
    .filter(Boolean);

  const setActive = id => {
    links.forEach(link => {
      const active = link.hash === "#" + id;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  };

  let ticking = false;

  const update = () => {
    ticking = false;

    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, window.scrollY / max));
    const percent = (ratio * 100).toFixed(3) + "%";

    if (progress) progress.style.width = percent;
    if (tocBar) tocBar.style.width = percent;

    if (!sections.length) return;

    let current = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= 148) current = section;
    }
    if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) {
      current = sections[sections.length - 1];
    }
    setActive(current.id);
  };

  const requestUpdate = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  };

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", requestUpdate);
  window.addEventListener("hashchange", requestUpdate);
  update();
})();
