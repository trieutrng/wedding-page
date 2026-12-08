/**
 * Floating film reel — controls the hidden SoundCloud player.
 *
 * The reel turns continuously on its own and speeds up while the
 * song is playing. The SoundCloud iframe itself stays off-screen.
 */
(function () {
  const button = document.querySelector(".record-player");
  const frame = document.getElementById("soundcloud-player");
  if (!button || !frame) return;

  const hint = button.querySelector(".record-player__hint");
  const PLAY_LABEL = "Play I'm Yours";
  const PAUSE_LABEL = "Pause I'm Yours";

  let widget = null;
  let ready = false;
  let wantPlay = false;

  const setPlaying = (playing) => {
    button.classList.toggle("is-playing", playing);
    button.setAttribute("aria-pressed", String(playing));
    button.setAttribute("aria-label", playing ? PAUSE_LABEL : PLAY_LABEL);
    if (hint) hint.textContent = playing ? "pause our song" : "play our song";
  };

  const init = () => {
    if (widget || !window.SC || !window.SC.Widget) return;
    widget = SC.Widget(frame);

    widget.bind(SC.Widget.Events.READY, () => {
      ready = true;
      if (wantPlay) {
        wantPlay = false;
        widget.play();
      } else {
        widget.isPaused((paused) => setPlaying(!paused));
      }
    });
    widget.bind(SC.Widget.Events.PLAY, () => setPlaying(true));
    widget.bind(SC.Widget.Events.PAUSE, () => setPlaying(false));
    widget.bind(SC.Widget.Events.FINISH, () => setPlaying(false));
  };

  button.addEventListener("click", () => {
    if (!widget) {
      wantPlay = true;
      init();
      return;
    }

    if (!ready) {
      wantPlay = !button.classList.contains("is-playing");
      return;
    }

    if (typeof widget.toggle === "function") {
      widget.toggle();
      return;
    }

    widget.isPaused((paused) => {
      if (paused) widget.play();
      else widget.pause();
    });
  });

  if (window.SC && window.SC.Widget) {
    init();
  } else {
    // In case the SoundCloud API script is still loading.
    let tries = 0;
    const timer = setInterval(() => {
      if (window.SC && window.SC.Widget) {
        clearInterval(timer);
        init();
      } else if (++tries > 100) {
        clearInterval(timer);
      }
    }, 100);
  }

})();
