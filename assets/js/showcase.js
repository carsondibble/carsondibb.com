(() => {
  const root = document.querySelector(".showcase-main");
  if (!root) return;

  const slug = root.dataset.showcase || "";
  const titleElement = root.querySelector("[data-showcase-title]");
  const crumb = root.querySelector("[data-showcase-crumb]");
  const status = root.querySelector("[data-showcase-status]");
  const cover = root.querySelector("[data-showcase-cover]");
  const coverImage = root.querySelector("[data-showcase-cover-image]");
  const gallery = root.querySelector("[data-showcase-gallery]");
  const driveLink = root.querySelector("[data-showcase-drive-link]");
  const dialog = document.querySelector("[data-showcase-lightbox]");
  const dialogImage = dialog?.querySelector("[data-showcase-lightbox-image]");
  const dialogCounter = dialog?.querySelector(
    "[data-showcase-lightbox-counter]",
  );
  const dialogDownload = dialog?.querySelector(
    "[data-showcase-lightbox-download]",
  );
  const previousButton = dialog?.querySelector("[data-showcase-lightbox-prev]");
  const nextButton = dialog?.querySelector("[data-showcase-lightbox-next]");

  const DOWNLOAD_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3v12" /><path d="M7 11l5 5 5-5" /><path d="M4 20h16" /></svg>';

  let photos = [];
  let currentIndex = -1;
  let imageRequestId = 0;

  function setStatus(message) {
    if (status) status.textContent = message;
  }

  function driveFolderId(folderUrl) {
    let url;
    try {
      url = new URL(folderUrl);
    } catch {
      return "";
    }
    if (
      url.protocol !== "https:" ||
      !["drive.google.com", "www.drive.google.com"].includes(url.hostname)
    ) {
      return "";
    }
    const pathMatch = url.pathname.match(/\/drive\/folders\/([a-zA-Z0-9_-]+)/);
    if (pathMatch) return pathMatch[1];
    const queryId = url.searchParams.get("id");
    return queryId && /^[a-zA-Z0-9_-]+$/.test(queryId) ? queryId : "";
  }

  function thumbnailUrl(fileId, size) {
    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w${size}`;
  }

  function downloadUrl(fileId) {
    return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
  }

  function photoName(fileName) {
    return (fileName || "photo").replace(/\.[^.]+$/, "") || "photo";
  }

  function updateDriveLink(folderId) {
    if (!driveLink) return;
    if (!folderId) {
      driveLink.hidden = true;
      return;
    }
    driveLink.href = `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;
    driveLink.hidden = false;
  }

  function updatePageCopy(title) {
    if (titleElement && title) titleElement.textContent = title;
    if (crumb && title) crumb.textContent = title;
    if (!title) return;
    document.title = `${title} | Carson Dibb`;
    const description = document.querySelector('meta[name="description"]');
    if (description)
      description.content = `Photos from ${title}, photographed by Carson Dibb.`;
  }

  function renderCover(photo, title) {
    if (!cover || !coverImage || !photo) return;
    coverImage.src = thumbnailUrl(photo.id, 2000);
    coverImage.alt = `${title || "Showcase"} cover photo by Carson Dibb.`;
    cover.hidden = false;
  }

  function renderPhoto(photo, index, title) {
    const item = document.createElement("figure");
    item.className = "showcase-item";

    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.className = "showcase-item-open";
    openButton.setAttribute("aria-label", `Open photo ${index + 1}`);

    const image = document.createElement("img");
    image.src = thumbnailUrl(photo.id, 900);
    image.alt = `${photoName(photo.name)} — ${title || "showcase"} photo by Carson Dibb.`;
    image.loading = index === 0 ? "eager" : "lazy";
    image.decoding = "async";
    image.dataset.index = index;
    if (index === 0) {
      image.fetchPriority = "high";
    }

    const download = document.createElement("a");
    download.className = "showcase-download";
    download.href = downloadUrl(photo.id);
    download.download = photo.name || "";
    download.target = "_blank";
    download.rel = "noopener";
    download.setAttribute("aria-label", "Download photo");
    download.innerHTML = DOWNLOAD_ICON;

    openButton.append(image);
    item.append(openButton, download);
    item.dataset.index = index;
    return item;
  }

  function renderGallery(files, title) {
    photos = files
      .filter((file) => file && file.id)
      .map((file) => ({
        id: file.id,
        name: file.name || "photo.jpg",
      }));

    gallery.replaceChildren();
    photos.forEach((photo, index) => {
      gallery.append(renderPhoto(photo, index, title));
    });

    cover?.setAttribute("aria-label", `${title || "Showcase"} cover photo`);
    renderCover(photos[0], title);
  }

  function showPhoto(index) {
    if (!dialog || !dialogImage || !photos.length) return;
    if (index < 0 || index >= photos.length) return;

    currentIndex = index;
    const photo = photos[index];
    const requestId = ++imageRequestId;
    const largeUrl = thumbnailUrl(photo.id, 2000);

    dialogImage.classList.add("is-loading");
    dialogImage.alt = `${photoName(photo.name)} — showcase photo by Carson Dibb.`;
    if (dialogCounter)
      dialogCounter.textContent = `${index + 1} of ${photos.length}`;
    if (dialogDownload) {
      dialogDownload.href = downloadUrl(photo.id);
      dialogDownload.setAttribute("download", photo.name || "");
      dialogDownload.textContent = "Download";
    }
    if (previousButton) previousButton.disabled = index === 0;
    if (nextButton) nextButton.disabled = index === photos.length - 1;

    const reveal = () => {
      if (requestId !== imageRequestId) return;
      dialogImage.classList.remove("is-loading");
    };
    dialogImage.onload = reveal;
    dialogImage.onerror = reveal;
    dialogImage.src = largeUrl;
    if (dialogImage.complete && dialogImage.naturalWidth > 0) reveal();
  }

  function openLightbox(index) {
    if (!dialog || !photos.length) return;
    if (index < 0 || index >= photos.length) return;
    if (typeof dialog.showModal === "function" && !dialog.open) {
      dialog.showModal();
    }
    showPhoto(index);
  }

  function closeLightbox() {
    if (!dialog || !dialog.open) return;
    dialog.close();
  }

  function navigate(direction) {
    if (currentIndex < 0) return;
    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= photos.length) return;
    showPhoto(nextIndex);
  }

  function loadDriveApiKey() {
    if (window.ARCHIVE_CONFIG) {
      return Promise.resolve(window.ARCHIVE_CONFIG.apiKey || "");
    }
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "/assets/js/archive-api-key.js";
      script.onload = () => resolve(window.ARCHIVE_CONFIG?.apiKey || "");
      script.onerror = () => resolve("");
      document.head.append(script);
    });
  }

  async function listDriveImages(folderId, apiKey) {
    const files = [];
    let pageToken = "";

    do {
      const url = new URL("https://www.googleapis.com/drive/v3/files");
      url.searchParams.set("key", apiKey || "");
      url.searchParams.set(
        "q",
        `'${folderId}' in parents and trashed = false and mimeType contains 'image/'`,
      );
      url.searchParams.set("pageSize", "1000");
      url.searchParams.set("orderBy", "name");
      url.searchParams.set("fields", "nextPageToken,files(id,name,mimeType)");
      url.searchParams.set("supportsAllDrives", "true");
      url.searchParams.set("includeItemsFromAllDrives", "true");
      if (pageToken) url.searchParams.set("pageToken", pageToken);

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(
          response.status === 403
            ? "Google Drive rejected the request. Make sure the folder is shared publicly and the API key is configured."
            : `Google Drive returned an error (${response.status}).`,
        );
      }

      const result = await response.json();
      files.push(...(result.files || []));
      pageToken = result.nextPageToken || "";
    } while (pageToken);

    return files
      .filter((file) => file.id && file.name)
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: "base",
        }),
      );
  }

  async function loadShowcase() {
    try {
      const response = await fetch("/assets/data/showcases.json", {
        cache: "no-store",
      });
      if (!response.ok)
        throw new Error(
          `Showcase configuration returned an error (${response.status}).`,
        );
      const showcases = await response.json();
      const showcase = Array.isArray(showcases)
        ? showcases.find((item) => item.slug === slug)
        : null;
      if (!showcase) {
        setStatus("This showcase could not be found.");
        return;
      }

      const title = showcase.title || slug;
      updatePageCopy(title);
      const folderId = driveFolderId(showcase.folderUrl || "");
      updateDriveLink(folderId);
      if (!folderId) {
        setStatus("This showcase has an invalid Google Drive folder URL.");
        return;
      }

      setStatus("Loading photos from Google Drive…");
      const apiKey = await loadDriveApiKey();
      if (!apiKey) {
        setStatus(
          "Google Drive API key unavailable. Set the GOOGLE_DRIVE_API_KEY GitHub Actions secret and redeploy the site.",
        );
        return;
      }

      const files = await listDriveImages(folderId, apiKey);
      renderGallery(files, title);
      setStatus(
        files.length
          ? ""
          : "No images found. Make sure the image files are shared with anyone who has the link.",
      );
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : "Unable to load this Google Drive folder.",
      );
    }
  }

  coverImage?.addEventListener("click", () => openLightbox(0));
  coverImage?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openLightbox(0);
    }
  });

  gallery?.addEventListener("click", (event) => {
    const item = event.target.closest(".showcase-item");
    if (!item) return;
    if (event.target.closest(".showcase-download")) return;
    openLightbox(Number(item.dataset.index));
  });

  previousButton?.addEventListener("click", () => navigate(-1));
  nextButton?.addEventListener("click", () => navigate(1));
  dialog
    ?.querySelector("[data-showcase-lightbox-close]")
    ?.addEventListener("click", closeLightbox);

  dialog?.addEventListener("click", (event) => {
    if (
      event.target === dialog ||
      event.target.classList.contains("showcase-lightbox-stage")
    ) {
      closeLightbox();
    }
  });

  dialog?.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeLightbox();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      navigate(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      navigate(1);
    }
  });

  let swipeStart = null;
  dialog?.addEventListener(
    "touchstart",
    (event) => {
      if (event.touches.length !== 1 || event.target.closest("button, a")) {
        swipeStart = null;
        return;
      }
      const touch = event.touches[0];
      swipeStart = { x: touch.clientX, y: touch.clientY };
    },
    { passive: true },
  );

  dialog?.addEventListener(
    "touchend",
    (event) => {
      if (!swipeStart || event.changedTouches.length !== 1) return;
      const touch = event.changedTouches[0];
      const deltaX = touch.clientX - swipeStart.x;
      const deltaY = touch.clientY - swipeStart.y;
      swipeStart = null;
      if (Math.abs(deltaX) < 50 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.2)
        return;
      navigate(deltaX < 0 ? 1 : -1);
    },
    { passive: true },
  );

  dialog?.addEventListener("touchcancel", () => {
    swipeStart = null;
  });

  dialog?.addEventListener("close", () => {
    imageRequestId += 1;
    if (dialogImage) {
      dialogImage.removeAttribute("src");
      dialogImage.alt = "";
    }
    if (dialogCounter) dialogCounter.textContent = "";
    currentIndex = -1;
  });

  loadShowcase();
})();
