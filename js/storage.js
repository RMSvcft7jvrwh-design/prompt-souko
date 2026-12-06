(() => {
  "use strict";

  const { config: { STORAGE_KEY, SORT_KEY, sortOptions }, model: { normalizeItem } } = globalThis.PromptSouko;

  function loadItems() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalizeItem).filter(Boolean);
    } catch (error) {
      console.warn("保存データを読み込めませんでした。", error);
      return [];
    }
  }

  function loadSort() {
    const saved = localStorage.getItem(SORT_KEY);
    return sortOptions.some(option => option.value === saved) ? saved : "created-desc";
  }

  function saveItems(items) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      return true;
    } catch (error) {
      console.error("保存に失敗しました。", error);
      return false;
    }
  }

  function saveSort(sort) {
    try { localStorage.setItem(SORT_KEY, sort); }
    catch (error) { console.warn("並び順を保存できませんでした。", error); }
  }

  globalThis.PromptSouko.storage = { loadItems, loadSort, saveItems, saveSort };
})();
