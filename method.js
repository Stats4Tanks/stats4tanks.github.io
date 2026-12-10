/* TierStats Method page motion. Scoped to #page-method. */
(() => {
  const page = document.getElementById('page-method');
  if (!page) return;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) return;

  page.classList.add('mr-motion');

  const counters = [...page.querySelectorAll('[data-mr-count]')];
  const bars = [...page.querySelectorAll('.mr-weight-track i')];

  counters.forEach((el) => {
    const to = parseFloat(el.dataset.mrCount);
    if (!Number.isFinite(to)) return;
    const from = parseFloat(el.dataset.mrFrom) || 0;
    const prefix = el.dataset.mrPrefix || '';
    const suffix = el.dataset.mrSuffix || '';
    el.dataset.mrFinal = prefix + Math.round(to) + suffix;
    el.textContent = prefix + Math.round(from) + suffix;
  });

  bars.forEach((bar) => {
    bar.dataset.mrW = bar.style.width || '0%';
    bar.style.width = '0%';
  });

  function prep(el, y) {
    if (!el) return;
    el.style.transition = 'none';
    el.style.opacity = '0';
    el.style.transform = 'translateY(' + (y == null ? 12 : y) + 'px)';
    el.setAttribute('data-mr-prepped', '');
  }

  function play(el, delay) {
    if (!el) return;
    requestAnimationFrame(() => {
      const d = delay || 0;
      el.style.transition = 'opacity .75s cubic-bezier(.22,.8,.24,1) ' + d + 'ms, transform .75s cubic-bezier(.22,.8,.24,1) ' + d + 'ms';
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
  }

  function runCount(el, delay) {
    if (el.dataset.mrRan) return;
    el.dataset.mrRan = '1';
    const to = parseFloat(el.dataset.mrCount) || 0;
    const from = parseFloat(el.dataset.mrFrom) || 0;
    const prefix = el.dataset.mrPrefix || '';
    const suffix = el.dataset.mrSuffix || '';
    const dur = Number(el.dataset.mrDur) || 1100;
    const start = performance.now() + (delay || 0);
    el.classList.add('mr-counting');
    const tick = (now) => {
      const p = Math.min(1, Math.max(0, (now - start) / dur));
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = prefix + Math.round(from + (to - from) * eased) + suffix;
      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        el.textContent = el.dataset.mrFinal || (prefix + Math.round(to) + suffix);
        el.classList.remove('mr-counting');
      }
    };
    requestAnimationFrame(tick);
  }

  function startCounts(sec, base) {
    [...sec.querySelectorAll('[data-mr-count]')].forEach((el) => {
      runCount(el, base || 0);
    });
  }

  function prepSection(sec) {
    if (sec.classList.contains('mr-hero')) {
      prep(sec.querySelector('h1'), 18);
      prep(sec.querySelector('.mr-intro'), 12);
      prep(sec.querySelector('.mr-actions'), 10);
      prep(sec.querySelector('.mr-card'), 18);
      return;
    }
    if (sec.classList.contains('mr-facts')) {
      sec.querySelectorAll('.mr-fact').forEach((f) => prep(f, 8));
      return;
    }
    if (sec.classList.contains('mr-sec')) {
      const copy = sec.querySelector('.mr-copy');
      if (copy) {
        prep(copy.querySelector('h2'), 12);
        [...copy.querySelectorAll('p')].forEach((p) => prep(p, 8));
      }
      prep(sec.querySelector('.mr-vis .mr-panel'), 16);
      sec.querySelectorAll('.mr-table tbody tr').forEach((tr) => prep(tr, 0));
      sec.querySelectorAll('.mr-match-col').forEach((c) => prep(c, 12));
      prep(sec.querySelector('.mr-match-mid'), 8);
      sec.querySelectorAll('.mr-weight-row').forEach((r) => prep(r, 8));
      return;
    }
    if (sec.classList.contains('mr-cta')) {
      prep(sec.querySelector('.mr-cta-copy'), 12);
      prep(sec.querySelector('.mr-cta-btn'), 12);
      prep(sec.querySelector('.mr-cta-foot'), 8);
      return;
    }
    if (sec.classList.contains('mr-tech')) {
      prep(sec, 12);
      return;
    }
  }

  function reveal(sec) {
    sec.classList.add('mr-in');

    if (sec.classList.contains('mr-hero')) {
      play(sec.querySelector('h1'), 0);
      play(sec.querySelector('.mr-intro'), 80);
      play(sec.querySelector('.mr-actions'), 150);
      play(sec.querySelector('.mr-card'), 220);
      startCounts(sec, 380);
      return;
    }

    if (sec.classList.contains('mr-facts')) {
      [...sec.querySelectorAll('.mr-fact')].forEach((f, i) => play(f, 60 + i * 55));
      return;
    }

    if (sec.classList.contains('mr-sec')) {
      const copy = sec.querySelector('.mr-copy');
      if (copy) {
        play(copy.querySelector('h2'), 0);
        [...copy.querySelectorAll('p')].forEach((p, i) => play(p, 70 + i * 55));
      }
      play(sec.querySelector('.mr-vis .mr-panel'), 140);
      [...sec.querySelectorAll('.mr-table tbody tr')].forEach((tr, i) => play(tr, 200 + i * 55));
      [...sec.querySelectorAll('.mr-match-col')].forEach((c, i) => play(c, 200 + i * 110));
      play(sec.querySelector('.mr-match-mid'), 260);
      [...sec.querySelectorAll('.mr-weight-row')].forEach((r, i) => play(r, 180 + i * 90));

      const localBars = [...sec.querySelectorAll('.mr-weight-track i')];
      if (localBars.length) {
        setTimeout(() => {
          localBars.forEach((bar) => {
            bar.style.width = bar.dataset.mrW || '0%';
          });
        }, 380);
      }
      startCounts(sec, 420);
      return;
    }

    if (sec.classList.contains('mr-cta')) {
      play(sec.querySelector('.mr-cta-copy'), 0);
      play(sec.querySelector('.mr-cta-btn'), 120);
      play(sec.querySelector('.mr-cta-foot'), 180);
      return;
    }
    if (sec.classList.contains('mr-tech')) {
      play(sec, 0);
      return;
    }
  }

  const sections = [...page.querySelectorAll('.mr-hero, .mr-facts, .mr-sec, .mr-tech, .mr-cta')];
  sections.forEach((sec) => {
    prepSection(sec);
  });

  function trigger(sec) {
    if (sec.dataset.mrDone) return;
    sec.dataset.mrDone = '1';
    io.unobserve(sec);
    requestAnimationFrame(() => reveal(sec));
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) trigger(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });

  sections.forEach((sec) => io.observe(sec));

  function checkVisible() {
    if (document.visibilityState === 'hidden' || !page.classList.contains('active')) return;
    sections.forEach((sec) => {
      if (sec.dataset.mrDone) return;
      const r = sec.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight - 30) trigger(sec);
    });
  }

  setTimeout(checkVisible, 160);
  setTimeout(checkVisible, 700);
  document.addEventListener('visibilitychange', checkVisible);
  window.addEventListener('hashchange', () => setTimeout(checkVisible, 180));
  window.addEventListener('popstate', () => setTimeout(checkVisible, 180));
  if (window.MutationObserver) {
    new MutationObserver(checkVisible).observe(page, { attributes: true, attributeFilter: ['class'] });
  }

  window.addEventListener('beforeprint', () => {
    page.classList.remove('mr-motion');
    counters.forEach((el) => {
      el.textContent = el.dataset.mrFinal || el.textContent;
      el.classList.remove('mr-counting');
    });
    bars.forEach((bar) => { bar.style.width = bar.dataset.mrW || bar.style.width; });
    page.querySelectorAll('[data-mr-prepped]').forEach((el) => {
      el.style.transition = 'none';
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
  });
})();
