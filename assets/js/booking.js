// Preserve the native anchors for modified clicks, script failures and no JS.
(() => {
  const links = document.querySelectorAll("[data-booking]");
  const campaign = window.emberAnalytics?.campaign || {};
  for (const link of links) {
    const url = new URL(link.href);
    for (const [key, value] of Object.entries(campaign))
      url.searchParams.set(key, value);
    link.href = url.href;
  }

  // Load Cal only when the visitor reaches scheduling.
  function initialize() {
    (function (C, A, L) {
      const p = (a, ar) => a.q.push(ar);
      const d = C.document;
      C.Cal =
        C.Cal ||
        function () {
          const cal = C.Cal;
          const ar = arguments;
          if (!cal.loaded) {
            cal.ns = {};
            cal.q = cal.q || [];
            const script = d.createElement("script");
            script.src = A;
            d.head.appendChild(script);
            cal.loaded = true;
          }
          if (ar[0] === L) {
            const api = function () {
              p(api, arguments);
            };
            const namespace = ar[1];
            api.q = api.q || [];
            if (typeof namespace === "string") {
              cal.ns[namespace] = cal.ns[namespace] || api;
              p(cal.ns[namespace], ar);
              p(cal, ["initNamespace", namespace]);
            } else p(cal, ar);
            return;
          }
          p(cal, ar);
        };
    })(window, "https://app.cal.com/embed/embed.js", "init");
    Cal("init", "studioember", { origin: "https://app.cal.com" });
    Cal.config = Cal.config || {};
    Cal.config.forwardQueryParams = false;
    // Count only successful new embedded bookings as leads, never button clicks.
    // Booking identifiers are used locally for deduplication, not sent to GA.
    const recordedBookings = new Set();
    Cal.ns.studioember("on", {
      action: "bookingSuccessfulV2",
      callback: (event) => {
        const uid = event?.detail?.data?.uid;
        if (typeof uid !== "string" || !uid || recordedBookings.has(uid))
          return;
        recordedBookings.add(uid);
        window.emberAnalytics?.bookingComplete?.();
      },
    });
  }

  const calendar = document.querySelector("#booking");
  const mount = calendar.querySelector("#my-cal-inline-studioember");
  const fallback = calendar.querySelector("[data-fallback]");
  const direct = new URL(links[0].href);
  let initialized = false;
  let previousProject;

  function showCalendar(branch, choice) {
    const project = choice
      ? [branch.textContent.trim(), choice.textContent.trim()]
          .join(" — ")
          .replace(/\s+/g, " ")
      : "";
    calendar.querySelector("h2").textContent =
      choice?.dataset.heading || "Let’s talk about your business.";
    calendar.querySelector(".advice").textContent =
      choice?.dataset.advice ||
      "Bring a question, an idea or a task that takes too long. We’ll talk through how it works today and where I can help.";
    const summary = calendar.querySelector(".answers");
    summary.hidden = !project;
    summary.textContent = "Included with your booking — " + project;
    if (project === previousProject && mount.childElementCount) return;
    previousProject = project;
    mount.replaceChildren();
    const url = new URL(direct);
    if (project) url.searchParams.set("project", project);
    fallback.href = url.href;
    if (!initialized) {
      initialize();
      initialized = true;
    }
    Cal.ns.studioember("inline", {
      elementOrSelector: "#my-cal-inline-studioember",
      calLink: direct.pathname.slice(1),
      config: {
        layout: "month_view",
        useSlotsViewOnSmallScreen: "true",
        ...campaign,
        ...(project ? { project } : {}),
      },
    });
    Cal.ns.studioember("ui", {
      hideEventTypeDetails: false,
      layout: "month_view",
    });
  }

  const content = document.querySelector("#page-content");
  const panel = document.querySelector("#questions");
  const branches = document.querySelectorAll("[data-branch]");
  const groups = document.querySelectorAll(".followup");
  let previousState;

  function render(state, focus = true, returnFocus) {
    previousState = state;
    const group = groups[state?.branch];
    const choice = group?.querySelectorAll("button")[state?.choice];
    const booking = !!choice || state?.direct === true;
    content.hidden = booking;
    calendar.hidden = !booking;
    let target;
    if (!booking) mount.replaceChildren();
    if (booking) {
      showCalendar(branches[state.branch], choice);
      target = calendar.querySelector("h2");
    } else if (panel) {
      panel.hidden = false;
      panel.querySelector("#branches").hidden = !!group;
      panel.querySelector(".back").hidden = !group;
      panel.querySelector("#step").textContent = group ? "02 / 02" : "01 / 02";
      for (const item of groups) item.hidden = item !== group;
      target = panel.querySelector("h2");
      target.textContent = group?.dataset.question || "What brings you here?";
    }
    if (focus) {
      const destination =
        returnFocus && !returnFocus.closest("[hidden]") ? returnFocus : target;
      destination?.focus({ preventScroll: true });
      if (destination?.closest("#questions"))
        destination.scrollIntoView({ block: "nearest" });
      else window.scrollTo(0, 0);
    }
  }

  // History stores only option indices. Never read the project summary from the URL.
  function advance(state) {
    state.parentKey = window.navigation?.currentEntry?.key;
    history.pushState(state, "");
    render(state);
  }
  branches.forEach((branch, index) => {
    branch.addEventListener("click", () => advance({ branch: index }));
    groups[index].querySelectorAll("button").forEach((button, choice) => {
      button.addEventListener("click", () =>
        advance({ branch: index, choice }),
      );
    });
  });
  for (const link of links) {
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      event.preventDefault();
      if (!calendar.hidden) {
        calendar.querySelector("h3").focus();
        return;
      }
      advance({ direct: true, branch: previousState?.branch });
    });
  }
  document.querySelectorAll(".back").forEach((button) =>
    button.addEventListener("click", () => {
      // Cal can add its own history entries when a date or time is selected.
      // Target the last top-level step even after those iframe navigations.
      if (
        previousState?.parentKey &&
        window.navigation
          ?.entries()
          .some((entry) => entry.key === previousState.parentKey)
      ) {
        window.navigation.traverseTo(previousState.parentKey);
      } else if (!calendar.hidden) {
        const state =
          previousState?.branch == null
            ? null
            : { branch: previousState.branch };
        history.replaceState(state, "");
        restore(state);
      } else history.back();
    }),
  );
  function restore(state) {
    const selected = previousState;
    const returnFocus = selected?.direct
      ? links[0]
      : groups[selected?.branch]?.querySelectorAll("button")[
          selected?.choice
        ] || branches[selected?.branch];
    render(state, true, returnFocus);
  }
  window.addEventListener("popstate", (event) => restore(event.state));
  render(history.state, false);
})();
