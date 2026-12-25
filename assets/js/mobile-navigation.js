(() => {
  document.querySelectorAll(".mobile-navigation").forEach((navigation) => {
    const summary = navigation.querySelector("summary");
    const links = navigation.querySelector(".mobile-navigation-links");
    if (!summary || !links) return;

    const desktopQuery = window.matchMedia("(min-width: 901px)");

    function resetMenu() {
      navigation.open = false;
      navigation.classList.remove("is-closing");
    }

    function closeMenu() {
      if (!navigation.open || navigation.classList.contains("is-closing")) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        resetMenu();
        return;
      }
      navigation.classList.add("is-closing");
    }

    desktopQuery.addEventListener("change", (event) => {
      if (event.matches) resetMenu();
    });

    let touchStart = null;

    links.addEventListener("animationend", (event) => {
      if (
        event.animationName !== "mobile-menu-slide-out" ||
        !navigation.classList.contains("is-closing")
      ) {
        return;
      }

      resetMenu();
    });

    summary.addEventListener("click", (event) => {
      event.preventDefault();
      if (navigation.classList.contains("is-closing")) {
        navigation.classList.remove("is-closing");
      } else if (navigation.open) {
        closeMenu();
      } else {
        navigation.open = true;
      }
    });

    document.addEventListener("click", (event) => {
      if (navigation.open && !navigation.contains(event.target)) {
        closeMenu();
      }
    });

    document.addEventListener("touchstart", (event) => {
      if (!navigation.open || event.touches.length !== 1) {
        touchStart = null;
        return;
      }

      const touch = event.touches[0];
      touchStart = { x: touch.clientX, y: touch.clientY, target: event.target };
    }, { passive: true });

    document.addEventListener("touchend", (event) => {
      if (!touchStart || !navigation.open || event.changedTouches.length !== 1) {
        touchStart = null;
        return;
      }

      const start = touchStart;
      const touch = event.changedTouches[0];
      touchStart = null;
      if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) < 50) return;

      const endTarget = document.elementFromPoint(touch.clientX, touch.clientY);
      if (!navigation.contains(start.target) || !navigation.contains(endTarget)) {
        closeMenu();
      }
    }, { passive: true });

    document.addEventListener("touchcancel", () => {
      touchStart = null;
    });

    document.addEventListener("keydown", (event) => {
      if (navigation.open && event.key === "Escape") {
        closeMenu();
        summary.focus();
      }
    });
  });
})();
