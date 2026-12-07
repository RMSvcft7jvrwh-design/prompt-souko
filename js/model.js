(() => {
  "use strict";

  const { config: { labelColors }, utils: { cryptoRandomId } } = globalThis.PromptSouko;

  function createUniqueId(reserved) {
    const base = cryptoRandomId();
    let id = base;
    for (let suffix = 1; reserved.has(id); suffix++) {
      id = `${base}-${suffix}`;
    }
    return id;
  }

  function normalizeItems(records, existingItems = []) {
    const used = new Set(existingItems.map(item => item.id));
    // Keep IDs from later rows available even when an earlier row needs a new ID.
    const reserved = new Set([...used, ...records.map(record => record.id).filter(Boolean)]);
    const now = Date.now();
    return records.map(record => {
      const id = record.id && !used.has(record.id) ? record.id : createUniqueId(reserved);
      reserved.add(id);
      used.add(id);
      const createdAt = record.createdAt ?? now;
      return {
        id,
        title: record.title,
        purpose: record.purpose ?? "",
        description: record.description ?? "",
        body: record.body ?? "",
        labelColor: record.labelColor || labelColors[0].value,
        createdAt,
        updatedAt: record.updatedAt ?? createdAt
      };
    });
  }

  function validateItems(records) {
    if (!Array.isArray(records)) throw new TypeError("プロンプトの配列が必要です。");
    records.forEach(validateItem);
  }

  function validateItem(item) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        typeof item.title !== "string" || !item.title.trim()) {
      throw new TypeError("有効なタイトルが必要です。");
    }
    for (const field of ["id", "purpose", "description", "body", "labelColor"]) {
      if (item[field] !== undefined && typeof item[field] !== "string") {
        throw new TypeError(`${field} は文字列で指定してください。`);
      }
    }
    for (const field of ["createdAt", "updatedAt"]) {
      if (item[field] !== undefined && !Number.isFinite(item[field])) {
        throw new TypeError(`${field} は有限の数値で指定してください。`);
      }
    }
  }

  function validateUniqueIds(records) {
    const ids = new Set();
    for (const record of records) {
      const id = record.id;
      if (!id) continue;
      if (ids.has(id)) throw new TypeError("保存済みのIDが重複しています。");
      ids.add(id);
    }
  }

  function loadStoredItems(records) {
    validateItems(records);
    validateUniqueIds(records);
    return normalizeItems(records);
  }

  function validateSnapshot(records) {
    validateItems(records);
    validateUniqueIds(records);
    const fields = ["purpose", "description", "body", "labelColor", "createdAt", "updatedAt"];
    if (records.some(item => !item.id || fields.some(field => item[field] === undefined))) {
      throw new TypeError("保存するプロンプトの項目が不足しています。");
    }
  }

  globalThis.PromptSouko.model = { createUniqueId, validateItems, normalizeItems, loadStoredItems, validateSnapshot };
})();
