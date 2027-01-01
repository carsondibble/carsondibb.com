(() => {
  const vault = window.SHOWCASE_VAULT;
  const gate = document.querySelector("[data-gate]");
  const dashboard = document.querySelector("[data-dashboard]");
  const form = document.querySelector("[data-login-form]");
  const passwordInput = document.querySelector("#vault-password");
  const message = document.querySelector("[data-vault-message]");
  const status = document.querySelector("[data-vault-status]");
  const grid = document.querySelector("[data-vault-grid]");
  const count = document.querySelector("[data-vault-count]");
  const filter = document.querySelector("[data-vault-filter]");
  const lockButton = document.querySelector("[data-vault-lock]");
  const SESSION_KEY = "showcase-vault-session";

  let showcases = [];
  let activeFilter = "";
  let lockTimer = 0;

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
      throw new Error("Wrong passphrase");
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

  function coverIdOf(showcase) {
    if (showcase.coverFileId && /^[A-Za-z0-9_-]+$/.test(showcase.coverFileId)) {
      return showcase.coverFileId;
    }
    return folderId(showcase);
  }

  function setCoverImage(cover, image) {
    image.addEventListener("error", () => {
      image.remove();
      cover.classList.add("is-empty");
    });
    cover.append(image);
  }

  function thumbnailUrl(folder) {
    return folder
      ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(folder)}&sz=w900`
      : "";
  }

  function slugOf(showcase) {
    return showcase.slug || "";
  }

  function isPrivate(showcase) {
    return String(showcase.access || "public").toLowerCase() === "private";
  }

  function makeCard(showcase) {
    const card = document.createElement("article");
    card.className = "vault-card";
    card.dataset.access = isPrivate(showcase) ? "private" : "public";

    const cover = document.createElement("div");
    cover.className = "vault-card-cover";
    const photo = coverIdOf(showcase);
    if (photo) {
      const image = document.createElement("img");
      image.src = thumbnailUrl(photo);
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      setCoverImage(cover, image);
    } else {
      cover.classList.add("is-empty");
    }

    const badge = document.createElement("span");
    badge.className = "vault-badge";
    badge.textContent = isPrivate(showcase) ? "[PRIVATED]" : "PUBLIC";
    cover.append(badge);

    const body = document.createElement("div");
    body.className = "vault-card-body";

    const title = document.createElement("h2");
    title.textContent = showcase.title || slugOf(showcase);
    body.append(title);

    const meta = document.createElement("p");
    meta.className = "vault-meta";
    meta.textContent = slugOf(showcase);
    body.append(meta);

    const actions = document.createElement("div");
    actions.className = "vault-card-actions";

    if (!isPrivate(showcase)) {
      const pageLink = document.createElement("a");
      pageLink.className = "vault-link";
      pageLink.href = `/${encodeURIComponent(slugOf(showcase))}/`;
      pageLink.textContent = "View page";
      pageLink.target = "_blank";
      pageLink.rel = "noopener";
      actions.append(pageLink);
    }

    if (showcase.folderUrl) {
      const driveLink = document.createElement("a");
      driveLink.className = "vault-link";
      driveLink.href = showcase.folderUrl;
      driveLink.target = "_blank";
      driveLink.rel = "noopener";
      driveLink.textContent = isPrivate(showcase)
        ? "Open in Google Drive"
        : "Google Drive";
      actions.append(driveLink);
    }

    body.append(actions);
    card.append(cover, body);
    return card;
  }

  function render() {
    const query = activeFilter.trim().toLowerCase();
    const visible = showcases.filter((showcase) => {
      const haystack =
        `${showcase.title || ""} ${slugOf(showcase)}`.toLowerCase();
      return !query || haystack.includes(query);
    });
    grid.replaceChildren(...visible.map(makeCard));
    count.textContent = `${visible.length} of ${showcases.length} showcase${showcases.length === 1 ? "" : "s"}`;
    setMessage(status, visible.length ? "" : "No showcases match that filter.");
  }

  function lock(messageText) {
    window.clearTimeout(lockTimer);
    showcases = [];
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
    if (filter) filter.value = "";
    activeFilter = "";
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
        error instanceof Error && error.message === "Wrong passphrase"
          ? "Wrong passphrase."
          : "Could not unlock the vault.",
      );
    }
  });

  filter?.addEventListener("input", () => {
    activeFilter = filter.value;
    render();
  });

  lockButton?.addEventListener("click", () => lock(""));

  const stored = sessionStorage.getItem(SESSION_KEY);
  if (stored) {
    decryptVault(stored, vault)
      .then((entries) => unlock(entries, stored))
      .catch(() => sessionStorage.removeItem(SESSION_KEY));
  }
})();
