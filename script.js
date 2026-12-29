(() => {
  "use strict";

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const prefersDarkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  /* ========================================================================
     1. Dark / Light Theme Toggle (two-state: System vs. Opposite Override)
     ======================================================================== */
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  const themeToggle = document.getElementById("theme-toggle");

  function getSystemScheme() {
    return prefersDarkQuery.matches ? "dark" : "light";
  }

  function getStoredScheme() {
    try {
      const value = localStorage.getItem("color-scheme");
      return value === "light" || value === "dark" ? value : null;
    } catch {
      return null;
    }
  }

  function getRenderedScheme() {
    return getStoredScheme() ?? getSystemScheme();
  }

  function applyScheme(value) {
    if (metaScheme) {
      metaScheme.content = value ?? "light dark";
    }
  }

  themeToggle?.addEventListener("click", () => {
    const target = getRenderedScheme() === "dark" ? "light" : "dark";
    const system = getSystemScheme();
    const toStore = target === system ? null : target;

    try {
      if (toStore) {
        localStorage.setItem("color-scheme", toStore);
      } else {
        localStorage.removeItem("color-scheme");
      }
    } catch {
      // Proceed even if storage is unavailable
    }

    applyScheme(toStore);
  });

  window.addEventListener("storage", (event) => {
    if (event.key === "color-scheme") {
      applyScheme(getStoredScheme());
    }
  });

  /* ========================================================================
     2. Profile Image Graceful Fallback (avoid broken image UI)
     ======================================================================== */
  const profilePhoto = document.getElementById("profile-photo");
  if (profilePhoto) {
    const hideBrokenPhoto = () => profilePhoto.remove();
    profilePhoto.addEventListener("error", hideBrokenPhoto, { once: true });
    if (profilePhoto.complete && profilePhoto.naturalWidth === 0) {
      hideBrokenPhoto();
    }
  }

  /* ========================================================================
     3. Adaptive Single-Row Navigation (inline when fits, popover when narrow)
     ======================================================================== */
  const header = document.getElementById("site-header");
  const headerInner = header?.querySelector(".header-inner");
  const menu = document.getElementById("site-menu");
  const menuButton = document.getElementById("menu-button");

  // Feature-detect native Popover API fallback for older browsers
  const hasNativePopover = Object.hasOwn(HTMLElement.prototype, "popover");
  if (!hasNativePopover && menu && menuButton) {
    menuButton.addEventListener("click", () => {
      const open = menu.classList.toggle(":popover-open");
      menuButton.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", (event) => {
      if (
        !header?.classList.contains("is-wide") &&
        menu.classList.contains(":popover-open") &&
        !menu.contains(event.target) &&
        !menuButton.contains(event.target)
      ) {
        menu.classList.remove(":popover-open");
        menuButton.setAttribute("aria-expanded", "false");
      }
    });
  }

  let lastCollapsedWidth = 0;

  function syncNavLayout() {
    if (!header || !headerInner || !menu) return;

    const wasWide = header.classList.contains("is-wide");
    const currentWidth = header.clientWidth;

    if (!wasWide && currentWidth <= lastCollapsedWidth && lastCollapsedWidth > 0) {
      return;
    }

    const wasOpen = hasNativePopover
      ? menu.matches(":popover-open")
      : menu.classList.contains(":popover-open");

    header.classList.add("is-measuring", "is-wide");
    const fitsInline = headerInner.scrollWidth <= headerInner.clientWidth + 1;

    if (fitsInline) {
      menu.removeAttribute("popover");
      menu.classList.remove(":popover-open");
      lastCollapsedWidth = 0;
    } else {
      header.classList.remove("is-wide");
      menu.setAttribute("popover", "auto");
      lastCollapsedWidth = currentWidth;
      if (wasOpen) {
        if (hasNativePopover && typeof menu.showPopover === "function") {
          try {
            menu.showPopover();
          } catch {}
        } else {
          menu.classList.add(":popover-open");
        }
      }
    }

    requestAnimationFrame(() => header.classList.remove("is-measuring"));
  }

  if (header && menu) {
    syncNavLayout();
    const ro = new ResizeObserver(syncNavLayout);
    ro.observe(header);
    ro.observe(menu);

    // Close mobile popover when clicking an anchor link
    menu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        if (!header.classList.contains("is-wide")) {
          if (hasNativePopover && typeof menu.hidePopover === "function") {
            try {
              menu.hidePopover();
            } catch {}
          } else {
            menu.classList.remove(":popover-open");
          }
        }
      });
    });
  }

  /* ========================================================================
     4. Sticky Header Stuck State (cross-browser IntersectionObserver)
     ======================================================================== */
  const stickyWrapper = document.getElementById("sticky-wrapper");
  if (stickyWrapper) {
    const sentinel = document.createElement("div");
    sentinel.setAttribute("aria-hidden", "true");
    sentinel.style.cssText = "position:absolute;top:0;left:0;width:1px;height:1px;pointer-events:none;";
    stickyWrapper.before(sentinel);
    const stuckObserver = new IntersectionObserver(
      ([entry]) => {
        stickyWrapper.classList.toggle("is-stuck", !entry.isIntersecting);
      },
      { threshold: 0 }
    );
    stuckObserver.observe(sentinel);
  }

  /* ========================================================================
     5. Scrollspy Navigation (cross-browser IntersectionObserver)
     ======================================================================== */
  const navLinks = Array.from(document.querySelectorAll('.site-menu a[href^="#"]'));
  const observedSections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if (observedSections.length > 0) {
    const spyObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (!visible) return;
        const id = visible.target.id;
        navLinks.forEach((link) => {
          const active = link.getAttribute("href") === `#${id}`;
          link.classList.toggle("target-current", active);
          link.setAttribute("aria-current", active ? "true" : "false");
        });
      },
      { rootMargin: "-38% 0px -54% 0px", threshold: 0 }
    );
    observedSections.forEach((section) => spyObserver.observe(section));
  }

  /* ========================================================================
     6. Scroll Progress Bar Fallback (when CSS scroll() timeline is unsupported)
     ======================================================================== */
  const progressBar = document.getElementById("scroll-progress");
  if (progressBar && !CSS.supports("animation-timeline", "scroll()")) {
    let ticking = false;
    const updateProgress = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = maxScroll > 0 ? Math.min(Math.max(window.scrollY / maxScroll, 0), 1) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
      ticking = false;
    };
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          requestAnimationFrame(updateProgress);
          ticking = true;
        }
      },
      { passive: true }
    );
    updateProgress();
  }

  /* ========================================================================
     7. Animated Hero Role Rotator (with WCAG 2.2.2 Pause/Play control)
     ======================================================================== */
  const rotatorEl = document.getElementById("rotator-text");
  const rotatorToggle = document.getElementById("rotator-toggle");
  const phrases = [
    "Building practical full-stack web applications",
    "Solving problems with Java & DSA",
    "Designing REST APIs & MySQL schemas",
    "Developing with React, Node.js & Spring Boot",
  ];

  let phraseIndex = 0;
  let rotatorTimer = null;
  let isPaused = reducedMotionQuery.matches;

  function updateRotatorControl() {
    if (!rotatorToggle) return;
    rotatorToggle.dataset.paused = String(isPaused);
    rotatorToggle.setAttribute(
      "aria-label",
      isPaused ? "Play text animation" : "Pause text animation"
    );
  }

  function advancePhrase() {
    if (!rotatorEl || isPaused) return;
    rotatorEl.classList.add("is-swapping");
    window.setTimeout(() => {
      phraseIndex = (phraseIndex + 1) % phrases.length;
      rotatorEl.textContent = phrases[phraseIndex];
      rotatorEl.classList.remove("is-swapping");
    }, 220);
  }

  function startRotator() {
    stopRotator();
    if (!isPaused && rotatorEl) {
      rotatorTimer = window.setInterval(advancePhrase, 3200);
    }
  }

  function stopRotator() {
    if (rotatorTimer !== null) {
      window.clearInterval(rotatorTimer);
      rotatorTimer = null;
    }
  }

  updateRotatorControl();
  startRotator();

  rotatorToggle?.addEventListener("click", () => {
    isPaused = !isPaused;
    updateRotatorControl();
    if (isPaused) {
      stopRotator();
    } else {
      advancePhrase();
      startRotator();
    }
  });

  reducedMotionQuery.addEventListener("change", (event) => {
    isPaused = event.matches;
    updateRotatorControl();
    if (isPaused) stopRotator();
    else startRotator();
  });

  /* ========================================================================
     8. Scroll-Triggered Reveal Animations & Metric Counter
     ======================================================================== */
  if (!reducedMotionQuery.matches) {
    document.documentElement.classList.add("js-reveal");
    const revealItems = Array.from(document.querySelectorAll(".reveal"));

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -32px 0px" }
    );

    revealItems.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) {
        el.classList.add("is-visible");
      } else {
        revealObserver.observe(el);
      }
    });

    // Subtle metric count-up
    const metricsBar = document.querySelector(".metrics-bar");
    if (metricsBar) {
      const animateNumbers = () => {
        metricsBar.querySelectorAll(".metric-value[data-count]").forEach((node) => {
          const target = parseFloat(node.dataset.count);
          const decimals = parseInt(node.dataset.decimals || "0", 10);
          const suffix = node.dataset.suffix || "";
          const from = parseFloat(node.dataset.from || "0");
          const duration = 900;
          let start = null;

          const step = (now) => {
            start ??= now;
            const t = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - t, 3);
            const val = from + (target - from) * eased;
            node.textContent = (t < 1 ? val.toFixed(decimals) : target.toFixed(decimals)) + suffix;
            if (t < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      };

      const metricsObserver = new IntersectionObserver(
        ([entry], obs) => {
          if (entry.isIntersecting) {
            animateNumbers();
            obs.disconnect();
          }
        },
        { threshold: 0.3 }
      );
      metricsObserver.observe(metricsBar);
    }
  }

  /* ========================================================================
     9. Copy Email with Accessible Live Announcement
     ======================================================================== */
  const copyBtn = document.getElementById("copy-email");
  const copyLabel = document.getElementById("copy-email-label");
  const copyStatus = document.getElementById("copy-status");
  let copyResetTimer = null;

  copyBtn?.addEventListener("click", async () => {
    const email = "spurthi634339@gmail.com";
    let copied = false;

    try {
      await navigator.clipboard.writeText(email);
      copied = true;
    } catch {
      const helper = document.createElement("textarea");
      helper.value = email;
      helper.setAttribute("readonly", "");
      helper.style.cssText = "position:fixed;opacity:0;";
      document.body.appendChild(helper);
      helper.select();
      try {
        copied = document.execCommand("copy");
      } catch {}
      helper.remove();
    }

    if (copyResetTimer) window.clearTimeout(copyResetTimer);
    if (copyLabel) {
      copyLabel.textContent = copied ? "Copied!" : "Copy failed — select email";
    }
    if (copyStatus) {
      copyStatus.textContent = copied
        ? "Email address spurthi634339@gmail.com copied to clipboard."
        : "Unable to copy automatically. Please select the email address above.";
    }

    copyResetTimer = window.setTimeout(() => {
      if (copyLabel) copyLabel.textContent = "Copy Email";
      if (copyStatus) copyStatus.textContent = "";
    }, 2600);
  });

  /* ========================================================================
     10. Back-to-Top Button
     ======================================================================== */
  const backToTop = document.getElementById("back-to-top");
  if (backToTop) {
    const toggleBackToTop = () => {
      backToTop.hidden = window.scrollY < 420;
    };
    toggleBackToTop();
    window.addEventListener("scroll", toggleBackToTop, { passive: true });
    backToTop.addEventListener("click", () => {
      window.scrollTo({
        top: 0,
        behavior: reducedMotionQuery.matches ? "auto" : "smooth",
      });
    });
  }
})();

