/* ==========================================================================
   Aarav Ansh Portfolio — Interactive Scroll Motion & Stop-Animation Control
   ========================================================================== */

(() => {
  "use strict";

  const root = document.documentElement;
  const header = document.getElementById("siteHeader");
  const scrollProgress = document.getElementById("scrollProgress");
  const timelineEl = document.getElementById("processTimeline");
  const timelineProgress = document.getElementById("timelineProgress");
  const cursorGlow = document.getElementById("cursorGlow");
  const liveRegion = document.getElementById("animLiveRegion");

  const STORAGE_KEY = "aarav_ansh_animations_paused";

  // Check saved preference or OS reduced-motion preference
  const prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const savedPref = localStorage.getItem(STORAGE_KEY);
  let animationsPaused = savedPref !== null ? savedPref === "true" : prefersReduced;

  // Dynamic year
  const yearEl = document.getElementById("currentYear");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // =========================================================================
  // 1. Animation Toggle (Stop / Resume)
  // =========================================================================
  const toggleButtons = document.querySelectorAll("[data-anim-toggle]");

  function applyAnimationState(paused, announce = false) {
    animationsPaused = paused;
    root.setAttribute("data-animations", paused ? "paused" : "running");

    toggleButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(paused));
      btn.setAttribute(
        "aria-label",
        paused ? "Resume all page animations" : "Stop all page animations"
      );
      const label = btn.querySelector(".toggle-label");
      if (label) label.textContent = paused ? "Resume Animations" : "Stop Animations";
    });

    if (paused) {
      // Immediately reveal all animated elements and clear scroll transforms
      document.querySelectorAll(".reveal").forEach((el) => el.classList.add("is-visible"));
      document.querySelectorAll("[data-parallax], [data-rotate-scroll]").forEach((el) => {
        el.style.transform = "";
      });
      document.querySelectorAll(".counter").forEach(setCounterFinalValue);
      if (cursorGlow) cursorGlow.style.opacity = "0";
    } else {
      updateScrollMotion();
    }

    try {
      localStorage.setItem(STORAGE_KEY, String(paused));
    } catch (_) {
      // Ignore storage errors in restricted contexts
    }

    if (announce && liveRegion) {
      liveRegion.textContent = paused
        ? "All page animations have been stopped."
        : "Page animations have been resumed.";
    }
  }

  toggleButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      applyAnimationState(!animationsPaused, true);
    });
  });

  // =========================================================================
  // 2. Scroll Progress, Parallax & Rotating Ornament (GPU-friendly rAF)
  // =========================================================================
  const parallaxEls = Array.from(document.querySelectorAll("[data-parallax]"));
  const rotateEls = Array.from(document.querySelectorAll("[data-rotate-scroll]"));
  let ticking = false;

  function updateScrollMotion() {
    const scrollY = window.scrollY || window.pageYOffset;
    const maxScroll = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      1
    );
    const ratio = Math.min(Math.max(scrollY / maxScroll, 0), 1);

    // Header glass state
    if (header) header.classList.toggle("scrolled", scrollY > 36);

    // Top golden scroll progress ribbon
    if (scrollProgress) {
      scrollProgress.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    // Timeline vertical golden progress bar
    if (timelineEl && timelineProgress) {
      const rect = timelineEl.getBoundingClientRect();
      const viewportMid = window.innerHeight * 0.65;
      const pct = Math.min(Math.max((viewportMid - rect.top) / Math.max(rect.height, 1), 0), 1);
      timelineProgress.style.height = `${(pct * 100).toFixed(1)}%`;
    }

    if (!animationsPaused) {
      parallaxEls.forEach((el) => {
        const speed = parseFloat(el.getAttribute("data-parallax")) || 0;
        const offset = scrollY * speed;
        el.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
      });

      rotateEls.forEach((el) => {
        const rate = parseFloat(el.getAttribute("data-rotate-scroll")) || 0;
        el.style.transform = `rotate(${(scrollY * rate).toFixed(2)}deg)`;
      });
    }

    ticking = false;
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        window.requestAnimationFrame(updateScrollMotion);
        ticking = true;
      }
    },
    { passive: true }
  );

  // =========================================================================
  // 3. Intersection Observer — Staggered Scroll Reveals & Counters
  // =========================================================================
  function setCounterFinalValue(el) {
    const target = parseInt(el.getAttribute("data-target"), 10) || 0;
    const suffix = el.getAttribute("data-suffix") || "";
    el.textContent = `${target}${suffix}`;
  }

  function animateCounter(el) {
    if (el.dataset.counted === "true") return;
    el.dataset.counted = "true";

    if (animationsPaused) {
      setCounterFinalValue(el);
      return;
    }

    const target = parseInt(el.getAttribute("data-target"), 10) || 0;
    const suffix = el.getAttribute("data-suffix") || "";
    const duration = 1200;
    const start = performance.now();

    function step(now) {
      if (animationsPaused) {
        setCounterFinalValue(el);
        return;
      }
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(eased * target);
      el.textContent = `${value}${suffix}`;
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const delay = parseInt(el.getAttribute("data-delay"), 10) || 0;

        if (animationsPaused || delay === 0) {
          el.classList.add("is-visible");
        } else {
          setTimeout(() => el.classList.add("is-visible"), delay);
        }

        el.querySelectorAll(".counter").forEach(animateCounter);
        if (el.classList.contains("counter")) animateCounter(el);

        revealObserver.unobserve(el);
      });
    },
    { threshold: 0.14, rootMargin: "0px 0px -40px 0px" }
  );

  document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

  // Ensure hero counters trigger smoothly even on short viewports
  document.querySelectorAll(".hero .counter").forEach((el) => {
    setTimeout(() => animateCounter(el), animationsPaused ? 0 : 450);
  });

  // =========================================================================
  // 4. Cursor Golden Glow & 3D Tilt Cards + Magnetic Buttons
  // =========================================================================
  const hasFinePointer =
    window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (hasFinePointer) {
    let mouseX = 0;
    let mouseY = 0;
    let glowX = 0;
    let glowY = 0;

    window.addEventListener("mousemove", (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    });

    function animateGlow() {
      if (!animationsPaused && cursorGlow) {
        glowX += (mouseX - glowX) * 0.12;
        glowY += (mouseY - glowY) * 0.12;
        cursorGlow.style.transform = `translate3d(${glowX}px, ${glowY}px, 0) translate(-50%, -50%)`;
      }
      requestAnimationFrame(animateGlow);
    }
    requestAnimationFrame(animateGlow);

    // 3D Tilt Cards
    document.querySelectorAll(".tilt-card").forEach((card) => {
      card.addEventListener("mousemove", (e) => {
        if (animationsPaused) return;
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;
      });
      card.addEventListener("mouseleave", () => {
        card.style.transform = "";
      });
    });

    // Subtle magnetic buttons
    document.querySelectorAll(".magnetic").forEach((btn) => {
      btn.addEventListener("mousemove", (e) => {
        if (animationsPaused) return;
        const rect = btn.getBoundingClientRect();
        const x = (e.clientX - rect.left - rect.width / 2) * 0.16;
        const y = (e.clientY - rect.top - rect.height / 2) * 0.16;
        btn.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.transform = "";
      });
    });
  }

  // =========================================================================
  // 5. Project Filters
  // =========================================================================
  const filterBtns = document.querySelectorAll(".filter-btn");
  const projectCards = document.querySelectorAll(".project-card");

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.getAttribute("data-filter");
      filterBtns.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");

      projectCards.forEach((card) => {
        const match = filter === "all" || card.getAttribute("data-category") === filter;
        card.classList.toggle("is-hidden", !match);
        if (match) card.classList.add("is-visible");
      });
    });
  });

  // =========================================================================
  // 6. Case Study Modal
  // =========================================================================
  const projectData = {
    "aurum-cloud": {
      category: "IT & SaaS Platform",
      title: "Aurum Cloud Dashboard",
      summary:
        "Redesigned an enterprise cloud telemetry suite for a UK IT consultancy so engineering leads and executives can monitor uptime, deployments, and cost savings at a glance.",
      metrics: [
        { value: "99.98%", label: "Uptime Visibility" },
        { value: "2.4x", label: "Faster Reporting" },
        { value: "+48%", label: "Demo Requests" },
      ],
      highlights: [
        "Unified 18 legacy views into a crisp, role-based component library.",
        "Built accessible data visualization tokens with WCAG AA contrast.",
        "Delivered responsive tablet and desktop workflows in under 5 weeks.",
      ],
    },
    "midlands-estate": {
      category: "Web Design",
      title: "Midlands Premier Estates",
      summary:
        "Created an editorial cream-and-gold property showcase tailored for high-value residential listings across Birmingham and the West Midlands.",
      metrics: [
        { value: "+64%", label: "Client Enquiries" },
        { value: "0.9s", label: "Avg. Load Time" },
        { value: "98/100", label: "Lighthouse Score" },
      ],
      highlights: [
        "Choreographed smooth scroll reveals that keep photography front and centre.",
        "Streamlined property viewing bookings into a 2-step mobile form.",
        "Structured semantic HTML and local Birmingham SEO metadata.",
      ],
    },
    "solis-atelier": {
      category: "E-Commerce",
      title: "Solis Jewellery Atelier",
      summary:
        "A luxury storefront crafted for an independent jewellery house, blending warm tactile typography with a distraction-free checkout experience.",
      metrics: [
        { value: "+39%", label: "Checkout Rate" },
        { value: "2.1x", label: "Mobile Sessions" },
        { value: "4.9/5", label: "Customer Rating" },
      ],
      highlights: [
        "Designed custom product storytelling bands with subtle gold accents.",
        "Optimized high-resolution imagery for crisp Retina clarity and fast loads.",
        "Included instant trust badges, FAQs, and concierge inquiry routing.",
      ],
    },
    "vanguard-cyber": {
      category: "IT Sector Web App",
      title: "Vanguard Cyber Portal",
      summary:
        "Partnered with a cybersecurity team to turn dense audit reports into a calm, authoritative client portal that inspires confidence during enterprise sales.",
      metrics: [
        { value: "ISO", label: "27001 Aligned UI" },
        { value: "-42%", label: "Support Tickets" },
        { value: "100%", label: "Keyboard Ready" },
      ],
      highlights: [
        "Simplified technical risk scoring into executive-ready visual summaries.",
        "Implemented full keyboard navigation and reduced-motion preferences.",
        "Delivered modular front-end templates integrated with their CI/CD workflow.",
      ],
    },
  };

  const modal = document.getElementById("projectModal");
  const modalClose = document.getElementById("modalClose");
  const modalCategory = document.getElementById("modalCategory");
  const modalTitle = document.getElementById("modalTitle");
  const modalSummary = document.getElementById("modalSummary");
  const modalMetrics = document.getElementById("modalMetrics");
  const modalHighlights = document.getElementById("modalHighlights");
  const modalCta = document.getElementById("modalCta");

  function openProjectModal(key) {
    const data = projectData[key];
    if (!data || !modal) return;
    modalCategory.textContent = data.category;
    modalTitle.textContent = data.title;
    modalSummary.textContent = data.summary;
    modalMetrics.innerHTML = data.metrics
      .map(
        (m) =>
          `<div class="modal-metric-box"><strong>${m.value}</strong><span>${m.label}</span></div>`
      )
      .join("");
    modalHighlights.innerHTML = data.highlights.map((h) => `<li>${h}</li>`).join("");
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    modalClose.focus();
  }

  function closeProjectModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  document.querySelectorAll(".project-card").forEach((card) => {
    const btn = card.querySelector(".project-link");
    const key = card.getAttribute("data-project");
    if (btn && key) {
      btn.addEventListener("click", () => openProjectModal(key));
    }
  });

  if (modalClose) modalClose.addEventListener("click", closeProjectModal);
  if (modalCta) modalCta.addEventListener("click", closeProjectModal);
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeProjectModal();
    });
  }
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeProjectModal();
  });

  // =========================================================================
  // 7. FAQ Accordion
  // =========================================================================
  document.querySelectorAll(".faq-item").forEach((item) => {
    const trigger = item.querySelector(".faq-question");
    const answer = item.querySelector(".faq-answer");
    if (!trigger || !answer) return;

    trigger.addEventListener("click", () => {
      const isOpen = item.classList.contains("open");

      // Close sibling items for clean editorial rhythm
      document.querySelectorAll(".faq-item.open").forEach((openItem) => {
        if (openItem === item) return;
        openItem.classList.remove("open");
        const q = openItem.querySelector(".faq-question");
        const a = openItem.querySelector(".faq-answer");
        if (q) q.setAttribute("aria-expanded", "false");
        if (a) a.style.maxHeight = "0px";
      });

      item.classList.toggle("open", !isOpen);
      trigger.setAttribute("aria-expanded", String(!isOpen));
      answer.style.maxHeight = !isOpen ? `${answer.scrollHeight}px` : "0px";
    });
  });

  // =========================================================================
  // 8. Mobile Navigation Toggle
  // =========================================================================
  const navToggle = document.getElementById("navToggle");
  const mobileMenu = document.getElementById("mobileMenu");

  if (navToggle && mobileMenu) {
    navToggle.addEventListener("click", () => {
      const expanded = navToggle.getAttribute("aria-expanded") === "true";
      navToggle.setAttribute("aria-expanded", String(!expanded));
      mobileMenu.hidden = expanded;
    });

    mobileMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navToggle.setAttribute("aria-expanded", "false");
        mobileMenu.hidden = true;
      });
    });
  }

  // =========================================================================
  // 9. Copy Email & Contact Form (opens mailto with prefilled brief)
  // =========================================================================
  const copyBtn = document.getElementById("copyEmailBtn");
  const emailText = "aaravansh7856@gmail.com";

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(emailText);
        copyBtn.textContent = "Copied!";
      } catch (_) {
        copyBtn.textContent = "Select to copy";
      }
      setTimeout(() => {
        copyBtn.textContent = "Copy";
      }, 1900);
    });
  }

  const contactForm = document.getElementById("contactForm");
  const formStatus = document.getElementById("formStatus");

  if (contactForm && formStatus) {
    contactForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = contactForm.name.value.trim();
      const email = contactForm.email.value.trim();
      const type = contactForm.type.value;
      const message = contactForm.message.value.trim();

      if (!name || !email || !message) {
        formStatus.textContent = "Please fill in your name, email, and project details.";
        return;
      }

      const subject = encodeURIComponent(`Website Inquiry: ${type} — ${name}`);
      const body = encodeURIComponent(
        `Hi Aarav,\n\nName: ${name}\nReply Email: ${email}\nProject Type: ${type}\n\nDetails:\n${message}\n`
      );

      formStatus.textContent =
        "Thank you! Opening your email client to send directly to aaravansh7856@gmail.com…";
      window.location.href = `mailto:${emailText}?subject=${subject}&body=${body}`;
    });
  }

  // Initialize state immediately
  applyAnimationState(animationsPaused, false);
  updateScrollMotion();
})();
