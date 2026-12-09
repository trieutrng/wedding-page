/**
 * Rolling wishes.
 *
 * GET  /api/wishes returns { wishes: [...] }.
 * POST /api/wishes accepts { name, side, message, website } and returns
 * { wish: {...} } (or { wish: null } when the honeypot is filled).
 *
 * Fewer than 10 wishes: one left-moving lane.
 * 10 or more: two lanes, split alternately, rolling in opposite directions.
 *
 * Production storage is Cloudflare KV (see functions/api/wishes.js);
 * locally, server.mjs writes the same JSON to .local/wishes.json.
 */
(function () {
  const lanes = document.querySelector("#wishes-lanes");
  const laneOne = document.querySelector(".wishes__lane");
  const laneTwo = document.querySelector("#wishes-lane-2");
  const section = document.querySelector(".wishes");
  const statusEl = document.querySelector("#wishes-status");
  const openButton = document.querySelector("#open-wish-form");
  const formDialog = document.querySelector("#wish-form-dialog");
  const form = document.querySelector("#wish-form");
  const nameInput = document.querySelector("#wish-name");
  const messageInput = document.querySelector("#wish-message");
  const countEl = document.querySelector("#wish-charcount");
  const errorEl = document.querySelector("#wish-form-error");
  const submitButton = document.querySelector("#wish-submit");
  const turnstileBox = document.querySelector("#wish-turnstile");
  const verifyNote = document.querySelector("#wish-verify-note");
  const viewDialog = document.querySelector("#wish-view-dialog");
  const viewMessage = document.querySelector("#wish-view-message");
  const viewFrom = document.querySelector("#wish-view-from");
  const viewSide = document.querySelector("#wish-view-side");

  if (!lanes || !laneOne || !laneTwo || !statusEl || !formDialog || !viewDialog || !form) {
    return;
  }

  const MAX_MESSAGE = 500;
  const TWO_LANE_MIN = 10;
  const SCROLL_SPEED = 45; // pixels per second

  const NOTE_TINTS = [
    { bg: "#f6e7e4", tape: "#d8a9ad" },
    { bg: "#eef0df", tape: "#b7c09a" },
    { bg: "#e4eef0", tape: "#a7c0c8" },
    { bg: "#f5ecd9", tape: "#d6bd8e" },
    { bg: "#efe7f0", tape: "#c6b1ca" },
    { bg: "#fbf5e8", tape: "#d9c7a3" },
  ];
  const TILTS = [-1.5, 1, -0.8, 1.6, -1.2, 0.8];

  let wishes = [];
  let submitting = false;
  let loadingStarted = false;
  let statusTimer = null;
  let resizeTimer = null;
  let lastWidth = window.innerWidth;

  const turnstile = {
    enabled: false,
    siteKey: "",
    widgetId: null,
    token: "",
    scriptPromise: null,
  };

  // Used to decide whether focus should return to a wish note after closing
  // the reading dialog. Pointer/touch closes should release focus so the
  // lanes start moving again; keyboard closes keep focus for navigation.
  let lastInputWasKeyboard = false;

  document.addEventListener(
    "keydown",
    (event) => {
      if (
        event.key === "Tab" ||
        event.key === "Enter" ||
        event.key === " " ||
        event.key === "Spacebar" ||
        event.key === "Escape"
      ) {
        lastInputWasKeyboard = true;
      }
    },
    true
  );

  document.addEventListener(
    "pointerdown",
    () => {
      lastInputWasKeyboard = false;
    },
    true
  );

  function setStatus(message, tone) {
    clearTimeout(statusTimer);
    statusEl.textContent = message;
    statusEl.classList.toggle("is-error", tone === "error");
    statusEl.classList.toggle("is-success", tone === "success");
  }

  function countMessage() {
    const count = wishes.length;
    if (count === 0) return "no wishes yet — yours could be the first.";
    return count === 1 ? "1 wish so far." : `${count} wishes so far.`;
  }

  function showCount() {
    setStatus(countMessage());
  }

  function updateCounter() {
    if (!countEl || !messageInput) return;
    countEl.textContent = `${messageInput.value.length} / ${MAX_MESSAGE}`;
  }

  function updateSubmitAvailability() {
    if (!submitButton) return;
    submitButton.disabled =
      submitting || (turnstile.enabled && !turnstile.token);
  }

  function loadTurnstileScript() {
    if (window.turnstile) return Promise.resolve();
    if (turnstile.scriptPromise) return turnstile.scriptPromise;

    turnstile.scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        turnstile.scriptPromise = null;
        reject(new Error("Turnstile failed to load"));
      };
      document.head.appendChild(script);
    });

    return turnstile.scriptPromise;
  }

  async function ensureTurnstile(reset = false) {
    if (!turnstile.enabled || !turnstileBox || !formDialog.open) return;

    try {
      await loadTurnstileScript();
    } catch {
      showError(
        "Verification could not load. Please disable content blockers and refresh the page."
      );
      return;
    }

    if (!window.turnstile) {
      showError(
        "Verification could not load. Please disable content blockers and refresh the page."
      );
      return;
    }

    if (turnstile.widgetId !== null) {
      if (reset) {
        turnstile.token = "";
        window.turnstile.reset(turnstile.widgetId);
        updateSubmitAvailability();
      }
      return;
    }

    turnstile.token = "";
    turnstile.widgetId = window.turnstile.render(turnstileBox, {
      sitekey: turnstile.siteKey,
      theme: "light",
      callback: (token) => {
        turnstile.token = token;
        updateSubmitAvailability();
      },
      "expired-callback": () => {
        turnstile.token = "";
        updateSubmitAvailability();
      },
      "timeout-callback": () => {
        turnstile.token = "";
        updateSubmitAvailability();
      },
      "error-callback": () => {
        turnstile.token = "";
        updateSubmitAvailability();
        showError("Verification could not complete. Please try again.");
      },
    });
    updateSubmitAvailability();
  }

  async function loadTurnstileConfig() {
    try {
      const response = await fetch("/api/config", {
        headers: { accept: "application/json" },
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = await response.json();
      if (!data || !data.turnstileSiteKey) return;

      turnstile.enabled = true;
      turnstile.siteKey = data.turnstileSiteKey;
      if (verifyNote) verifyNote.hidden = false;
      updateSubmitAvailability();
      if (formDialog.open) ensureTurnstile();
    } catch {
      /* The API will still apply its own server-side checks. */
    }
  }

  function resetTurnstile() {
    turnstile.token = "";
    if (turnstile.widgetId !== null && window.turnstile) {
      window.turnstile.reset(turnstile.widgetId);
    }
    updateSubmitAvailability();
  }

  function createNote(wish, index, interactive) {
    const tint = NOTE_TINTS[index % NOTE_TINTS.length];
    const note = document.createElement("button");
    note.type = "button";
    note.className = "wish-note";
    note.style.setProperty("--note-bg", tint.bg);
    note.style.setProperty("--note-tape", tint.tape);
    note.style.setProperty("--tilt", `${TILTS[index % TILTS.length]}deg`);
    note.setAttribute("aria-haspopup", "dialog");
    note.setAttribute("aria-controls", "wish-view-dialog");

    if (!interactive) {
      note.tabIndex = -1;
      note.setAttribute("aria-hidden", "true");
    } else {
      note.setAttribute("aria-label", `Read wish from ${wish.name || "a friend"}`);
    }

    const quote = document.createElement("span");
    quote.className = "wish-note__quote";
    quote.setAttribute("aria-hidden", "true");
    quote.textContent = "“";

    const message = document.createElement("span");
    message.className = "wish-note__message";
    message.textContent = wish.message || "";

    const from = document.createElement("span");
    from.className = "wish-note__from";
    from.textContent = `— ${wish.name || "a friend"}`;

    const side = document.createElement("span");
    side.className = "wish-note__side";
    side.textContent =
      wish.side === "bride" ? "friend of the bride" : "friend of the groom";

    note.append(quote, message, from, side);
    note.addEventListener("click", () => openWish(wish));
    return note;
  }

  function fillGroup(group, items, interactive) {
    items.forEach(({ wish, index }) => group.appendChild(createNote(wish, index, interactive)));
  }

  function buildLane(lane, items) {
    const track = lane.querySelector(".wishes__track");
    if (!track) return;
    if (!items.length) {
      track.replaceChildren();
      return;
    }

    const groupA = document.createElement("div");
    groupA.className = "wishes__group";
    fillGroup(groupA, items, true);
    track.replaceChildren(groupA);

    // A marquee needs one full group at least as wide as the viewport,
    // otherwise a gap appears at the end of the loop.
    const laneWidth = lane.clientWidth;
    let sets = 1;
    while (groupA.getBoundingClientRect().width < laneWidth && sets < 20) {
      fillGroup(groupA, items, false);
      sets += 1;
    }

    // The second half of the loop. It is visual only, so it is hidden
    // from assistive technology and kept out of the tab order.
    const groupB = document.createElement("div");
    groupB.className = "wishes__group";
    groupB.setAttribute("aria-hidden", "true");
    for (let i = 0; i < sets; i++) {
      fillGroup(groupB, items, false);
    }
    track.appendChild(groupB);

    const groupWidth = groupA.getBoundingClientRect().width;
    const duration = Math.min(240, Math.max(28, groupWidth / SCROLL_SPEED));

    track.classList.remove("is-paused");
    track.style.animation = "none";
    void track.offsetWidth;
    track.style.animation = "";
    track.style.animationDuration = `${duration.toFixed(1)}s`;
  }

  function renderLanes() {
    const count = wishes.length;
    if (count === 0) {
      lanes.hidden = true;
      laneTwo.hidden = true;
      buildLane(laneOne, []);
      buildLane(laneTwo, []);
      return;
    }

    lanes.hidden = false;
    const twoLanes = count >= TWO_LANE_MIN;
    laneTwo.hidden = !twoLanes;

    const items = wishes.map((wish, index) => ({ wish, index }));

    if (twoLanes) {
      buildLane(
        laneOne,
        items.filter((_, index) => index % 2 === 0)
      );
      buildLane(
        laneTwo,
        items.filter((_, index) => index % 2 === 1)
      );
    } else {
      buildLane(laneOne, items);
      buildLane(laneTwo, []);
    }

    syncDialogState();
  }

  function openWish(wish) {
    viewMessage.textContent = wish.message || "";
    viewFrom.textContent = `— ${wish.name || "a friend"}`;
    viewSide.textContent =
      wish.side === "bride" ? "friend of the bride" : "friend of the groom";
    viewDialog.showModal();
    syncDialogState();
    const close = viewDialog.querySelector(".wish-dialog__close");
    if (close) close.focus({ preventScroll: true });
  }

  function syncDialogState() {
    const open = document.querySelector("dialog[open]") !== null;
    document.body.classList.toggle("has-dialog", open);
    document.querySelectorAll(".wishes__track").forEach((track) => {
      track.classList.toggle("is-paused", open);
    });
  }

  function clearError() {
    if (!errorEl) return;
    errorEl.hidden = true;
    errorEl.textContent = "";
  }

  function showError(message) {
    if (!errorEl) return;
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  async function loadWishes() {
    if (loadingStarted) return;
    loadingStarted = true;
    setStatus("gathering the wishes…");
    try {
      const response = await fetch("/api/wishes", {
        headers: { accept: "application/json" },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("bad response");
      const data = await response.json();
      wishes = Array.isArray(data.wishes) ? data.wishes : [];
      renderLanes();
      showCount();
      updateCounter();
    } catch {
      wishes = [];
      renderLanes();
      setStatus("The wish table couldn’t be reached. Please try again in a moment.", "error");
    }
  }

  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => {
      const dialog = button.closest("dialog");
      if (dialog) dialog.close();
    });
  });

  [formDialog, viewDialog].forEach((dialog) => {
    dialog.addEventListener("close", () => {
      if (dialog === formDialog) {
        turnstile.token = "";
        updateSubmitAvailability();
      }

      if (dialog === viewDialog && !lastInputWasKeyboard) {
        // The native dialog restores focus to the tapped wish. On touch
        // devices that keeps :focus-within active, which pauses the lane
        // indefinitely. Release it for pointer/touch users.
        window.setTimeout(() => {
          const active = document.activeElement;
          if (active && active.classList.contains("wish-note")) {
            active.blur();
          }
        }, 0);
      }

      syncDialogState();
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });

  if (openButton) {
    openButton.addEventListener("click", () => {
      form.reset();
      updateCounter();
      clearError();
      formDialog.showModal();
      syncDialogState();
      updateSubmitAvailability();
      void ensureTurnstile(true);
      requestAnimationFrame(() => {
        if (nameInput) nameInput.focus({ preventScroll: true });
      });
    });
  }

  if (messageInput) {
    messageInput.addEventListener("input", updateCounter);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!form.reportValidity()) return;
    if (turnstile.enabled && !turnstile.token) {
      showError("Please complete the verification and try again.");
      return;
    }

    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") || ""),
      side: String(data.get("side") || ""),
      message: String(data.get("message") || ""),
      website: String(data.get("website") || ""),
      turnstileToken: turnstile.enabled ? turnstile.token : "",
    };

    submitting = true;
    clearError();
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "sending…";
    }

    try {
      const response = await fetch("/api/wishes", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      let body = null;
      try {
        body = await response.json();
      } catch {
        /* The status code still tells us whether it worked. */
      }

      if (!response.ok) {
        throw new Error(
          (body && body.error) || "Your wish could not be saved. Please try again."
        );
      }

      if (body && body.wish) {
        wishes.unshift(body.wish);
        renderLanes();
      }

      form.reset();
      updateCounter();
      formDialog.close();
      setStatus("Your wish has been added. Thank you!", "success");
      statusTimer = setTimeout(showCount, 6000);
    } catch (error) {
      resetTurnstile();
      showError(
        error && error.message
          ? error.message
          : "Your wish could not be saved. Please try again."
      );
    } finally {
      submitting = false;
      if (submitButton) {
        submitButton.textContent = "send wish";
        updateSubmitAvailability();
      }
    }
  });

  loadTurnstileConfig();

  window.addEventListener("resize", () => {
    if (Math.abs(window.innerWidth - lastWidth) < 40) return;
    lastWidth = window.innerWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (wishes.length) renderLanes();
    }, 250);
  });

  // Fetch only when the section is approaching the viewport, so visitors
  // who never scroll this far do not spend a KV read.
  if (section && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        loadWishes();
      },
      { rootMargin: "400px 0px" }
    );
    observer.observe(section);
  } else {
    loadWishes();
  }
})();
