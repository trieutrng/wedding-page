/**
 * Entrance motion — a close reproduction of the original Canva site.
 *
 * Each block springs in from an offset with a small tilt, overshoots
 * its rotation, then settles. Values are expressed in vw so the effect
 * scales with the page. Blocks in a section start when that section
 * enters the viewport.
 */
(function () {
  const root = document.documentElement;

  // Respect the visitor's motion preference: leave everything static.
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.remove("js-anim");
    return;
  }

  /*
   * sel     – element(s) to animate
   * x, y    – starting offset in vw (negative = left/up)
   * r       – starting rotation in degrees
   * base    – element's resting rotation in degrees
   * delay   – stagger delay in seconds
   * stagger – extra delay per matched element
   */
  const animations = [
    /* Hero */
    { sel: ".hero__tulips", x: -36.8, y: -48, r: 5, base: -10, delay: 0.05 },
    { sel: ".hero__couple", x: -39.8, y: 38.5, r: -5, delay: 0.1 },
    { sel: ".hero__star--one", x: -26.2, y: -10.1, r: -3, base: -8, delay: 0.16 },
    { sel: ".hero__star--two", x: -11.1, y: -16.8, r: 3, base: 8, delay: 0.2 },
    { sel: ".hero__star--three", x: -38.3, y: -18.7, r: 1, base: -4, delay: 0.24 },
    { sel: ".hero__title", x: 60.1, y: -33.7, r: -5, delay: 0.12 },
    { sel: ".hero__date", x: 54.9, y: 18.4, r: 5, delay: 0.3 },
    { sel: ".button", x: 40.6, y: 10.9, r: -5, delay: 0.42 },

    /* Story */
    { sel: ".story__content", x: -51.2, y: 38.2, r: -5, delay: 0.1 },
    { sel: ".story__paper", x: 60, y: -5, r: -5, delay: 0.15 },
    { sel: ".map-window--story", x: -7.6, y: 20.7, r: 5, base: 0, delay: 0.15 },
    { sel: ".story__plaid", x: 36.2, y: 36.5, r: -3, base: -8, delay: 0.2 },
    { sel: ".story__ticket", x: 23.2, y: -14, r: 5, base: 0, delay: 0.25 },
    { sel: ".story__polaroid--one", x: 34.1, y: -25.8, r: 11.14, base: 6.14, delay: 0.25 },
    { sel: ".story__polaroid--two", x: 42.2, y: 26.9, r: 10.46, base: 5.46, delay: 0.35 },
    { sel: ".story__flower", x: 45.3, y: -19.8, r: 5, base: 0, delay: 0.3 },
    { sel: ".story__trike", x: 14.8, y: 11.9, r: -5, base: 0, delay: 0.4 },
    { sel: ".story__bottom", x: -50, y: 10, r: -5, delay: 0.3 },

    /* Reception */
    { sel: ".reception__title", x: 3.5, y: -15.3, r: 5, delay: 0 },
    { sel: ".reception__notes", x: 60, y: -5.3, r: 3.5, base: -1.5, delay: 0.05 },
    { sel: ".reception__flower", x: 30, y: 20, r: 5, base: 0, delay: 0.15 },
    { sel: ".reception-card__art", x: -28.3, y: -31.5, r: -5, delay: 0.1 },
    { sel: ".reception-card h3", x: -29.7, y: 19, r: -5, delay: 0.25 },
    { sel: ".reception-card p", x: -29.7, y: 14.8, r: -5, delay: 0.32 },
    { sel: ".reception__map", x: 31.4, y: -19.6, r: 4, delay: 0.18 },

    /* Program */
    { sel: ".program__date", x: 3.5, y: -6.3, r: -5, delay: 0 },
    { sel: ".program__title", x: 3.5, y: -13.3, r: -5, delay: 0.08 },
    { sel: ".map-window--program-left", x: -7.6, y: -20.7, r: -5, base: 0, delay: 0.1 },
    { sel: ".program__backdrop", x: 3.5, y: 37, r: -5, delay: 0.15 },
    { sel: ".program__card-bg", x: -70.1, y: 35.1, r: 5, delay: 0.18 },
    { sel: ".program__car", x: -24, y: -28.6, r: 2, base: -3, delay: 0.25 },
    { sel: ".program__flower", x: 33.3, y: -29.9, r: 15, base: 10, delay: 0.3 },
    { sel: ".program__cassette", x: 32.7, y: 13, r: 0, base: -5, delay: 0.35 },
    { sel: ".program__list li:nth-child(1) .program__time", x: -34.8, y: 28.1, r: 5, delay: 0.35 },
    { sel: ".program__list li:nth-child(1) .program__event", x: 60.2, y: -28, r: 5, delay: 0.4 },
    { sel: ".program__list li:nth-child(2) .program__time", x: -34.8, y: 21.9, r: -5, delay: 0.45 },
    { sel: ".program__list li:nth-child(2) .program__event", x: 60.2, y: 21.9, r: -5, delay: 0.5 },
    { sel: ".program__list li:nth-child(3) .program__time", x: -34.8, y: 15.9, r: 5, delay: 0.55 },
    { sel: ".program__list li:nth-child(3) .program__event", x: 60.2, y: 15.9, r: 5, delay: 0.6 },
    { sel: ".program__list li:nth-child(4) .program__time", x: -34.8, y: 9.8, r: -5, delay: 0.65 },
    { sel: ".program__list li:nth-child(4) .program__event", x: 60.2, y: 9.8, r: -5, delay: 0.7 },

    /* Gift registry */
    { sel: ".registry__band", x: -50, y: 0, r: 0, delay: 0 },
    { sel: ".registry__title", x: 3.5, y: -19.9, r: -5, delay: 0.1 },
    { sel: ".registry__qr", x: -19.6, y: 27.9, r: -5, delay: 0.2 },
    { sel: ".registry__lead", x: 60, y: -24.8, r: 5, delay: 0.25 },
    { sel: ".registry__copy > p:not(.registry__lead)", x: 60, y: 26.3, r: 5, delay: 0.32, stagger: 0.08 },

    /* Contact */
    { sel: ".contact__title", x: -60.6, y: -20.6, r: -5, delay: 0 },
    { sel: ".contact__paper", x: 60, y: -5.3, r: 5, delay: 0.05 },
    { sel: ".contact__backdrop", x: 25.8, y: 44.6, r: 5, delay: 0.15 },
    { sel: ".contact__plant", x: 37.8, y: 41.2, r: 5, delay: 0.2 },
    { sel: ".contact-card:nth-child(1)", x: -29.4, y: 23.7, r: -5, delay: 0.25 },
    { sel: ".contact-card:nth-child(2)", x: 64.4, y: 23.7, r: 5, delay: 0.35 },
  ];

  const nodes = [];
  for (const cfg of animations) {
    const matches = document.querySelectorAll(cfg.sel);
    matches.forEach((el, index) => {
      const fromR = cfg.r || 0;
      const baseR = cfg.base || 0;
      const midR = baseR + (fromR - baseR) * -0.9;
      const settleR = baseR + (fromR - baseR) * 0.7;
      const delay = (cfg.delay || 0) + (cfg.stagger || 0) * index;

      el.style.setProperty("--from-x", cfg.x + "cqw");
      el.style.setProperty("--from-y", cfg.y + "cqw");
      el.style.setProperty("--from-r", fromR + "deg");
      el.style.setProperty("--mid-x", cfg.x * 0.5 + "cqw");
      el.style.setProperty("--mid-y", cfg.y * 0.5 + "cqw");
      el.style.setProperty("--mid-r", midR + "deg");
      el.style.setProperty("--settle-x", cfg.x * 0.12 + "cqw");
      el.style.setProperty("--settle-y", cfg.y * 0.12 + "cqw");
      el.style.setProperty("--settle-r", settleR + "deg");
      el.style.setProperty("--base-r", baseR + "deg");
      el.style.setProperty("--anim-delay", delay.toFixed(2) + "s");
      el.dataset.anim = "";
      nodes.push(el);
    });
  }

  const play = (section) => {
    section.querySelectorAll("[data-anim]").forEach((el) => {
      el.classList.add("is-playing");
    });
  };

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          play(entry.target);
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -2% 0px", threshold: 0 }
    );

    document.querySelectorAll("main > section").forEach((section) => {
      if (section.querySelector("[data-anim]")) observer.observe(section);
    });
  } else {
    document.querySelectorAll("main > section").forEach(play);
  }

  // Printing should never capture hidden, un-played blocks.
  window.addEventListener("beforeprint", () => {
    document.querySelectorAll("[data-anim]:not(.is-playing)").forEach((el) => {
      el.classList.add("is-playing");
    });
  });
})();
