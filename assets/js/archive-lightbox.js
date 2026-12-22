(() => {
  const dialog = document.querySelector("[data-lightbox]");
  if (!dialog) return;

  const image = dialog.querySelector("[data-lightbox-image]");
  const caption = dialog.querySelector("[data-lightbox-caption]");
  const counter = dialog.querySelector("[data-lightbox-counter]");
  const driveLink = dialog.querySelector("[data-lightbox-drive]");
  const status = dialog.querySelector("[data-lightbox-status]");
  const previousButton = dialog.querySelector("[data-lightbox-previous]");
  const nextButton = dialog.querySelector("[data-lightbox-next]");
  const fullscreenButton = dialog.querySelector("[data-lightbox-fullscreen]");
  let currentItems = [];
  let currentIndex = -1;
  let touchStart = null;

  function getPhotoDetails(item) {
    const button = item.matches(".drive-photo-button") ? item : item.querySelector(".drive-photo-button");
    const photo = button || item;
    const photoImage = photo.querySelector("img");
    if (!photoImage) return null;

    const fileId = photo.dataset.fileId;
    const driveUrl =
      photo.dataset.driveUrl ||
      (fileId
        ? `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`
        : photoImage.src);

    return {
      src: fileId
        ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w2000`
        : photoImage.src,
      alt: photoImage.alt,
      caption: item.closest(".drive-photo")?.querySelector("figcaption")?.textContent || photoImage.alt,
      driveUrl,
    };
  }

  function updateFullscreenButton() {
    const isFullscreen = document.fullscreenElement === dialog || dialog.classList.contains("is-fullscreen");
    fullscreenButton.setAttribute("aria-pressed", String(isFullscreen));
    fullscreenButton.textContent = isFullscreen ? "Exit fullscreen" : "Fullscreen";
  }

  function showPhoto(index) {
    if (index < 0 || index >= currentItems.length) return;
    const details = getPhotoDetails(currentItems[index]);
    if (!details) return;

    currentIndex = index;
    image.src = details.src;
    image.alt = details.alt;
    caption.textContent = details.caption;
    counter.textContent = `${index + 1} of ${currentItems.length}`;
    driveLink.href = details.driveUrl;
    previousButton.disabled = index === 0;
    nextButton.disabled = index === currentItems.length - 1;
  }

  function openPhoto(item) {
    const gallery = item.closest(".drive-gallery");
    if (!gallery) return;

    currentItems = Array.from(gallery.querySelectorAll(".drive-photo")).filter((figure) =>
      figure.querySelector("img"),
    );
    const index = currentItems.findIndex(
      (figure) => figure === item || figure.querySelector(".drive-photo-button") === item,
    );
    if (index < 0) return;

    showPhoto(index);
    status.textContent = "";
    dialog.showModal();
  }

  function closeFullscreen() {
    dialog.classList.remove("is-fullscreen");
    if (document.fullscreenElement === dialog) {
      document.exitFullscreen().catch(() => {
        status.textContent = "Could not exit fullscreen. Use Escape to leave fullscreen.";
      });
    }
  }

  document.addEventListener("click", (event) => {
    const item = event.target.closest(".drive-photo-button, .drive-photo");
    if (!item || !item.closest(".drive-gallery")) return;
    event.preventDefault();
    openPhoto(item);
  });

  previousButton.addEventListener("click", () => showPhoto(currentIndex - 1));
  nextButton.addEventListener("click", () => showPhoto(currentIndex + 1));
  dialog.querySelector("[data-lightbox-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  fullscreenButton.addEventListener("click", () => {
    status.textContent = "";
    if (document.fullscreenElement === dialog || dialog.classList.contains("is-fullscreen")) {
      closeFullscreen();
      updateFullscreenButton();
      return;
    }

    if (typeof dialog.requestFullscreen !== "function") {
      dialog.classList.add("is-fullscreen");
      status.textContent = "Fullscreen is unavailable in this browser; expanded viewer enabled instead.";
      updateFullscreenButton();
      return;
    }

    dialog.requestFullscreen().catch(() => {
      dialog.classList.add("is-fullscreen");
      status.textContent = "Fullscreen is unavailable; expanded viewer enabled instead.";
      updateFullscreenButton();
    });
  });

  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" && currentIndex > 0) {
      event.preventDefault();
      showPhoto(currentIndex - 1);
    } else if (event.key === "ArrowRight" && currentIndex < currentItems.length - 1) {
      event.preventDefault();
      showPhoto(currentIndex + 1);
    }
  });

  image.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") {
      touchStart = { x: event.clientX, y: event.clientY };
    }
  });
  dialog.addEventListener("pointerup", (event) => {
    if (!touchStart || event.pointerType !== "touch") return;
    const deltaX = event.clientX - touchStart.x;
    const deltaY = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(deltaX) < 50 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.25) return;
    showPhoto(currentIndex + (deltaX < 0 ? 1 : -1));
  });
  dialog.addEventListener("pointercancel", () => {
    touchStart = null;
  });

  document.addEventListener("fullscreenchange", updateFullscreenButton);
  dialog.addEventListener("close", () => {
    closeFullscreen();
    image.removeAttribute("src");
    image.alt = "";
    caption.textContent = "";
    counter.textContent = "";
    status.textContent = "";
    currentItems = [];
    currentIndex = -1;
    touchStart = null;
  });
})();
