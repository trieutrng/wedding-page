/**
 * Large photo preview.
 *
 * Polaroids open on hover or keyboard focus and pin on click/tap. The venue
 * and gallery photos open on click and stay pinned until the backdrop, image,
 * close button, or Escape key closes them. The thumbnail appears immediately,
 * then swaps to the high-resolution version once it has loaded.
 */
(function () {
  const preview = document.querySelector(".photo-preview");
  const previewImg = preview && preview.querySelector(".photo-preview__img");
  const closeButton = preview && preview.querySelector(".photo-preview__close");
  if (!preview || !previewImg) return;

  const hoverPhotos = document.querySelectorAll(".polaroid__photo[data-preview]");
  const clickPhotos = document.querySelectorAll(".reception__photo[data-preview]");
  const galleryItems = document.querySelectorAll(".gallery__item");
  const galleryKeyboardItems = document.querySelectorAll(
    ".gallery__group:first-child .gallery__item"
  );
  if (!hoverPhotos.length && !clickPhotos.length && !galleryItems.length) return;

  let current = null;
  let pinned = false;
  let returnFocus = null;
  let focusTimer = null;
  let pausedTrack = null;
  let suppressPolaroidFocus = null;

  const show = (trigger, img) => {
    if (current === trigger) return;
    current = trigger;

    // Show the thumbnail straight away so the preview never flashes empty.
    previewImg.src = img.currentSrc || img.src;
    previewImg.alt = img.alt || "";
    preview.classList.add("is-open");
    preview.setAttribute("aria-hidden", "false");

    const large = trigger.dataset.preview || img.dataset.preview;
    if (!large) return;
    const hi = new Image();
    hi.onload = () => {
      if (current === trigger) previewImg.src = large;
    };
    hi.src = large;
  };

  const hide = () => {
    if (!current) return;
    current = null;
    pinned = false;
    clearTimeout(focusTimer);
    preview.classList.remove("is-open", "is-pinned");
    preview.setAttribute("aria-hidden", "true");

    if (pausedTrack) {
      pausedTrack.classList.remove("is-paused");
      pausedTrack = null;
    }

    if (returnFocus) {
      const trigger = returnFocus;
      returnFocus = null;

      if (trigger.classList && trigger.classList.contains("polaroid")) {
        // Returning focus fires the polaroid's focus handler, which would
        // immediately reopen the hover preview. Skip that one focus event.
        suppressPolaroidFocus = trigger;
        trigger.focus({ preventScroll: true });
        setTimeout(() => {
          if (suppressPolaroidFocus === trigger) suppressPolaroidFocus = null;
        }, 500);
      } else {
        trigger.focus({ preventScroll: true });
      }
    }
  };

  const openPinned = (trigger, img, restoreFocus = true) => {
    if (pinned && current === trigger) {
      hide();
      return;
    }

    const gallery = trigger.closest(".gallery");
    const track = gallery ? gallery.querySelector(".gallery__track") : null;
    if (track) {
      track.classList.add("is-paused");
      pausedTrack = track;
    }

    returnFocus = restoreFocus ? trigger : null;
    show(trigger, img);
    pinned = true;
    preview.classList.add("is-pinned");

    if (closeButton) {
      clearTimeout(focusTimer);
      // Wait for the overlay and close button to become visible.
      focusTimer = setTimeout(() => {
        if (pinned && current === trigger) {
          closeButton.focus({ preventScroll: true });
        }
      }, 250);
    }
  };

  hoverPhotos.forEach((img) => {
    const figure = img.closest(".polaroid");
    if (!figure) return;

    figure.classList.add("is-zoomable");
    figure.tabIndex = 0;
    figure.setAttribute("role", "button");
    figure.setAttribute(
      "aria-label",
      img.alt ? `View larger photo: ${img.alt}` : "View photo larger"
    );

    figure.addEventListener("mouseenter", () => {
      if (!pinned) show(figure, img);
    });
    figure.addEventListener("mouseleave", () => {
      // Keep it open when the figure has keyboard focus.
      if (!pinned && document.activeElement !== figure) hide();
    });
    figure.addEventListener("focus", () => {
      if (suppressPolaroidFocus === figure) {
        suppressPolaroidFocus = null;
        return;
      }
      if (!pinned) show(figure, img);
    });
    figure.addEventListener("blur", () => {
      if (!pinned) hide();
    });

    // Taps/clicks pin the preview so it can be closed with the × or by
    // tapping outside. Restore focus only for keyboard activation.
    figure.addEventListener("click", (event) => {
      openPinned(figure, img, event.detail === 0);
    });
    figure.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
      event.preventDefault();
      openPinned(figure, img, true);
    });
  });

  clickPhotos.forEach((trigger) => {
    const img = trigger.querySelector("img");
    if (!img) return;

    trigger.addEventListener("click", () => openPinned(trigger, img));
  });

  // Every visible gallery tile opens the preview, including the duplicate
  // half used for the seamless loop. Only the first half is focusable.
  galleryItems.forEach((item) => {
    const img = item.querySelector("img");
    if (!img) return;

    item.addEventListener("click", (event) => {
      // Restore focus only for keyboard activation; a pointer click should
      // let the gallery resume as soon as the preview closes.
      openPinned(item, img, event.detail === 0 && item.tabIndex === 0);
    });
  });

  galleryKeyboardItems.forEach((item) => {
    const img = item.querySelector("img");
    if (!img) return;

    item.tabIndex = 0;
    item.setAttribute("role", "button");
    item.setAttribute(
      "aria-label",
      img.alt ? `View larger photo: ${img.alt}` : "View photo larger"
    );

    item.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
      event.preventDefault();
      openPinned(item, img, true);
    });
  });

  preview.addEventListener("click", (event) => {
    if (!pinned) return;
    if (event.target === preview || event.target === previewImg || event.target === closeButton) {
      hide();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !current) return;
    hide();
  });
})();
