(() => {
  "use strict";

  const { config: { labelColors }, utils: { cryptoRandomId } } = globalThis.PromptSouko;

  function normalizeItem(item) {
    if (!item || typeof item !== "object") return null;
    const now = Date.now();
    return {
      id: String(item.id || cryptoRandomId()),
      title: String(item.title || "").trim(),
      purpose: String(item.purpose || ""),
      description: String(item.description || ""),
      body: String(item.body || ""),
      labelColor: String(item.labelColor || labelColors[0].value),
      createdAt: Number(item.createdAt) || now,
      updatedAt: Number(item.updatedAt) || Number(item.createdAt) || now
    };
  }

  globalThis.PromptSouko.model = { normalizeItem };
})();
