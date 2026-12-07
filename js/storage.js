(() => {
  "use strict";

  const { config: { STORAGE_KEY, SORT_KEY, sortOptions },
    model: { loadStoredItems, validateSnapshot } } = globalThis.PromptSouko;
  const defaultSort = sortOptions[0].value;

  function failure(kind, detail) {
    return { ok: false, error: { kind, detail } };
  }

  /**
   * The repository owns the persisted list and the snapshot seen by this instance.
   * readAll() and replaceAll(items) resolve to results with an explicit ok flag.
   */
  function createLocalStorageRepository(getStorage = () => localStorage) {
    let lastRaw;

    async function readAll() {
      lastRaw = undefined;
      let raw;
      try {
        raw = getStorage().getItem(STORAGE_KEY);
      } catch {
        return failure("access");
      }

      let parsed;
      try {
        parsed = raw === null ? [] : JSON.parse(raw);
      } catch {
        return failure("invalid-data", "保存されたJSONの構文に問題があります。");
      }

      try {
        const items = loadStoredItems(parsed);
        lastRaw = raw;
        return { ok: true, items };
      } catch (error) {
        return failure("invalid-data", error.message);
      }
    }

    async function replaceAll(items) {
      if (lastRaw === undefined) return failure("not-ready");

      try {
        validateSnapshot(items);
      } catch (error) {
        return failure("invalid-data", error.message);
      }

      try {
        const storage = getStorage();
        if (storage.getItem(STORAGE_KEY) !== lastRaw) return failure("conflict");
        const raw = JSON.stringify(items);
        storage.setItem(STORAGE_KEY, raw);
        lastRaw = raw;
        return { ok: true };
      } catch (error) {
        console.error("保存に失敗しました。", error);
        return failure("write");
      }
    }

    return { readAll, replaceAll };
  }

  function loadSort() {
    const savedSort = localStorage.getItem(SORT_KEY);
    return sortOptions.some(option => option.value === savedSort) ? savedSort : defaultSort;
  }

  function saveSort(sort) {
    try { localStorage.setItem(SORT_KEY, sort); }
    catch (error) { console.warn("並び順を保存できませんでした。", error); }
  }

  globalThis.PromptSouko.createLocalStorageRepository = createLocalStorageRepository;
  globalThis.PromptSouko.preferences = { defaultSort, loadSort, saveSort };
})();
