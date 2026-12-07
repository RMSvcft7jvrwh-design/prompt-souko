(async () => {
  "use strict";

  const { config: { labelColors }, model: { createUniqueId, validateItems, normalizeItems },
    search: { getVisibleItems }, createLocalStorageRepository,
    preferences: { defaultSort, loadSort, saveSort }, createUi } = globalThis.PromptSouko;

  const repository = createLocalStorageRepository();
  let saving = false;

  const els = {
    appShell: document.querySelector(".app-shell"),
    appHeader: document.getElementById("appHeader"),
    searchToggle: document.getElementById("searchToggle"),
    sortButton: document.getElementById("sortButton"),
    searchInput: document.getElementById("searchInput"),
    searchClear: document.getElementById("searchClear"),
    contentArea: document.getElementById("contentArea"),
    itemCount: document.getElementById("itemCount"),
    sortLabel: document.getElementById("sortLabel"),
    addButton: document.getElementById("addButton"),
    sheetOverlay: document.getElementById("sheetOverlay"),
    sheetClose: document.getElementById("sheetClose"),
    cancelAdd: document.getElementById("cancelAdd"),
    saveAdd: document.getElementById("saveAdd"),
    addForm: document.getElementById("addForm"),
    titleField: document.getElementById("titleField"),
    titleError: document.getElementById("titleError"),
    newTitle: document.getElementById("newTitle"),
    newPurpose: document.getElementById("newPurpose"),
    newDescription: document.getElementById("newDescription"),
    newBody: document.getElementById("newBody"),
    newColorOptions: document.getElementById("newColorOptions"),
    modalRoot: document.getElementById("modalRoot"),
    toast: document.getElementById("toast"),
    menuButton: document.getElementById("menuButton"),
    importFileInput: document.getElementById("importFileInput")
  };

  els.appShell.inert = true;
  const { items, sort, readError } = await loadInitialState();
  els.appShell.inert = false;
  const state = {
    items,
    sort,
    query: "",
    expanded: new Set(),
    editingId: null,
    newLabelColor: labelColors[0].value,
    lastScrollY: window.scrollY,
    focusReturn: null
  };

  const {
    render: renderList, renderStorageError, selectEditColor, renderColorOptions, openConfirmDialog, openFullModal,
    trapFocus, copyText, showToast, openSortMenu, closeSortMenu, openAppMenu, closeAppMenu, autoGrow
  } = createUi(els, state, {
    onSelectColor: color => { state.newLabelColor = color; },
    onSelectSort: sort => {
      if (readError) return;
      state.sort = sort;
      saveSort(sort);
    },
    onSortMenuClose: render,
    onExport: exportItems
  });

  function render() {
    if (readError) {
      renderStorageError(readError);
      return;
    }
    renderList(getVisibleItems(state.items, state.query, state.sort), handleContentAction);
  }

  async function loadInitialState() {
    try {
      const sort = loadSort();
      const result = await repository.readAll();
      return result.ok
        ? { items: result.items, sort, readError: null }
        : { items: [], sort, readError: result.error };
    } catch (error) {
      console.warn("ブラウザーの保存領域にアクセスできませんでした。", error);
      return { items: [], sort: defaultSort, readError: { kind: "access" } };
    }
  }

  async function persistItems(nextItems) {
    if (readError || saving) return false;
    saving = true;
    const focus = document.activeElement;
    const regions = [els.appShell, els.sheetOverlay, els.modalRoot];
    regions.forEach(region => { region.inert = true; });
    let result;
    try {
      result = await repository.replaceAll(nextItems);
    } catch (error) {
      console.error("Repositoryによる保存に失敗しました。", error);
      result = { ok: false };
    } finally {
      regions.forEach(region => { region.inert = false; });
      saving = false;
    }

    if (!result.ok) {
      focus?.focus();
      showToast(result.error?.kind === "conflict"
        ? "別タブで更新されました。入力を控えて再読み込みしてください"
        : "保存に失敗しました");
      return false;
    }
    state.items = nextItems;
    return true;
  }

  function handleContentAction(event) {
    const action = event.currentTarget.dataset.action;
    const card = event.currentTarget.closest(".prompt-card");
    const id = card?.dataset.id;
    const item = state.items.find(entry => entry.id === id);

    switch (action) {
      case "open-add": openAddSheet(); break;
      case "clear-search": clearSearch(); break;
      case "toggle":
        if (!id) return;
        state.expanded.has(id) ? state.expanded.delete(id) : state.expanded.add(id);
        if (!state.expanded.has(id) && state.editingId === id) state.editingId = null;
        render();
        break;
      case "copy-field":
        if (!item) return;
        copyText(item[event.currentTarget.dataset.field] || "", event.currentTarget);
        break;
      case "copy-body":
        if (!item) return;
        copyText(item.body || "", event.currentTarget);
        break;
      case "edit":
        if (!item) return;
        state.editingId = id;
        state.expanded.add(id);
        render();
        requestAnimationFrame(() => {
          document.querySelector(`[data-id="${CSS.escape(id)}"] input[name="title"]`)?.focus();
        });
        break;
      case "cancel-edit":
        state.editingId = null;
        render();
        break;
      case "save-edit":
        saveEdit(card, item);
        break;
      case "select-edit-color":
        selectEditColor(event.currentTarget);
        break;
      case "delete":
        if (item) openDeleteDialog(item);
        break;
      case "view-full":
        if (item) openFullModal(item);
        break;
    }
  }

  async function saveEdit(card, item) {
    const form = card.querySelector("[data-edit-form]");
    const title = form.elements.title.value.trim();
    const error = form.querySelector("[data-edit-error]");
    if (!title) {
      error.hidden = false;
      form.elements.title.focus();
      return;
    }
    error.hidden = true;
    const edited = {
      ...item,
      title,
      purpose: form.elements.purpose.value,
      description: editedTextarea(form.elements.description, item.description),
      body: editedTextarea(form.elements.body, item.body),
      labelColor: form.elements.labelColor.value,
      updatedAt: Date.now()
    };
    if (!await persistItems(state.items.map(entry => entry.id === item.id ? edited : entry))) return;
    state.editingId = null;
    render();
    showToast("更新しました");
  }

  function editedTextarea(field, original) {
    // Browsers normalize line endings in textarea values.
    return field.value === field.defaultValue ? original : field.value;
  }

  function openAddSheet() {
    state.focusReturn = document.activeElement;
    els.sheetOverlay.hidden = false;
    document.body.style.overflow = "hidden";
    renderColorOptions();
    requestAnimationFrame(() => els.newTitle.focus());
  }

  function formHasData() {
    return [els.newTitle, els.newPurpose, els.newDescription, els.newBody]
      .some(input => input.value.trim()) || state.newLabelColor !== labelColors[0].value;
  }

  function requestCloseAdd() {
    if (formHasData()) {
      openConfirmDialog({
        title: "入力内容を破棄しますか？",
        message: "入力した内容は保存されません。",
        confirmLabel: "破棄",
        danger: true,
        onConfirm: closeAddSheet
      });
    } else {
      closeAddSheet();
    }
  }

  function closeAddSheet() {
    els.sheetOverlay.hidden = true;
    document.body.style.overflow = "";
    resetAddForm();
    state.focusReturn?.focus?.();
  }

  function resetAddForm() {
    els.addForm.reset();
    state.newLabelColor = labelColors[0].value;
    els.titleField.classList.remove("invalid");
    els.titleError.hidden = true;
    renderColorOptions();
  }

  async function saveNewItem() {
    const title = els.newTitle.value.trim();
    if (!title) {
      els.titleField.classList.add("invalid");
      els.titleError.hidden = false;
      els.newTitle.focus();
      return;
    }
    const now = Date.now();
    const item = {
      id: createUniqueId(new Set(state.items.map(entry => entry.id))),
      title,
      purpose: els.newPurpose.value,
      description: els.newDescription.value,
      body: els.newBody.value,
      labelColor: state.newLabelColor,
      createdAt: now,
      updatedAt: now
    };
    if (!await persistItems([...state.items, item])) return;
    state.expanded.add(item.id);
    closeAddSheet();
    render();
    showToast("追加しました");
  }

  function clearSearch() {
    state.query = "";
    els.searchInput.value = "";
    els.searchClear.hidden = true;
    render();
    els.searchInput.focus();
  }

  function openDeleteDialog(item) {
    openConfirmDialog({
      title: "このプロンプトを削除しますか？",
      message: "削除した内容は元に戻せません。",
      confirmLabel: "削除",
      danger: true,
      onConfirm: async () => {
        if (!await persistItems(state.items.filter(entry => entry.id !== item.id))) return false;
        state.expanded.delete(item.id);
        if (state.editingId === item.id) state.editingId = null;
        render();
        showToast("削除しました");
      }
    });
  }

  function exportItems() {
    if (!state.items.length) {
      showToast("書き出す内容がありません");
      return;
    }
    const payload = {
      app: "puronputo-souko",
      version: 1,
      exportedAt: new Date().toISOString(),
      items: state.items
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `puronputo-souko-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("書き出しました");
  }

  function handleImportFile(event) {
    if (readError) return;
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (saving) {
        showToast("保存中です。もう一度読み込んでください");
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(reader.result);
      } catch (error) {
        showToast("読み込みに失敗しました（不正なファイル）");
        return;
      }

      const incoming = Array.isArray(parsed) ? parsed : parsed?.items;
      try {
        validateItems(incoming);
      } catch {
        showToast("読み込みに失敗しました（形式が不正です）");
        return;
      }
      if (!incoming.length) {
        showToast("読み込める内容がありませんでした");
        return;
      }

      openConfirmDialog({
        title: `${incoming.length}件のプロンプトを読み込みますか？`,
        message: "「追加」で今の内容に追加、「置き換え」ですべて入れ替えられます。",
        confirmLabel: "追加",
        onConfirm: async () => {
          const additions = normalizeItems(incoming, state.items);
          if (!await persistItems([...additions, ...state.items])) return false;
          render();
          showToast(`${additions.length}件追加しました`);
        }
      }, {
        extraButtonLabel: "置き換え",
        onExtra: async () => {
          if (!await persistItems(normalizeItems(incoming))) return false;
          state.expanded.clear();
          state.editingId = null;
          render();
          showToast(`${incoming.length}件で置き換えました`);
        }
      });
    };
    reader.onerror = () => showToast("ファイルを読み込めませんでした");
    reader.readAsText(file);
  }

  els.searchInput.addEventListener("input", () => {
    state.query = els.searchInput.value;
    els.searchClear.hidden = !state.query;
    render();
  });

  els.searchClear.addEventListener("click", clearSearch);

  els.searchToggle.addEventListener("click", () => {
    els.appHeader.classList.remove("compact");
    requestAnimationFrame(() => els.searchInput.focus());
  });

  els.sortButton.addEventListener("click", event => {
    event.stopPropagation();
    document.getElementById("sortMenu") ? closeSortMenu() : openSortMenu();
  });

  els.menuButton.addEventListener("click", event => {
    event.stopPropagation();
    document.getElementById("appMenu") ? closeAppMenu() : openAppMenu();
  });

  els.importFileInput.addEventListener("change", handleImportFile);

  els.addButton.addEventListener("click", openAddSheet);
  els.sheetClose.addEventListener("click", requestCloseAdd);
  els.cancelAdd.addEventListener("click", requestCloseAdd);
  els.saveAdd.addEventListener("click", saveNewItem);
  els.newTitle.addEventListener("input", () => {
    if (els.newTitle.value.trim()) {
      els.titleField.classList.remove("invalid");
      els.titleError.hidden = true;
    }
  });

  [els.newDescription, els.newBody].forEach(autoGrow);

  els.sheetOverlay.addEventListener("keydown", event => {
    if (event.key === "Escape") requestCloseAdd();
    trapFocus(event, els.sheetOverlay);
  });

  window.addEventListener("scroll", () => {
    const currentY = window.scrollY;
    const delta = currentY - state.lastScrollY;
    if (currentY > 90 && delta > 8 && document.activeElement !== els.searchInput) {
      els.appHeader.classList.add("compact");
    } else if (delta < -6 || currentY < 40) {
      els.appHeader.classList.remove("compact");
    }
    state.lastScrollY = currentY;
  }, { passive: true });

  window.addEventListener("resize", closeSortMenu);
  window.addEventListener("resize", closeAppMenu);

  if (readError) {
    [els.addButton, els.sortButton, els.menuButton, els.importFileInput].forEach(el => {
      el.disabled = true;
    });
  }
  renderColorOptions();
  render();
})();
