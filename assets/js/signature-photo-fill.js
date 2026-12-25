(() => {
  const desktopQuery = window.matchMedia(
    "(min-width: 901px) and (hover: hover) and (pointer: fine)",
  );
  const logos = Array.from(document.querySelectorAll("#sidebar .logo")).filter(
    (logo) => logo.querySelector(".sidebar-signature"),
  );
  if (!logos.length) return;

  let maskReady = false;
  let hoveredContext = null;

  function syncSignaturePosition(logo) {
    const signature = logo.querySelector(".sidebar-signature");
    if (!signature) return;

    const logoBounds = logo.getBoundingClientRect();
    const signatureBounds = signature.getBoundingClientRect();
    if (!signatureBounds.width || !signatureBounds.height) return;

    logo.style.setProperty(
      "--signature-photo-center-x",
      `${signatureBounds.left - logoBounds.left + signatureBounds.width / 2}px`,
    );
    logo.style.setProperty(
      "--signature-photo-center-y",
      `${signatureBounds.top - logoBounds.top + signatureBounds.height / 2}px`,
    );
    logo.style.setProperty("--signature-photo-width", `${signatureBounds.width}px`);
    logo.style.setProperty("--signature-photo-height", `${signatureBounds.height}px`);
  }

  function syncAllSignaturePositions() {
    logos.forEach(syncSignaturePosition);
  }

  function showPhoto(context) {
    if (!context || !context.photo) return;
    hoveredContext = context;
    if (!desktopQuery.matches || !maskReady) return;

    const source = context.photo.currentSrc || context.photo.src;
    if (!source) return;

    logos.forEach((logo) => {
      logo.style.setProperty("--signature-photo", `url("${source}")`);
      logo.classList.add("has-signature-photo");
    });
  }

  function clearPhoto() {
    hoveredContext = null;
    logos.forEach((logo) => logo.classList.remove("has-signature-photo"));
  }

  function getPhotoContext(target) {
    if (!(target instanceof Element)) return null;
    if (target.closest('[data-signature-photo-fill="disabled"]')) return null;

    const galleryItem = target.closest(".gallery-item");
    if (galleryItem) {
      return { photo: galleryItem.querySelector("img"), owner: galleryItem };
    }

    const projectCard = target.closest(".project-card");
    if (projectCard) {
      const cover = projectCard.querySelector(":scope > img:not(.project-card-backdrop)");
      if (cover) return { photo: cover, owner: projectCard };
    }

    const drivePhoto = target.closest(".drive-photo");
    if (drivePhoto) {
      const photo = drivePhoto.querySelector("img");
      if (photo) return { photo, owner: drivePhoto };
    }

    const image = target.closest("img:not(.sidebar-signature):not(.project-card-backdrop)");
    if (image && !image.closest("#sidebar")) {
      const slideshow = image.closest(".hero-slideshow");
      return {
        photo: image,
        owner: slideshow?.closest(".hero") || slideshow || image,
      };
    }

    const hero = target.closest(".hero");
    if (hero && !target.closest(".hero-content")) {
      return {
        photo: hero.querySelector(".hero-slideshow .slide.active"),
        owner: hero,
      };
    }

    const contactContent = target.closest(".contact-content");
    const slideshow = document.querySelector(".hero-slideshow");
    if (contactContent && !target.closest(".contact-box") && slideshow) {
      return {
        photo: slideshow.querySelector(".slide.active"),
        owner: contactContent,
      };
    }

    return null;
  }

  document.addEventListener("pointerover", (event) => {
    const context = getPhotoContext(event.target);
    if (!context) return;
    if (
      event.relatedTarget instanceof Node &&
      context.owner.contains(event.relatedTarget)
    ) {
      return;
    }
    showPhoto(context);
  });

  document.addEventListener("pointerout", (event) => {
    const context = getPhotoContext(event.target);
    if (!context || context.owner !== hoveredContext?.owner) return;
    if (
      event.relatedTarget instanceof Node &&
      context.owner.contains(event.relatedTarget)
    ) {
      return;
    }
    clearPhoto();
  });

  const slideshow = document.querySelector(".hero-slideshow");
  if (slideshow) {
    const slideshowOwner =
      slideshow.closest(".hero") || document.querySelector(".contact-content");
    if (slideshowOwner) {
      const observer = new MutationObserver(() => {
        if (hoveredContext?.owner !== slideshowOwner) return;
        const photo = slideshow.querySelector(".slide.active");
        if (photo) showPhoto({ photo, owner: slideshowOwner });
      });
      observer.observe(slideshow, {
        attributes: true,
        attributeFilter: ["class"],
        subtree: true,
      });
    }
  }

  logos.forEach((logo) => {
    const signature = logo.querySelector(".sidebar-signature");
    syncSignaturePosition(logo);
    signature?.addEventListener("load", () => syncSignaturePosition(logo));
  });
  window.addEventListener("resize", syncAllSignaturePositions);

  desktopQuery.addEventListener("change", (event) => {
    if (!event.matches) {
      clearPhoto();
    } else if (hoveredContext) {
      showPhoto(hoveredContext);
    }
  });

  fetch("/assets/images/signature.svg")
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Signature SVG request failed with status ${response.status}.`);
      }
      return response.text();
    })
    .then((source) => {
      const filledMask = source
        .replace(/<style>[\s\S]*?<\/style>/i, "")
        .replace(/fill="none"/gi, 'fill="white"');
      if (filledMask === source) {
        throw new Error("Signature SVG did not contain the expected transparent paths.");
      }

      const maskUrl = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(filledMask)}")`;
      logos.forEach((logo) => {
        logo.style.setProperty("--signature-fill-mask", maskUrl);
      });
      maskReady = true;
      if (hoveredContext) showPhoto(hoveredContext);
    })
    .catch((error) => {
      console.error("Unable to initialize the signature photo fill.", error);
    });
})();
