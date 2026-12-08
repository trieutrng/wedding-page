/**
 * Randomise the gallery order on every visit.
 *
 * The first gallery group is the source of truth; after shuffling
 * it, the second (aria-hidden) group is rebuilt from the same order
 * so the marquee loop stays seamless.
 */
(function () {
  const track = document.querySelector(".gallery__track");
  if (!track) return;

  const groups = track.querySelectorAll(".gallery__group");
  if (groups.length < 2) return;

  const source = groups[0];
  const cloneTarget = groups[1];
  const items = Array.from(source.children).filter((el) =>
    el.classList.contains("gallery__item")
  );
  if (!items.length) return;

  // Fisher–Yates shuffle.
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }

  // Reorder the visible group.
  items.forEach((item) => source.appendChild(item));

  // Rebuild the duplicate group so both halves match and loop cleanly.
  cloneTarget.innerHTML = "";
  items.forEach((item) => {
    const clone = item.cloneNode(true);
    clone.removeAttribute("tabindex");
    clone.removeAttribute("role");
    clone.removeAttribute("aria-label");
    cloneTarget.appendChild(clone);
  });
  cloneTarget.setAttribute("aria-hidden", "true");
})();
