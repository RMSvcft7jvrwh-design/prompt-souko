(() => {
  "use strict";

  const { config: { STORAGE_KEY, SORT_KEY, sortOptions }, model: { loadStoredItems } } = globalThis.PromptSouko;
  const defaultSort = sortOptions[0].value;

  function loadState() {
    let raw;
    let savedSort;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
      savedSort = localStorage.getItem(SORT_KEY);
    } catch (error) {
      console.warn("ブラウザーの保存領域にアクセスできませんでした。", error);
      return { items: [], sort: defaultSort, readError: { kind: "access" } };
    }

    const sort = sortOptions.some(option => option.value === savedSort) ? savedSort : defaultSort;
    if (raw === null) return { items: [], sort, readError: null };

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { items: [], sort, readError: { kind: "invalid-data", detail: "保存されたJSONの構文に問題があります。" } };
    }
    try {
      return { items: loadStoredItems(parsed), sort, readError: null };
    } catch (error) {
      return { items: [], sort, readError: { kind: "invalid-data", detail: error.message } };
    }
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

  globalThis.PromptSouko.storage = { loadState, saveItems, saveSort };
})();
