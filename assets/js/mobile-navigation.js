(() => {
  document.querySelectorAll(".mobile-navigation").forEach((navigation) => {
    const summary = navigation.querySelector("summary");
    const links = navigation.querySelector(".mobile-navigation-links");
    if (!summary || !links) return;

    function closeMenu() {
      if (!navigation.open || navigation.classList.contains("is-closing")) return;
      navigation.classList.add("is-closing");
    }

    links.addEventListener("animationend", (event) => {
      if (
        event.animationName !== "mobile-menu-slide-out" ||
        !navigation.classList.contains("is-closing")
      ) {
        return;
      }

      navigation.open = false;
      navigation.classList.remove("is-closing");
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

    document.addEventListener("keydown", (event) => {
      if (navigation.open && event.key === "Escape") {
        closeMenu();
        summary.focus();
      }
    });
  });
})();
