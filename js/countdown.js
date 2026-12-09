/**
 * Wedding countdown.
 *
 * The date itself is rendered in the HTML, so it remains visible without
 * JavaScript. This script fills and updates the days/hours/minutes/seconds
 * tiles until 23 January 2027.
 */
(function () {
  const countdown = document.querySelector("#countdown");
  if (!countdown) return;

  const WEDDING = new Date(2027, 0, 23, 0, 0, 0); // 23 January 2027, local midnight
  const values = {
    days: countdown.querySelector('[data-countdown="days"]'),
    hours: countdown.querySelector('[data-countdown="hours"]'),
    minutes: countdown.querySelector('[data-countdown="minutes"]'),
    seconds: countdown.querySelector('[data-countdown="seconds"]'),
  };

  if (Object.values(values).some((element) => !element)) return;

  const pad = (value) => String(value).padStart(2, "0");
  let timer = null;

  const tick = () => {
    const remaining = WEDDING.getTime() - Date.now();

    if (remaining <= 0) {
      values.days.textContent = "00";
      values.hours.textContent = "00";
      values.minutes.textContent = "00";
      values.seconds.textContent = "00";
      countdown.classList.add("is-complete");
      countdown.hidden = false;
      if (timer) clearInterval(timer);
      return;
    }

    const totalSeconds = Math.floor(remaining / 1000);
    values.days.textContent = pad(Math.floor(totalSeconds / 86400));
    values.hours.textContent = pad(Math.floor((totalSeconds % 86400) / 3600));
    values.minutes.textContent = pad(Math.floor((totalSeconds % 3600) / 60));
    values.seconds.textContent = pad(totalSeconds % 60);
    countdown.hidden = false;
  };

  tick();
  timer = setInterval(tick, 1000);
})();
