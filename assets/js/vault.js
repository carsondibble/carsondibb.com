(() => {
  const vault = window.SHOWCASE_VAULT;
  const gate = document.querySelector("[data-gate]");
  const dashboard = document.querySelector("[data-dashboard]");
  const form = document.querySelector("[data-login-form]");
  const passwordInput = document.querySelector("#vault-password");
  const message = document.querySelector("[data-vault-message]");
  const status = document.querySelector("[data-vault-status]");
  const grid = document.querySelector("[data-vault-grid]");
  const titlecardImage = document.querySelector("[data-vault-titlecard-image]");
  const bgLayers = Array.from(
    document.querySelectorAll("[data-vault-bg] .vault-bg-image"),
  );
  const SESSION_KEY = "showcase-vault-session";

  let showcases = [];
  let lockTimer = 0;
  let slideshowTimer = 0;
  let activeBgIndex = -1;
  let bgToken = 0;
  const coverCache = new Map();
  let driveApiKeyPromise = null;

  function loadDriveApiKey() {
    if (window.ARCHIVE_CONFIG) {
      return Promise.resolve(window.ARCHIVE_CONFIG.apiKey || "");
    }
    if (!driveApiKeyPromise) {
      driveApiKeyPromise = new Promise((resolve) => {
        const script = document.createElement("script");
        script.src = "/assets/js/archive-api-key.js";
        script.onload = () => resolve(window.ARCHIVE_CONFIG?.apiKey || "");
        script.onerror = () => resolve("");
        document.head.append(script);
      });
    }
    return driveApiKeyPromise;
  }

  async function firstFolderImageId(folderId) {
    const apiKey = await loadDriveApiKey();
    if (!apiKey) return "";
    const url = new URL("https://www.googleapis.com/drive/v3/files");
    url.searchParams.set("key", apiKey);
    url.searchParams.set("q", `'${folderId}' in parents and trashed = false and mimeType contains 'image/'`);
    url.searchParams.set("pageSize", "1");
    url.searchParams.set("orderBy", "name");
    url.searchParams.set("fields", "files(id)");
    url.searchParams.set("supportsAllDrives", "true");
    url.searchParams.set("includeItemsFromAllDrives", "true");
    try {
      const response = await fetch(url);
      if (!response.ok) return "";
      const result = await response.json();
      return result.files?.[0]?.id || "";
    } catch {
      return "";
    }
  }

  function resolveCoverId(showcase) {
    const key = slugOf(showcase) || showcase.folderUrl || "";
    if (coverCache.has(key)) return coverCache.get(key);
    const explicit = showcase.coverFileId;
    if (explicit && /^[A-Za-z0-9_-]+$/.test(explicit)) {
      coverCache.set(key, Promise.resolve(explicit));
      return coverCache.get(key);
    }
    const folder = folderId(showcase);
    if (!folder) {
      coverCache.set(key, Promise.resolve(""));
      return coverCache.get(key);
    }
    coverCache.set(key, firstFolderImageId(folder));
    return coverCache.get(key);
  }

  function setMessage(el, text) {
    if (el) el.textContent = text || "";
  }

  function base64ToBytes(value) {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  async function decryptVault(password, data) {
    if (!data || !data.blob || !data.salt || !data.iterations) {
      throw new Error("Vault unavailable");
    }
    const blob = base64ToBytes(data.blob);
    const iv = blob.slice(0, 12);
    const tag = blob.slice(12, 28);
    const ciphertext = blob.slice(28);

    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveBits", "deriveKey"],
    );
    const key = await crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: new TextEncoder().encode(data.salt),
        iterations: data.iterations,
        hash: "SHA-256",
      },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"],
    );
    const combined = new Uint8Array(ciphertext.length + tag.length);
    combined.set(ciphertext, 0);
    combined.set(tag, ciphertext.length);
    try {
      const plaintext = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv },
        key,
        combined,
      );
      const entries = JSON.parse(new TextDecoder().decode(plaintext));
      if (!Array.isArray(entries)) throw new Error("Invalid vault payload");
      return entries;
    } catch {
      throw new Error("Wrong password");
    }
  }

  function folderId(showcase) {
    const folderUrl = showcase.folderUrl || "";
    try {
      const url = new URL(folderUrl);
      if (!["drive.google.com", "www.drive.google.com"].includes(url.hostname))
        return "";
      const match = url.pathname.match(/\/drive\/folders\/([a-zA-Z0-9_-]+)/);
      return match ? match[1] : "";
    } catch {
      return "";
    }
  }

  function setCoverImage(cover, image) {
    image.addEventListener("error", () => {
      image.remove();
      cover.classList.add("is-empty");
    });
    cover.append(image);
  }

  function fillCover(cover, showcase) {
    resolveCoverId(showcase).then((fileId) => {
      if (!fileId) {
        cover.classList.add("is-empty");
        return;
      }
      const image = document.createElement("img");
      image.src = thumbnailUrl(fileId);
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      setCoverImage(cover, image);
    });
  }

  function thumbnailUrl(fileId) {
    return fileId
      ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1200`
      : "";
  }

  function slugOf(showcase) {
    return showcase.slug || "";
  }

  function isPrivate(showcase) {
    return String(showcase.access || "public").toLowerCase() === "private";
  }

  function pageHrefOf(showcase) {
    const slug = slugOf(showcase);
    if (!slug) return showcase.folderUrl || "#";
    return isPrivate(showcase)
      ? `/vault/?showcase=${encodeURIComponent(slug)}`
      : `/${encodeURIComponent(slug)}/`;
  }

  function stopSlideshow() {
    window.clearInterval(slideshowTimer);
    slideshowTimer = 0;
    bgToken += 1;
    activeBgIndex = -1;
    bgLayers.forEach((layer) => layer.classList.remove("is-visible"));
  }

  function showBackground(url) {
    if (!url || !bgLayers.length) return;
    const token = ++bgToken;
    const current = activeBgIndex >= 0 ? bgLayers[activeBgIndex] : null;
    if (current && current.dataset.bgSrc === url) {
      current.classList.add("is-visible");
      return;
    }

    const nextIndex = activeBgIndex === 0 ? 1 : 0;
    const next = bgLayers[nextIndex] || bgLayers[0];
    const reveal = () => {
      if (token !== bgToken) return;
      activeBgIndex = nextIndex;
      next.classList.add("is-visible");
      if (current && current !== next) {
        current.classList.remove("is-visible");
      }
    };

    if (next.dataset.bgSrc === url && next.complete && next.naturalWidth > 0) {
      reveal();
      return;
    }

    next.onload = reveal;
    next.onerror = () => {
      // Skip broken images without wiping the currently displayed slide.
    };
    next.dataset.bgSrc = url;
    next.src = url;
  }

  function shuffle(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  async function startSlideshow(entries) {
    stopSlideshow();
    if (!bgLayers.length || !entries.length) return;
    const startToken = bgToken;
    const ids = await Promise.all(entries.map((entry) => resolveCoverId(entry)));
    if (startToken !== bgToken) return;

    const urls = Array.from(
      new Set(ids.filter(Boolean).map((fileId) => thumbnailUrl(fileId))),
    );
    if (!urls.length) return;

    let queue = shuffle(urls);
    let slideIndex = 0;
    let lastShown = "";

    const showNext = () => {
      if (slideIndex >= queue.length) {
        queue = shuffle(urls);
        if (queue.length > 1 && queue[0] === lastShown) {
          [queue[0], queue[1]] = [queue[1], queue[0]];
        }
        slideIndex = 0;
      }
      lastShown = queue[slideIndex];
      slideIndex += 1;
      showBackground(lastShown);
    };

    showNext();

    if (
      urls.length > 1 &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      slideshowTimer = window.setInterval(showNext, 6000);
    }
  }

  function makeCard(showcase) {
    const card = document.createElement("article");
    card.className = "vault-card";

    // The whole tile is the click target that opens the showcase page.
    const link = document.createElement("a");
    link.className = "vault-card-link";
    link.href = pageHrefOf(showcase);
    link.target = "_blank";
    link.rel = "noopener";
    link.setAttribute(
      "aria-label",
      `Open ${showcase.title || slugOf(showcase)} showcase page`,
    );

    const cover = document.createElement("div");
    cover.className = "vault-card-cover";
    fillCover(cover, showcase);

    const body = document.createElement("div");
    body.className = "vault-card-body";

    const title = document.createElement("h2");
    title.textContent = showcase.title || slugOf(showcase);
    body.append(title);

    link.append(cover, body);
    card.append(link);

    return card;
  }

  function render() {
    grid.replaceChildren(...showcases.map(makeCard));
    setMessage(status, showcases.length ? "" : "No showcases available.");
  }

  function lock(messageText) {
    window.clearTimeout(lockTimer);
    showcases = [];
    stopSlideshow();
    sessionStorage.removeItem(SESSION_KEY);
    dashboard.hidden = true;
    gate.hidden = false;
    if (passwordInput) passwordInput.value = "";
    setMessage(message, messageText || "");
    setMessage(status, "");
    grid.replaceChildren();
  }

  function unlock(entries, password) {
    showcases = entries;
    sessionStorage.setItem(SESSION_KEY, password);
    gate.hidden = true;
    dashboard.hidden = false;
    setMessage(message, "");
    render();
    startSlideshow(entries);
    window.clearTimeout(lockTimer);
    lockTimer = window.setTimeout(
      () => lock("Session timed out. Unlock again to continue."),
      30 * 60 * 1000,
    );
  }

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = (passwordInput?.value || "").trim();
    if (!password) return;
    setMessage(message, "Unlocking…");
    try {
      const entries = await decryptVault(password, vault);
      unlock(entries, password);
    } catch (error) {
      setMessage(
        message,
        error instanceof Error && error.message === "Wrong password"
          ? "Wrong password."
          : "Could not unlock the vault.",
      );
    }
  });

  // Show a preview image on the Vault title card, taken from the first
  // showcase in the public list (the encrypted vault cannot be read yet).
  async function loadTitlecardPreview() {
    if (!titlecardImage) return;
    try {
      const response = await fetch("/assets/data/showcases.json", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const list = await response.json();
      const first = Array.isArray(list) ? list[0] : null;
      if (!first) return;
      const fileId = await resolveCoverId(first);
      if (!fileId) return;
      titlecardImage.removeAttribute("srcset");
      titlecardImage.src = thumbnailUrl(fileId);
    } catch {
      // Keep the default preview image.
    }
  }

  loadTitlecardPreview();

  const stored = sessionStorage.getItem(SESSION_KEY);
  if (stored) {
    decryptVault(stored, vault)
      .then((entries) => unlock(entries, stored))
      .catch(() => sessionStorage.removeItem(SESSION_KEY));
  }
})();
