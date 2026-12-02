/* Evergreen Tree Care — site behavior (no dependencies). */
(function (root) {
  "use strict";

  /* ------------------------------------------------------------------
     Validation (pure functions, also exercised by tests/validation.test.mjs)
     ------------------------------------------------------------------ */
  var Validation = {
    /** US phone: 10 digits, optional leading 1 / +1. Accepts any punctuation. */
    isValidPhone: function (value) {
      var digits = String(value || "").replace(/\D/g, "");
      if (digits.length === 11 && digits.charAt(0) === "1") digits = digits.slice(1);
      return digits.length === 10 && /^[2-9]\d{2}[2-9]/.test(digits);
    },
    isValidEmail: function (value) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || "").trim());
    },
    isFilled: function (value) {
      return String(value || "").trim().length > 0;
    },
    /** Returns an error message for a field, or "" when it is valid. */
    messageFor: function (name, value) {
      switch (name) {
        case "name":
          if (!Validation.isFilled(value)) return "Please enter your name.";
          if (String(value).trim().length < 2) return "Please enter your full name.";
          return "";
        case "phone":
          if (!Validation.isFilled(value)) return "Please enter a phone number so we can reach you.";
          return Validation.isValidPhone(value) ? "" : "Please enter a valid 10-digit US phone number.";
        case "email":
          if (!Validation.isFilled(value)) return "Please enter your email address.";
          return Validation.isValidEmail(value) ? "" : "Please enter a valid email address, like name@example.com.";
        case "location":
          return Validation.isFilled(value) ? "" : "Please enter the property address or ZIP code.";
        case "service":
          return Validation.isFilled(value) ? "" : "Please choose the service you need.";
        default:
          return "";
      }
    }
  };
  root.EvergreenValidation = Validation;

  if (typeof document === "undefined") return; // allows loading in Node tests

  var doc = document;
  doc.documentElement.classList.add("js");

  /* Service finder data (used by initFinder below) */
  // Each scene is a photo + short note about the situation the visitor picked.
  var FINDER_SCENES = {
    storm: { title: "Storm damage", alt: "A large pine uprooted by a storm, lying across the roof of a brick house",
      text: "Wind and soaked soil can snap big limbs or tip a whole tree. What matters first is whether it’s resting on something." },
    onHouse: { img: "storm", title: "On a house, car or line", alt: "A large pine uprooted by a storm, lying across the roof of a brick house",
      text: "A tree resting on something is under tension and can shift without warning. Keep people and pets well away from it." },
    yard: { title: "Down in the yard", alt: "An uprooted tree lying in a side yard beside a garage",
      text: "Nothing is at risk right now, so this can be a scheduled cleanup instead of an emergency call." },
    dead: { title: "Dead, dying or leaning", alt: "A bare, dead tree with twisted branches standing in a grassy field",
      text: "Bare branches, peeling bark or a new lean are signs a tree is losing strength. Whether it can be saved depends on how much is still alive." },
    healthy: { title: "Still leafing out", alt: "A broad, healthy live oak with a full green canopy",
      text: "If most branches still have healthy leaves, the tree may well be worth saving with the right care." },
    bare: { img: "dead", title: "Mostly bare", alt: "A bare, dead tree with twisted branches standing in a grassy field",
      text: "A tree with mostly bare branches is usually too weak to save, and dead wood gets brittle quickly." },
    overgrown: { title: "Healthy, but outgrown its space", alt: "A large, healthy tree with long, wide-spreading limbs",
      text: "Long limbs over the roof, heavy shade and branches near lines are usually a pruning job, not a removal." },
    leaves: { title: "Leaves that look sick", alt: "A maple leaf covered in large black tar-spot patches",
      text: "Spots, thin crowns or early leaf drop can point to fungus, pests or stress. Many cases can be treated if caught early." },
    stump: { title: "A stump left behind", alt: "An old, weathered tree stump in a garden bed",
      text: "Old stumps get in the way of mowing, attract insects and can sprout again. Grinding removes them below the surface." }
  };
  var FINDER_STEPS = {
    start: {
      q: "What’s going on with your tree?",
      options: [
        { label: "It fell or broke in a storm", scene: "storm", next: "storm" },
        { label: "It’s dead, dying or leaning", scene: "dead", next: "declining" },
        { label: "It’s healthy, just overgrown", scene: "overgrown", outcome: "pruning", next: "property" },
        { label: "The leaves look off: spots, thinning or pests", scene: "leaves", outcome: "leaves", next: "property" },
        { label: "There’s an old stump to get rid of", scene: "stump", outcome: "stump", next: "property" }
      ]
    },
    storm: {
      q: "Is it on or against a home, car, driveway or power line?",
      options: [
        { label: "Yes, it’s on something", scene: "onHouse", outcome: "emergency", urgent: true, next: "property" },
        { label: "No, it’s down in the yard", scene: "yard", outcome: "stormYard", next: "property" }
      ]
    },
    declining: {
      q: "Does it still have healthy leaves on most branches?",
      options: [
        { label: "Yes, mostly", scene: "healthy", outcome: "saveable", next: "property" },
        { label: "No, or I’m not sure", scene: "bare", outcome: "deadTree", next: "property" }
      ]
    },
    property: {
      q: "What kind of property is it?",
      options: [
        { label: "My home", property: "Residential", next: "result" },
        { label: "A business, HOA or commercial site", property: "Commercial", next: "result" }
      ]
    }
  };
  var STEPS_LEFT = { start: 3, storm: 2, declining: 2, property: 1 };
  var FINDER_SERVICES = {
    emergency: { name: "Emergency Tree Services", anchor: "svc-emergency" },
    removal: { name: "Tree Removal", anchor: "svc-removal" },
    pruning: { name: "Tree Trimming & Pruning", anchor: "svc-pruning" },
    health: { name: "Tree Health & Maintenance", anchor: "svc-health" },
    stump: { name: "Stump Grinding", anchor: "svc-stump" }
  };
  // Each ending has its own next step, leading to a different part of the page.
  var FINDER_OUTCOMES = {
    emergency: { service: "emergency",
      why: "A tree on a structure, vehicle or line needs attention fast. Call us right away rather than waiting for an estimate.",
      action: { kind: "tel", label: "Call now: (704) 555-0142" },
      more: { kind: "anchor", target: "svc-emergency", label: "How emergency service works" } },
    stormYard: { service: "removal",
      why: "A tree that’s down but not on anything can be cut up and hauled away on a scheduled visit, with the yard raked clean.",
      action: { kind: "gallery", target: "storm", label: "See storm cleanup photos" } },
    deadTree: { service: "removal",
      why: "A dead tree is best taken down in controlled sections before it drops limbs, then the stump can be ground out too.",
      action: { kind: "gallery", target: "removal", label: "See removal & stump photos" } },
    saveable: { service: "health",
      why: "We look at it in person first: roots, trunk and crown. Often pruning, mulching or treatment keeps it standing for years.",
      action: { kind: "anchor", target: "svc-health", label: "How tree health care works" } },
    leaves: { service: "health",
      why: "Some leaf problems are cosmetic and some aren’t. An in-person look tells you which, and whether treatment is worth it.",
      action: { kind: "faq", target: "faq-leaves", label: "Read: are spotted leaves serious?" } },
    pruning: { service: "pruning",
      why: "Selective pruning clears roofs and lines, lets light back in and keeps the tree’s natural shape.",
      action: { kind: "faq", target: "faq-prune", label: "Read: when is the best time to prune?" } },
    stump: { service: "stump",
      why: "We grind the stump below ground level and leave the spot ready for grass or new planting.",
      action: { kind: "faq", target: "faq-stump", label: "Read: grinding vs. full stump removal" } }
  };

  ready(function () {
    initHeader();
    initMobileMenu();
    initMobileCta();
    initReveal();
    initForm();
    initFinder();
    initCarousel();
    initGallery();
    var year = doc.querySelector("[data-year]");
    if (year) year.textContent = String(new Date().getFullYear());
  });

  function ready(fn) {
    if (doc.readyState !== "loading") fn();
    else doc.addEventListener("DOMContentLoaded", fn);
  }

  /* ---------- Header shadow on scroll ---------- */
  function initHeader() {
    var header = doc.querySelector(".site-header");
    if (!header) return;
    var update = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  /* ---------- Mobile menu: toggle, Escape, focus trap ---------- */
  function initMobileMenu() {
    var toggle = doc.querySelector(".menu-toggle");
    var menu = doc.getElementById("mobile-menu");
    if (!toggle || !menu) return;
    var label = toggle.querySelector(".visually-hidden");

    function focusables() {
      return [toggle].concat(Array.prototype.slice.call(menu.querySelectorAll("a[href], button")));
    }
    function open() {
      menu.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
      if (label) label.textContent = "Close menu";
      doc.body.classList.add("menu-open");
      var first = menu.querySelector("a");
      if (first) first.focus();
      doc.addEventListener("keydown", onKey);
    }
    function close(returnFocus) {
      menu.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      if (label) label.textContent = "Open menu";
      doc.body.classList.remove("menu-open");
      doc.removeEventListener("keydown", onKey);
      if (returnFocus) toggle.focus();
    }
    function onKey(e) {
      if (e.key === "Escape") { close(true); return; }
      if (e.key !== "Tab") return;
      var items = focusables();
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    toggle.addEventListener("click", function () {
      if (toggle.getAttribute("aria-expanded") === "true") close(false);
      else open();
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) close(false);
    });
    // If the viewport grows past the mobile breakpoint, make sure the menu is closed.
    var mq = window.matchMedia("(min-width: 960px)");
    var onChange = function () { if (mq.matches && !menu.hidden) close(false); };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
  }

  /* ---------- Mobile quick-action bar (after the hero) ---------- */
  function initMobileCta() {
    var bar = doc.querySelector(".mobile-cta");
    var hero = doc.querySelector(".hero");
    var contact = doc.getElementById("contact");
    if (!bar || !hero || !("IntersectionObserver" in window)) {
      if (bar) bar.classList.add("is-visible");
      return;
    }
    var pastHero = false, atContact = false;
    var sync = function () { bar.classList.toggle("is-visible", pastHero && !atContact); };
    new IntersectionObserver(function (entries) {
      pastHero = !entries[0].isIntersecting && entries[0].boundingClientRect.top < 0;
      sync();
    }).observe(hero);
    if (contact) {
      new IntersectionObserver(function (entries) {
        atContact = entries[0].isIntersecting;
        sync();
      }, { rootMargin: "0px 0px -30% 0px" }).observe(contact);
    }
  }

  /* ---------- Gentle reveal on scroll ---------- */
  function initReveal() {
    if (!("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var targets = doc.querySelectorAll(
      ".section-head, .service-feature, .service-item, .why-media, .why-copy, .gallery-item, .area-copy, .area-map, .carousel, .faq-list details, .contact-info, .form-card, .finder-copy, .finder-card"
    );
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    Array.prototype.forEach.call(targets, function (el) {
      // Anything already on screen stays visible immediately (no flash).
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      el.classList.add("reveal");
      io.observe(el);
    });
  }

  /* ---------- Estimate form ---------- */
  function initForm() {
    var form = doc.getElementById("estimate-form");
    var success = doc.getElementById("form-success");
    if (!form || !success) return;
    form.noValidate = true; // JS takes over; native validation remains if JS fails

    var fieldNames = ["name", "phone", "email", "location", "service"];
    var touched = {};

    function input(name) { return form.elements[name]; }
    function showError(name, message) {
      var el = input(name);
      var err = doc.getElementById(name + "-error");
      if (message) el.setAttribute("aria-invalid", "true");
      else el.removeAttribute("aria-invalid");
      if (err) err.textContent = message;
    }
    function validateField(name) {
      var message = Validation.messageFor(name, input(name).value);
      showError(name, message);
      return message === "";
    }

    fieldNames.forEach(function (name) {
      var el = input(name);
      el.addEventListener("blur", function () {
        // Only nag after the person has typed something, or after a submit attempt.
        if (touched[name] || Validation.isFilled(el.value)) {
          touched[name] = true;
          validateField(name);
        }
      });
      el.addEventListener(name === "service" ? "change" : "input", function () {
        if (el.getAttribute("aria-invalid") === "true") validateField(name);
      });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var firstInvalid = null;
      fieldNames.forEach(function (name) {
        touched[name] = true;
        if (!validateField(name) && !firstInvalid) firstInvalid = input(name);
      });
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      // Honeypot: bots fill hidden fields. Pretend success, do nothing.
      // (A live site would also skip sending here.)
      var isBot = Validation.isFilled(input("website").value);

      // DEMO MODE: no network request is made. To go live, send the data here,
      // e.g. fetch(FORM_ENDPOINT, { method: "POST", body: new FormData(form) }).
      void isBot;

      var nameSlot = success.querySelector("[data-success-name]");
      var first = input("name").value.trim().split(/\s+/)[0];
      if (nameSlot) nameSlot.textContent = first ? ", " + first : "";
      form.hidden = true;
      success.hidden = false;
      success.focus();
    });

    var reset = doc.getElementById("form-reset");
    if (reset) {
      reset.addEventListener("click", function () {
        form.reset();
        touched = {};
        fieldNames.forEach(function (name) { showError(name, ""); });
        success.hidden = true;
        form.hidden = false;
        var note = doc.getElementById("prefill-note");
        if (note) note.hidden = true;
        input("name").focus();
      });
    }
  }

  /* ---------- Service finder: a few questions -> a suggested service ---------- */
  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function scenePicture(key, sizes) {
    var sc = FINDER_SCENES[key];
    var file = sc.img || key;
    var pic = doc.createElement("picture");
    var source = doc.createElement("source");
    source.type = "image/webp";
    source.srcset = "images/sit-" + file + "-480.webp 480w, images/sit-" + file + "-880.webp 880w";
    source.sizes = sizes;
    pic.appendChild(source);
    var img = doc.createElement("img");
    img.src = "images/sit-" + file + "-880.jpg";
    img.width = 880;
    img.height = 400;
    img.alt = sc.alt;
    pic.appendChild(img);
    return pic;
  }

  function initFinder() {
    var card = doc.getElementById("finder-card");
    if (!card) return;
    var history = []; // [{ step, option }]
    var stepId = "start";
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function choices() {
      var r = { outcome: null, scene: null, property: null, urgent: false, answers: [] };
      history.forEach(function (h) {
        if (h.option.outcome) r.outcome = h.option.outcome;
        if (h.option.scene) r.scene = h.option.scene;
        if (h.option.property) r.property = h.option.property;
        if (h.option.urgent) r.urgent = true;
        r.answers.push(FINDER_STEPS[h.step].q.replace(/\?$/, "") + ": " + h.option.label);
      });
      return r;
    }

    function render(moveFocus) {
      card.textContent = "";
      var wrap = el("div", "finder-anim");
      if (stepId === "result") renderResult(wrap);
      else renderQuestion(wrap);
      card.appendChild(wrap);
      if (moveFocus) {
        var h = card.querySelector("h3");
        if (h) h.focus({ preventScroll: true });
        // On small screens the new photo can land above the fold: bring the card's top back into view.
        var top = card.getBoundingClientRect().top;
        if (top < 90) window.scrollBy({ top: top - 96, behavior: reduce ? "auto" : "smooth" });
      }
    }

    function progress(wrap, label, pct) {
      var top = el("div", "finder-top");
      top.appendChild(el("p", "finder-step", label));
      var bar = el("div", "finder-progress");
      bar.setAttribute("aria-hidden", "true");
      var fill = el("span");
      fill.style.width = pct + "%";
      bar.appendChild(fill);
      top.appendChild(bar);
      wrap.appendChild(top);
    }

    function scene(wrap, key) {
      if (!key) return;
      var sc = FINDER_SCENES[key];
      var fig = el("figure", "finder-scene");
      fig.appendChild(scenePicture(key, "(min-width: 960px) 560px, 92vw"));
      var cap = el("figcaption");
      cap.appendChild(el("strong", null, sc.title));
      cap.appendChild(el("span", null, sc.text));
      fig.appendChild(cap);
      wrap.appendChild(fig);
    }

    function renderQuestion(wrap) {
      var step = FINDER_STEPS[stepId];
      var done = history.length;
      progress(wrap, "Question " + (done + 1) + " of " + (done + STEPS_LEFT[stepId]),
        Math.round((done / (done + STEPS_LEFT[stepId])) * 100));
      scene(wrap, choices().scene);

      var h = el("h3", "finder-q", step.q);
      h.tabIndex = -1;
      wrap.appendChild(h);

      var list = el("div", "finder-options");
      list.setAttribute("role", "group");
      list.setAttribute("aria-label", step.q);
      step.options.forEach(function (opt) {
        var b = el("button", "finder-option" + (opt.scene ? " has-thumb" : ""));
        b.type = "button";
        if (opt.scene) {
          var t = doc.createElement("img");
          var file = FINDER_SCENES[opt.scene].img || opt.scene;
          t.src = "images/sit-" + file + "-thumb.webp";
          t.alt = "";
          t.width = 72;
          t.height = 54;
          t.className = "finder-thumb";
          b.appendChild(t);
        }
        b.appendChild(el("span", "finder-option-label", opt.label));
        b.addEventListener("click", function () {
          history.push({ step: stepId, option: opt });
          stepId = opt.next;
          render(true);
        });
        list.appendChild(b);
      });
      wrap.appendChild(list);

      if (history.length) {
        var back = el("button", "finder-back", "← Back");
        back.type = "button";
        back.addEventListener("click", function () {
          stepId = history.pop().step;
          render(true);
        });
        wrap.appendChild(back);
      }
    }

    function goTo(id, after) {
      var target = doc.getElementById(id);
      if (!target) return;
      if (after) after(target);
      target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }

    function runAction(a) {
      if (a.kind === "anchor") goTo(a.target);
      if (a.kind === "faq") {
        goTo(a.target, function (d) {
          d.open = true;
          d.classList.add("is-highlighted");
          setTimeout(function () { d.classList.remove("is-highlighted"); }, 2400);
          var s = d.querySelector("summary");
          if (s) s.focus({ preventScroll: true });
        });
      }
      if (a.kind === "gallery") {
        var f = doc.querySelector('[data-filter="' + a.target + '"]');
        if (f) f.click();
        goTo("work", function () { if (f) f.focus({ preventScroll: true }); });
      }
    }

    function actionButton(a, cls) {
      var b;
      if (a.kind === "tel") {
        b = el("a", cls, a.label);
        b.href = "tel:+17045550142";
        return b;
      }
      b = el("button", cls, a.label);
      b.type = "button";
      b.addEventListener("click", function () { runAction(a); });
      return b;
    }

    function renderResult(wrap) {
      var c = choices();
      var out = FINDER_OUTCOMES[c.outcome];
      var svc = FINDER_SERVICES[out.service];
      wrap.classList.add("finder-result");
      progress(wrap, "Our suggestion", 100);
      scene(wrap, c.scene);

      var h = el("h3", "finder-q", svc.name);
      h.tabIndex = -1;
      wrap.appendChild(h);
      wrap.appendChild(el("p", "finder-why", out.why));
      if (c.urgent) {
        wrap.appendChild(el("p", "finder-alert",
          "If a power line is involved, stay well back and call your utility company first, and 911 if anyone is in danger."));
      }

      var actions = el("div", "finder-actions");
      actions.appendChild(actionButton(out.action, "btn btn-primary"));
      if (out.more) actions.appendChild(actionButton(out.more, "btn btn-outline"));
      wrap.appendChild(actions);

      var foot = el("div", "finder-foot");
      var use = el("button", "finder-link", "Fill in my estimate request with these answers");
      use.type = "button";
      use.addEventListener("click", function () { prefillForm(c, svc); });
      foot.appendChild(use);
      var restart = el("button", "finder-restart", "Start over");
      restart.type = "button";
      restart.addEventListener("click", function () {
        history = [];
        stepId = "start";
        render(true);
      });
      foot.appendChild(restart);
      wrap.appendChild(foot);
    }

    var lastPrefill = "";
    function prefillForm(c, svc) {
      var form = doc.getElementById("estimate-form");
      if (!form) return;
      var success = doc.getElementById("form-success");
      if (form.hidden && success) { // a demo request was already "sent": start a fresh form
        form.reset();
        success.hidden = true;
        form.hidden = false;
      }
      var f = form.elements;
      f.service.value = svc.name;
      f.service.dispatchEvent(new Event("change", { bubbles: true }));
      if (c.property) {
        Array.prototype.forEach.call(f.property, function (r) { r.checked = r.value === c.property; });
      }
      f.urgent.checked = c.urgent;
      var details = f.details;
      var text = "From the service finder: " + c.answers.join("; ") + ".";
      if (!details.value.trim() || details.value === lastPrefill) {
        details.value = text;
        lastPrefill = text;
      }
      var note = doc.getElementById("prefill-note");
      if (note) {
        note.textContent = "We filled in " + svc.name + " and your answers from the service finder. You can change anything.";
        note.hidden = false;
      }
      doc.getElementById("contact").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      f.name.focus({ preventScroll: true });
    }

    render(false);
  }

  /* ---------- Testimonial carousel (native scroll-snap + buttons) ---------- */
  function initCarousel() {
    var track = doc.getElementById("testimonial-track");
    if (!track) return;
    var root = track.closest(".carousel");
    var slides = track.querySelectorAll(".slide");
    var dotsWrap = root.querySelector(".carousel-dots");
    var current = root.querySelector("[data-carousel-current]");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var index = 0;
    var dots = [];

    Array.prototype.forEach.call(slides, function (slide, i) {
      var d = el("button", "carousel-dot");
      d.type = "button";
      d.setAttribute("aria-label", "Testimonial " + (i + 1));
      d.addEventListener("click", function () { go(i); });
      dotsWrap.appendChild(d);
      dots.push(d);
    });

    function mark(i) {
      index = i;
      dots.forEach(function (d, j) { d.setAttribute("aria-current", j === i ? "true" : "false"); });
      if (current) current.textContent = String(i + 1);
    }
    function go(i) {
      var n = slides.length;
      i = (i + n) % n;
      track.scrollTo({ left: i * track.clientWidth, behavior: reduce ? "auto" : "smooth" });
      mark(i);
    }

    root.querySelector("[data-carousel-prev]").addEventListener("click", function () { go(index - 1); });
    root.querySelector("[data-carousel-next]").addEventListener("click", function () { go(index + 1); });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
    });
    var t;
    track.addEventListener("scroll", function () { // keeps dots in sync with swipes
      clearTimeout(t);
      t = setTimeout(function () { mark(Math.round(track.scrollLeft / track.clientWidth)); }, 80);
    }, { passive: true });
    window.addEventListener("resize", function () {
      track.scrollTo({ left: index * track.clientWidth, behavior: "auto" });
    });
    mark(0);
  }

  /* ---------- Project gallery: filters + photo viewer ---------- */
  var GALLERY_LABELS = { removal: "Removal & stumps", pruning: "Pruning", storm: "Storm & cleanup" };

  function largestWebp(li) {
    var source = li.querySelector("source");
    if (!source) return li.querySelector("img").src;
    var parts = source.getAttribute("srcset").split(",");
    return parts[parts.length - 1].trim().split(/\s+/)[0];
  }

  function initGallery() {
    var gallery = doc.querySelector(".gallery");
    var dialog = doc.getElementById("lightbox");
    if (!gallery || !dialog) return;
    var items = Array.prototype.slice.call(gallery.querySelectorAll(".gallery-item"));
    var filters = Array.prototype.slice.call(doc.querySelectorAll("[data-filter]"));
    var status = doc.getElementById("gallery-status");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var img = dialog.querySelector(".lightbox-img");
    var count = dialog.querySelector(".lightbox-count");
    var tag = dialog.querySelector(".lightbox-tag");
    var title = dialog.querySelector("#lightbox-title");
    var detail = dialog.querySelector(".lightbox-detail");
    var thumbs = dialog.querySelector(".lightbox-thumbs");
    var list = [];
    var index = 0;
    var opener = null;

    // Every photo gets a real button so it works with a keyboard too.
    items.forEach(function (li) {
      var caption = li.querySelector("figcaption").textContent;
      var b = el("button", "gallery-open");
      b.type = "button";
      b.setAttribute("aria-label", "View larger: " + caption);
      b.setAttribute("aria-haspopup", "dialog");
      b.innerHTML = '<span class="zoom" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M11 8.5v5M8.5 11h5"/></svg></span>';
      b.addEventListener("click", function () { open(li, b); });
      li.appendChild(b);
    });

    filters.forEach(function (f) {
      f.addEventListener("click", function () {
        var cat = f.getAttribute("data-filter");
        filters.forEach(function (o) { o.setAttribute("aria-pressed", o === f ? "true" : "false"); });
        gallery.classList.toggle("is-filtered", cat !== "all");
        var shown = 0;
        items.forEach(function (li) {
          var show = cat === "all" || li.getAttribute("data-cat") === cat;
          li.hidden = !show;
          li.classList.remove("is-entering", "reveal");
          li.classList.add("is-visible");
          if (show) {
            shown++;
            if (!reduce) { void li.offsetWidth; li.classList.add("is-entering"); }
          }
        });
        if (status) status.textContent = "Showing " + shown + " photo" + (shown === 1 ? "" : "s") + (cat === "all" ? "" : ": " + GALLERY_LABELS[cat]);
      });
    });

    function visible() { return items.filter(function (li) { return !li.hidden; }); }

    function show(i) {
      index = (i + list.length) % list.length;
      var li = list[index];
      var small = li.querySelector("img");
      img.classList.add("is-loading");
      img.onload = function () { img.classList.remove("is-loading"); };
      img.src = largestWebp(li);
      img.alt = small.alt;
      img.width = small.width;
      img.height = small.height;
      count.textContent = "Photo " + (index + 1) + " of " + list.length;
      tag.textContent = GALLERY_LABELS[li.getAttribute("data-cat")] || "";
      title.textContent = li.querySelector("figcaption").textContent;
      detail.textContent = li.getAttribute("data-detail") || "";
      Array.prototype.forEach.call(thumbs.children, function (t, j) {
        t.setAttribute("aria-current", j === index ? "true" : "false");
        if (j === index && t.scrollIntoView) t.scrollIntoView({ block: "nearest", inline: "center" });
      });
      var multi = list.length > 1;
      dialog.querySelector("[data-lb-prev]").hidden = !multi;
      dialog.querySelector("[data-lb-next]").hidden = !multi;
      thumbs.hidden = !multi;
    }

    function open(li, button) {
      opener = button;
      list = visible();
      thumbs.textContent = "";
      list.forEach(function (item, j) {
        var t = el("button", "lightbox-thumb");
        t.type = "button";
        t.setAttribute("aria-label", "Show photo " + (j + 1) + ": " + item.querySelector("figcaption").textContent);
        var ti = doc.createElement("img");
        ti.src = item.querySelector("source").getAttribute("srcset").split(",")[0].trim().split(/\s+/)[0];
        ti.alt = "";
        ti.width = 84;
        ti.height = 58;
        t.appendChild(ti);
        t.addEventListener("click", function () { show(j); });
        thumbs.appendChild(t);
      });
      show(list.indexOf(li));
      doc.body.classList.add("lightbox-open");
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute("open", "");
      dialog.querySelector("[data-lb-close]").focus();
    }

    function close() {
      if (dialog.close) dialog.close();
      else { dialog.removeAttribute("open"); onClosed(); }
    }
    function onClosed() {
      doc.body.classList.remove("lightbox-open");
      if (opener) opener.focus({ preventScroll: true });
    }

    dialog.addEventListener("close", onClosed);
    dialog.querySelector("[data-lb-close]").addEventListener("click", close);
    dialog.querySelector("[data-lb-prev]").addEventListener("click", function () { show(index - 1); });
    dialog.querySelector("[data-lb-next]").addEventListener("click", function () { show(index + 1); });
    dialog.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); show(index + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); show(index - 1); }
    });
    // Clicking the dark area around the photo closes the viewer.
    var justSwiped = false;
    dialog.addEventListener("click", function (e) {
      if (justSwiped) return;
      if (e.target === dialog || e.target.classList.contains("lightbox-stage") || e.target.classList.contains("lightbox-inner")) close();
    });
    // Swipe left/right on touch screens.
    var startX = null;
    var stage = dialog.querySelector(".lightbox-stage");
    stage.addEventListener("pointerdown", function (e) { startX = e.clientX; });
    stage.addEventListener("pointerup", function (e) {
      if (startX === null) return;
      var dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 50 && list.length > 1) {
        show(index + (dx < 0 ? 1 : -1));
        justSwiped = true;
        setTimeout(function () { justSwiped = false; }, 0);
      }
    });
  }
})(typeof window !== "undefined" ? window : globalThis);
