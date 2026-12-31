(() => {
  const root = document.querySelector(".showcase-main");
  if (!root) return;

  const slug = root.dataset.showcase || "";
  const titleElements = root.querySelectorAll("[data-showcase-title]");
  const status = root.querySelector("[data-showcase-status]");
  const cover = root.querySelector("[data-showcase-cover]");
  const coverImage = root.querySelector("[data-showcase-cover-image]");
  const coverHeading = root.querySelector(".showcase-cover-heading");
  const gallery = root.querySelector("[data-showcase-gallery]");
  const driveLink = root.querySelector("[data-showcase-drive-link]");
  const driveButtons = root.querySelectorAll("[data-showcase-drive-button]");
  const downloadAllButton = root.querySelector("[data-showcase-download-all]");
  const page = document.body;
  const crumb = root.querySelector("[data-showcase-crumb]");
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
  let zipRunning = false;
  let showcaseTitle = "";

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
    const href = folderId
      ? `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`
      : "";
    if (driveLink) {
      if (href) {
        driveLink.href = href;
        driveLink.hidden = false;
      } else {
        driveLink.hidden = true;
      }
    }
    driveButtons.forEach((button) => {
      if (href) {
        button.href = href;
        button.hidden = false;
      } else {
        button.hidden = true;
      }
    });
  }

  function updatePageCopy(title) {
    showcaseTitle = title || "";
    titleElements.forEach((element) => {
      if (title) element.textContent = title;
    });
    if (crumb && title) crumb.textContent = title;
    if (!title) return;
    document.title = `${title} | Carson Dibb`;
    const description = document.querySelector('meta[name="description"]');
    if (description)
      description.content = `Photos from ${title}, photographed by Carson Dibb.`;
  }

  function renderCover(photo, title) {
    if (!cover || !coverImage || !photo) {
      coverHeading?.setAttribute("hidden", "");
      page.classList.remove("has-cover");
      return;
    }
    coverHeading?.removeAttribute("hidden");
    coverImage.src = thumbnailUrl(photo.id, 2000);
    coverImage.alt = `${title || "Showcase"} cover photo by Carson Dibb.`;
    cover.hidden = false;
    page.classList.add("has-cover");
  }

  function renderDownloadAll(count) {
    if (!downloadAllButton) return;
    downloadAllButton.hidden = !count;
    downloadAllButton.disabled = false;
    downloadAllButton.textContent = "Download All";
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
    renderDownloadAll(photos.length);
  }

  function safeFileName(name, fallback) {
    const base = String(name || fallback || "photo")
      .replace(/[\\/:*?"<>|]+/g, "-")
      .replace(/\s+/g, " ")
      .trim();
    return base || fallback || "photo";
  }

  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i += 1) {
      let c = i;
      for (let k = 0; k < 8; k += 1) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function dosDateTime(date) {
    const time =
      ((date.getHours() & 0x1f) << 11) |
      ((date.getMinutes() & 0x3f) << 5) |
      ((date.getSeconds() >> 1) & 0x1f);
    const day =
      (((date.getFullYear() - 1980) & 0x7f) << 9) |
      ((date.getMonth() + 1) << 5) |
      (date.getDate() & 0x1f);
    return { time, day };
  }

  function buildZip(entries) {
    const encoder = new TextEncoder();
    const now = dosDateTime(new Date());
    const chunks = [];
    const central = [];
    let offset = 0;

    entries.forEach(({ name, bytes }) => {
      const nameBytes = encoder.encode(name);
      const crc = crc32(bytes);
      const local = new Uint8Array(30 + nameBytes.length);
      const localView = new DataView(local.buffer);
      localView.setUint32(0, 0x04034b50, true);
      localView.setUint16(4, 20, true);
      localView.setUint16(6, 0x0800, true);
      localView.setUint16(8, 0, true);
      localView.setUint16(10, now.time, true);
      localView.setUint16(12, now.day, true);
      localView.setUint32(14, crc, true);
      localView.setUint32(18, bytes.length, true);
      localView.setUint32(22, bytes.length, true);
      localView.setUint16(26, nameBytes.length, true);
      localView.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      chunks.push(local, bytes);

      const entry = new Uint8Array(46 + nameBytes.length);
      const entryView = new DataView(entry.buffer);
      entryView.setUint32(0, 0x02014b50, true);
      entryView.setUint16(4, 20, true);
      entryView.setUint16(6, 20, true);
      entryView.setUint16(8, 0x0800, true);
      entryView.setUint16(10, 0, true);
      entryView.setUint16(12, now.time, true);
      entryView.setUint16(14, now.day, true);
      entryView.setUint32(16, crc, true);
      entryView.setUint32(20, bytes.length, true);
      entryView.setUint32(24, bytes.length, true);
      entryView.setUint16(28, nameBytes.length, true);
      entryView.setUint16(30, 0, true);
      entryView.setUint16(32, 0, true);
      entryView.setUint16(34, 0, true);
      entryView.setUint16(36, 0, true);
      entryView.setUint32(38, 0, true);
      entryView.setUint32(42, offset, true);
      entry.set(nameBytes, 46);
      central.push(entry);

      offset += local.length + bytes.length;
    });

    const centralBytes = central.reduce((total, entry) => total + entry.length, 0);
    const end = new Uint8Array(22);
    const endView = new DataView(end.buffer);
    endView.setUint32(0, 0x06054b50, true);
    endView.setUint16(8, entries.length, true);
    endView.setUint16(10, entries.length, true);
    endView.setUint32(12, centralBytes, true);
    endView.setUint32(16, offset, true);

    return new Blob([...chunks, ...central, end], { type: "application/zip" });
  }

  function fileNameFor(photo, index, used) {
    const original = safeFileName(photo.name, `photo-${index + 1}.jpg`);
    const dot = original.lastIndexOf(".");
    const base = dot > 0 ? original.slice(0, dot) : original;
    const extension = dot > 0 ? original.slice(dot) : ".jpg";
    let candidate = `${base}${extension}`;
    let counter = 2;
    while (used.has(candidate.toLowerCase())) {
      candidate = `${base}-${counter}${extension}`;
      counter += 1;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  }

  function triggerDownload(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.rel = "noopener";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function downloadAll() {
    if (zipRunning || !photos.length) return;
    zipRunning = true;
    if (downloadAllButton) {
      downloadAllButton.disabled = true;
      downloadAllButton.textContent = "Zipping…";
    }

    const used = new Set();
    const entries = [];
    let failed = 0;

    try {
      for (let index = 0; index < photos.length; index += 1) {
        const photo = photos[index];
        if (downloadAllButton) {
          downloadAllButton.textContent = `Zipping ${index + 1}/${photos.length}…`;
        }
        try {
          const response = await fetch(downloadUrl(photo.id));
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const buffer = await response.arrayBuffer();
          entries.push({
            name: fileNameFor(photo, index, used),
            bytes: new Uint8Array(buffer),
          });
        } catch (error) {
          failed += 1;
        }
      }

      if (!entries.length) {
        setStatus("Could not download the photos for the ZIP file.");
        return;
      }

      const zip = buildZip(entries);
      triggerDownload(zip, `${safeFileName(showcaseTitle || slug, "showcase")}.zip`);
      setStatus(
        failed
          ? `Downloaded ${entries.length} of ${photos.length} photos. ${failed} could not be added to the ZIP.`
          : "",
      );
    } finally {
      zipRunning = false;
      if (downloadAllButton) {
        downloadAllButton.disabled = false;
        downloadAllButton.textContent = "Download All";
      }
    }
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

  downloadAllButton?.addEventListener("click", downloadAll);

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
