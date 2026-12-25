window.ARCHIVE_CONFIG = window.ARCHIVE_CONFIG || Object.create(null);
if (typeof window.ARCHIVE_CONFIG.apiKey !== "string") {
  window.ARCHIVE_CONFIG.apiKey = "";
}
if (!Array.isArray(window.ARCHIVE_CONFIG.projects)) {
  window.ARCHIVE_CONFIG.projects = [];
}
window.ARCHIVE_PROJECTS_PROMISE = fetch("/assets/data/archive-projects.json")
  .then((response) => {
    if (!response.ok) {
      throw new Error(`Project configuration returned an error (${response.status}).`);
    }
    return response.json();
  })
  .then((projects) => {
    if (!Array.isArray(projects)) {
      throw new Error("Project configuration must be a list.");
    }
    window.ARCHIVE_CONFIG.projects = projects;
    return projects;
  });
