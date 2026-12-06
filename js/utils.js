(() => {
  "use strict";

  function cryptoRandomId() {
    if (window.crypto?.randomUUID) return crypto.randomUUID();
    return `p-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  globalThis.PromptSouko.utils = { cryptoRandomId, escapeHtml };
})();
