
    (() => {
      "use strict";

      const STORAGE_KEY = "puronputo-souko-items";
      const SORT_KEY = "puronputo-souko-sort";

      const labelColors = [
        { name: "グレー", value: "#a69d92", text: "#332d27" },
        { name: "オレンジ", value: "#e9a14a", text: "#4a2d12" },
        { name: "赤", value: "#d98272", text: "#4b2019" },
        { name: "黄色", value: "#e4c85f", text: "#443811" },
        { name: "グリーン", value: "#8fae6f", text: "#20351a" },
        { name: "青緑", value: "#74aaa0", text: "#153b36" },
        { name: "青", value: "#82a9c5", text: "#173345" },
        { name: "紫", value: "#a697bd", text: "#30233f" }
      ];

      const sortOptions = [
        { value: "created-desc", label: "新しい順" },
        { value: "updated-desc", label: "更新順" },
        { value: "title-asc", label: "タイトル順" },
        { value: "purpose-asc", label: "用途順" }
      ];

      const state = {
        items: loadItems(),
        sort: loadSort(),
        query: "",
        expanded: new Set(),
        editingId: null,
        newLabelColor: labelColors[0].value,
        lastScrollY: window.scrollY,
        focusReturn: null,
        toastTimer: null
      };

      const els = {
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

      function loadSort() {
        const saved = localStorage.getItem(SORT_KEY);
        return sortOptions.some(option => option.value === saved) ? saved : "created-desc";
      }

      function saveItems() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
        } catch (error) {
          console.error("保存に失敗しました。", error);
          showToast("保存に失敗しました");
        }
      }

      function saveSort() {
        try { localStorage.setItem(SORT_KEY, state.sort); }
        catch (error) { console.warn("並び順を保存できませんでした。", error); }
      }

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

      function highlight(value, query) {
        const text = String(value || "");
        if (!query) return escapeHtml(text);
        const index = text.toLocaleLowerCase("ja").indexOf(query.toLocaleLowerCase("ja"));
        if (index < 0) return escapeHtml(text);
        const before = text.slice(0, index);
        const match = text.slice(index, index + query.length);
        const after = text.slice(index + query.length);
        return `${escapeHtml(before)}<mark>${escapeHtml(match)}</mark>${escapeHtml(after)}`;
      }

      function getSnippet(item, query) {
        if (!query) return "";
        const fields = [item.title, item.purpose, item.description, item.body];
        const lowerQuery = query.toLocaleLowerCase("ja");
        for (const field of fields) {
          const text = String(field || "");
          const index = text.toLocaleLowerCase("ja").indexOf(lowerQuery);
          if (index >= 0) {
            const start = Math.max(0, index - 28);
            const end = Math.min(text.length, index + query.length + 45);
            const prefix = start > 0 ? "…" : "";
            const suffix = end < text.length ? "…" : "";
            return prefix + text.slice(start, end).replace(/\s+/g, " ") + suffix;
          }
        }
        return "";
      }

      function getVisibleItems() {
        const query = state.query.trim().toLocaleLowerCase("ja");
        let items = state.items.filter(item => {
          if (!query) return true;
          return [item.title, item.purpose, item.description, item.body]
            .some(value => String(value || "").toLocaleLowerCase("ja").includes(query));
        });

        items = [...items].sort((a, b) => {
          switch (state.sort) {
            case "updated-desc": return b.updatedAt - a.updatedAt;
            case "title-asc": return a.title.localeCompare(b.title, "ja");
            case "purpose-asc":
              return (a.purpose || "　").localeCompare(b.purpose || "　", "ja") ||
                a.title.localeCompare(b.title, "ja");
            case "created-desc":
            default: return b.createdAt - a.createdAt;
          }
        });

        return items;
      }

      function render() {
        const items = getVisibleItems();
        els.itemCount.textContent = state.query
          ? `${items.length}件 / 全${state.items.length}件`
          : `${state.items.length}件`;
        els.sortLabel.textContent = sortOptions.find(option => option.value === state.sort)?.label || "新しい順";

        if (state.items.length === 0) {
          els.contentArea.innerHTML = renderEmptyState();
          bindContentEvents();
          return;
        }

        if (items.length === 0) {
          els.contentArea.innerHTML = renderNoResults();
          bindContentEvents();
          return;
        }

        els.contentArea.innerHTML = `<div class="prompt-list">${items.map(renderCard).join("")}</div>`;
        bindContentEvents();
      }

      function renderEmptyState() {
        return `
          <div class="empty-state">
            <div class="empty-card">
              <svg viewBox="0 0 120 100" width="120" height="100" aria-hidden="true">
                <path d="M18 42 60 14l42 28v46H18z" fill="#8a6240"/>
                <path d="M28 45h64v43H28z" fill="#d2ad83"/>
                <path d="M50 56h20v32H50z" fill="#60442f"/>
                <path d="M88 13c15 0 20 12 17 23-12 0-23-7-23-17 0-3 3-6 6-6Z" fill="#668348"/>
                <path d="M91 18c-6 8-8 15-7 25" fill="none" stroke="#486333" stroke-width="4" stroke-linecap="round"/>
                <path d="M8 88c16-9 30-8 44 0M68 88c13-8 27-7 44 0" fill="none" stroke="#8fae6f" stroke-width="5" stroke-linecap="round"/>
              </svg>
              <h2>まだプロンプトがありません</h2>
              <p>よく使うプロンプトを登録すると、<br>すぐに検索してコピーできます。</p>
              <button class="primary-button" data-action="open-add">最初のプロンプトを追加</button>
            </div>
          </div>`;
      }

      function renderNoResults() {
        return `
          <div class="no-results">
            <div class="empty-card">
              <h2>「${escapeHtml(state.query)}」に一致するプロンプトはありません。</h2>
              <p>検索語を短くするか、別の言葉でお試しください。</p>
              <button class="secondary-button" data-action="clear-search">検索条件をクリア</button>
            </div>
          </div>`;
      }

      function renderCard(item) {
        const expanded = state.expanded.has(item.id);
        const editing = state.editingId === item.id;
        const snippet = getSnippet(item, state.query);
        const chip = item.purpose
          ? `<span class="purpose-chip" style="background:${escapeHtml(item.labelColor)};color:${getTextColor(item.labelColor)}">${highlight(item.purpose, state.query)}</span>`
          : "";

        return `
          <article class="prompt-card ${expanded ? "expanded" : ""}" data-id="${escapeHtml(item.id)}">
            <div class="card-head">
              <div class="card-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M3 7h6l2 2h10v10H3z"/><path d="M7 5h6l2 2"/>
                </svg>
              </div>
              <div class="card-main">
                <div class="card-title-line">
                  <h2 class="card-title">${highlight(item.title, state.query)}</h2>
                  ${chip}
                </div>
                ${snippet && state.query ? `<div class="match-snippet">${highlight(snippet, state.query)}</div>` : ""}
              </div>
              <button class="expand-button" data-action="toggle" aria-label="${expanded ? "カードを閉じる" : "カードを開く"}" aria-expanded="${expanded}">
                <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="m6 9 6 6 6-6"/>
                </svg>
              </button>
            </div>
            ${expanded ? (editing ? renderEditForm(item) : renderDetails(item)) : ""}
          </article>`;
      }

      function renderDetails(item) {
        return `
          <div class="card-details">
            ${renderDetailRow("タイトル", item.title, "title", item)}
            ${renderDetailRow("用途", item.purpose, "purpose", item)}
            ${renderDetailRow("説明", item.description, "description", item)}
            ${renderBodyRow(item)}
            <div class="card-actions">
              <button class="action-button action-copy" data-action="copy-body">
                ${copyIcon()}<span>コピー</span>
              </button>
              <button class="action-button action-edit" data-action="edit">
                ${editIcon()}<span>編集</span>
              </button>
              <button class="action-button action-delete" data-action="delete">
                ${deleteIcon()}<span>削除</span>
              </button>
            </div>
          </div>`;
      }

      function renderDetailRow(label, value, field, item) {
        const hasValue = String(value || "").length > 0;
        return `
          <div class="detail-row">
            <div class="detail-label-row">
              <span class="detail-label">${label}</span>
              ${hasValue ? `<button class="copy-mini" data-action="copy-field" data-field="${field}" aria-label="${label}をコピー">${copyIcon()}</button>` : ""}
            </div>
            <p class="detail-value ${hasValue ? "" : "empty"}">${hasValue ? highlight(value, state.query) : "未入力"}</p>
          </div>`;
      }

      function renderBodyRow(item) {
        const hasValue = item.body.length > 0;
        const isLong = item.body.split("\n").length > 3 || item.body.length > 150;
        return `
          <div class="detail-row">
            <div class="detail-label-row">
              <span class="detail-label">本文</span>
              ${hasValue ? `<button class="copy-mini" data-action="copy-field" data-field="body" aria-label="本文をコピー">${copyIcon()}</button>` : ""}
            </div>
            <div class="body-preview-wrap">
              <p class="detail-value body-preview ${hasValue ? "" : "empty"}">${hasValue ? highlight(item.body, state.query) : "未入力"}</p>
              ${hasValue && isLong ? `<button class="view-full" data-action="view-full">全文を見る</button>` : ""}
            </div>
          </div>`;
      }

      function renderEditForm(item) {
        return `
          <form class="edit-form" data-edit-form>
            <div class="field">
              <label>タイトル *</label>
              <input name="title" value="${escapeHtml(item.title)}" />
              <p class="field-error" data-edit-error hidden>タイトルを入力してください。</p>
            </div>
            <div class="field">
              <label>用途</label>
              <input name="purpose" value="${escapeHtml(item.purpose)}" />
            </div>
            <div class="field">
              <label>説明</label>
              <textarea name="description" rows="3">${escapeHtml(item.description)}</textarea>
            </div>
            <div class="field">
              <label>本文</label>
              <textarea name="body" rows="5">${escapeHtml(item.body)}</textarea>
            </div>
            <div class="field">
              <label>用途ラベル色</label>
              <div class="color-options" data-edit-colors>
                ${labelColors.map(color => `
                  <button type="button" class="color-option ${color.value === item.labelColor ? "selected" : ""}"
                    data-action="select-edit-color" data-color="${color.value}" aria-label="${color.name}">
                    <span style="background:${color.value}"></span>
                  </button>`).join("")}
              </div>
              <input type="hidden" name="labelColor" value="${escapeHtml(item.labelColor)}" />
            </div>
            <div class="edit-actions">
              <button type="button" class="secondary-button" data-action="cancel-edit">キャンセル</button>
              <button type="button" class="primary-button" data-action="save-edit">保存</button>
            </div>
          </form>`;
      }

      function getTextColor(hex) {
        const color = labelColors.find(color => color.value.toLowerCase() === String(hex).toLowerCase());
        return color?.text || "#332d27";
      }

      function copyIcon() {
        return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/></svg>`;
      }

      function editIcon() {
        return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="m4 16-1 5 5-1L19 9l-4-4Z"/><path d="m14 6 4 4"/></svg>`;
      }

      function deleteIcon() {
        return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13"/><path d="M10 11v5M14 11v5"/></svg>`;
      }

      function bindContentEvents() {
        els.contentArea.querySelectorAll("[data-action]").forEach(button => {
          button.addEventListener("click", handleContentAction);
        });
        els.contentArea.querySelectorAll("textarea").forEach(autoGrow);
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

      function selectEditColor(button) {
        const form = button.closest("form");
        form.querySelectorAll(".color-option").forEach(el => el.classList.remove("selected"));
        button.classList.add("selected");
        form.elements.labelColor.value = button.dataset.color;
      }

      function saveEdit(card, item) {
        const form = card.querySelector("[data-edit-form]");
        const title = form.elements.title.value.trim();
        const error = form.querySelector("[data-edit-error]");
        if (!title) {
          error.hidden = false;
          form.elements.title.focus();
          return;
        }
        error.hidden = true;
        item.title = title;
        item.purpose = form.elements.purpose.value;
        item.description = form.elements.description.value;
        item.body = form.elements.body.value;
        item.labelColor = form.elements.labelColor.value;
        item.updatedAt = Date.now();
        state.editingId = null;
        saveItems();
        render();
        showToast("更新しました");
      }

      function renderColorOptions() {
        els.newColorOptions.innerHTML = labelColors.map(color => `
          <button type="button" class="color-option ${color.value === state.newLabelColor ? "selected" : ""}"
            data-color="${color.value}" aria-label="${color.name}">
            <span style="background:${color.value}"></span>
          </button>`).join("");
        els.newColorOptions.querySelectorAll(".color-option").forEach(button => {
          button.addEventListener("click", () => {
            state.newLabelColor = button.dataset.color;
            renderColorOptions();
          });
        });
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

      function saveNewItem() {
        const title = els.newTitle.value.trim();
        if (!title) {
          els.titleField.classList.add("invalid");
          els.titleError.hidden = false;
          els.newTitle.focus();
          return;
        }
        const now = Date.now();
        const item = {
          id: cryptoRandomId(),
          title,
          purpose: els.newPurpose.value,
          description: els.newDescription.value,
          body: els.newBody.value,
          labelColor: state.newLabelColor,
          createdAt: now,
          updatedAt: now
        };
        state.items.push(item);
        state.expanded.add(item.id);
        saveItems();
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
          onConfirm: () => {
            state.items = state.items.filter(entry => entry.id !== item.id);
            state.expanded.delete(item.id);
            if (state.editingId === item.id) state.editingId = null;
            saveItems();
            render();
            showToast("削除しました");
          }
        });
      }

      function openConfirmDialog({ title, message, confirmLabel, danger = false, onConfirm }, extra = null) {
        const previousFocus = document.activeElement;
        els.modalRoot.innerHTML = `
          <div class="modal-overlay" data-dialog-overlay>
            <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="confirmTitle">
              <h2 id="confirmTitle">${escapeHtml(title)}</h2>
              <p>${escapeHtml(message)}</p>
              <div class="dialog-actions">
                <button class="secondary-button" data-dialog-cancel>キャンセル</button>
                ${extra ? `<button class="secondary-button" data-dialog-extra>${escapeHtml(extra.extraButtonLabel)}</button>` : ""}
                <button class="${danger ? "danger-button" : "primary-button"}" data-dialog-confirm>${escapeHtml(confirmLabel)}</button>
              </div>
            </div>
          </div>`;
        const overlay = els.modalRoot.querySelector("[data-dialog-overlay]");
        const cancel = els.modalRoot.querySelector("[data-dialog-cancel]");
        const confirm = els.modalRoot.querySelector("[data-dialog-confirm]");
        const extraButton = els.modalRoot.querySelector("[data-dialog-extra]");

        const close = () => {
          els.modalRoot.innerHTML = "";
          previousFocus?.focus?.();
        };

        cancel.addEventListener("click", close);
        confirm.addEventListener("click", () => { close(); onConfirm(); });
        extraButton?.addEventListener("click", () => { close(); extra.onExtra(); });
        overlay.addEventListener("keydown", event => trapFocus(event, overlay));
        requestAnimationFrame(() => cancel.focus());
      }

      function openFullModal(item) {
        const previousFocus = document.activeElement;
        els.modalRoot.innerHTML = `
          <div class="modal-overlay" data-full-overlay>
            <section class="modal" role="dialog" aria-modal="true" aria-labelledby="fullTitle">
              <div class="modal-head">
                <h2 id="fullTitle">本文</h2>
                <button class="icon-button" data-close-full aria-label="全文表示を閉じる">×</button>
              </div>
              <div class="modal-content">
                <div class="full-body-box">
                  <button class="copy-mini full-copy" data-copy-full aria-label="本文をコピー">${copyIcon()}</button>
                  <pre class="full-body-text">${escapeHtml(item.body || "未入力")}</pre>
                  <div class="full-body-title">${escapeHtml(item.title)}</div>
                </div>
              </div>
            </section>
          </div>`;

        const overlay = els.modalRoot.querySelector("[data-full-overlay]");
        const closeButton = els.modalRoot.querySelector("[data-close-full]");
        const copyButton = els.modalRoot.querySelector("[data-copy-full]");
        let startY = null;

        const close = () => {
          els.modalRoot.innerHTML = "";
          previousFocus?.focus?.();
        };

        closeButton.addEventListener("click", close);
        copyButton.addEventListener("click", () => copyText(item.body || "", copyButton));
        overlay.addEventListener("keydown", event => {
          if (event.key === "Escape") close();
          trapFocus(event, overlay);
        });
        overlay.addEventListener("touchstart", event => { startY = event.touches[0].clientY; }, { passive: true });
        overlay.addEventListener("touchend", event => {
          if (startY !== null && event.changedTouches[0].clientY - startY > 90) close();
          startY = null;
        }, { passive: true });
        requestAnimationFrame(() => closeButton.focus());
      }

      function trapFocus(event, container) {
        if (event.key !== "Tab") return;
        const focusable = [...container.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )];
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first.focus();
        }
      }

      async function copyText(text, button) {
        if (!text) {
          showToast("コピーする内容がありません");
          return;
        }
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const area = document.createElement("textarea");
          area.value = text;
          area.style.position = "fixed";
          area.style.opacity = "0";
          document.body.appendChild(area);
          area.select();
          document.execCommand("copy");
          area.remove();
        }

        const original = button.innerHTML;
        button.innerHTML = `<span aria-hidden="true">✓</span>${button.classList.contains("action-button") ? "<span>完了</span>" : ""}`;
        setTimeout(() => { if (button.isConnected) button.innerHTML = original; }, 1000);
        showToast("コピーしました");
      }

      function showToast(message) {
        clearTimeout(state.toastTimer);
        els.toast.textContent = message;
        els.toast.classList.add("show");
        state.toastTimer = setTimeout(() => els.toast.classList.remove("show"), 1800);
      }

      function openSortMenu() {
        closeSortMenu();
        const rect = els.sortButton.getBoundingClientRect();
        const menu = document.createElement("div");
        menu.className = "sort-menu";
        menu.id = "sortMenu";
        menu.setAttribute("role", "menu");
        menu.style.top = `${rect.bottom + 6}px`;
        menu.style.left = `${Math.min(window.innerWidth - 202, Math.max(10, rect.right - 190))}px`;
        menu.innerHTML = sortOptions.map(option => `
          <button class="sort-item" role="menuitemradio" aria-checked="${state.sort === option.value}"
            data-sort="${option.value}">
            <span>${option.label}</span>
            <span class="sort-check">${state.sort === option.value ? "✓" : ""}</span>
          </button>`).join("");
        document.body.appendChild(menu);
        els.sortButton.setAttribute("aria-expanded", "true");

        menu.querySelectorAll("[data-sort]").forEach(button => {
          button.addEventListener("click", () => {
            state.sort = button.dataset.sort;
            saveSort();
            closeSortMenu();
            render();
          });
        });

        setTimeout(() => document.addEventListener("click", outsideSortClick), 0);
      }

      function outsideSortClick(event) {
        const menu = document.getElementById("sortMenu");
        if (!menu) return;
        if (!menu.contains(event.target) && event.target !== els.sortButton) closeSortMenu();
      }

      function closeSortMenu() {
        document.getElementById("sortMenu")?.remove();
        els.sortButton.setAttribute("aria-expanded", "false");
        document.removeEventListener("click", outsideSortClick);
      }

      function openAppMenu() {
        closeAppMenu();
        const rect = els.menuButton.getBoundingClientRect();
        const menu = document.createElement("div");
        menu.className = "sort-menu";
        menu.id = "appMenu";
        menu.setAttribute("role", "menu");
        menu.style.top = `${rect.bottom + 6}px`;
        menu.style.left = `${Math.min(window.innerWidth - 202, Math.max(10, rect.right - 190))}px`;
        menu.innerHTML = `
          <button class="sort-item" role="menuitem" data-action="export">
            <span>書き出し（JSON）</span>
          </button>
          <button class="sort-item" role="menuitem" data-action="import">
            <span>読み込み（JSON）</span>
          </button>`;
        document.body.appendChild(menu);
        els.menuButton.setAttribute("aria-expanded", "true");

        menu.querySelector('[data-action="export"]').addEventListener("click", () => {
          closeAppMenu();
          exportItems();
        });
        menu.querySelector('[data-action="import"]').addEventListener("click", () => {
          closeAppMenu();
          els.importFileInput.click();
        });

        setTimeout(() => document.addEventListener("click", outsideAppMenuClick), 0);
      }

      function outsideAppMenuClick(event) {
        const menu = document.getElementById("appMenu");
        if (!menu) return;
        if (!menu.contains(event.target) && event.target !== els.menuButton) closeAppMenu();
      }

      function closeAppMenu() {
        document.getElementById("appMenu")?.remove();
        els.menuButton.setAttribute("aria-expanded", "false");
        document.removeEventListener("click", outsideAppMenuClick);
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
        const file = event.target.files && event.target.files[0];
        event.target.value = "";
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
          let parsed;
          try {
            parsed = JSON.parse(reader.result);
          } catch (error) {
            showToast("読み込みに失敗しました（不正なファイル）");
            return;
          }

          const incomingRaw = Array.isArray(parsed) ? parsed : parsed?.items;
          if (!Array.isArray(incomingRaw)) {
            showToast("読み込みに失敗しました（形式が不正です）");
            return;
          }

          const incoming = incomingRaw.map(normalizeItem).filter(Boolean);
          if (!incoming.length) {
            showToast("読み込める内容がありませんでした");
            return;
          }

          openConfirmDialog({
            title: `${incoming.length}件のプロンプトを読み込みますか？`,
            message: "「追加」で今の内容に追加、「置き換え」ですべて入れ替えられます。",
            confirmLabel: "追加",
            onConfirm: () => {
              const existingIds = new Set(state.items.map(entry => entry.id));
              incoming.forEach(entry => {
                if (existingIds.has(entry.id)) entry.id = cryptoRandomId();
              });
              state.items = [...incoming, ...state.items];
              saveItems();
              render();
              showToast(`${incoming.length}件追加しました`);
            }
          }, {
            extraButtonLabel: "置き換え",
            onExtra: () => {
              state.items = incoming;
              state.expanded.clear();
              saveItems();
              render();
              showToast(`${incoming.length}件で置き換えました`);
            }
          });
        };
        reader.onerror = () => showToast("ファイルを読み込めませんでした");
        reader.readAsText(file);
      }

      function autoGrow(textarea) {
        const resize = () => {
          textarea.style.height = "auto";
          textarea.style.height = `${Math.min(textarea.scrollHeight, 360)}px`;
        };
        textarea.addEventListener("input", resize);
        resize();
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

      renderColorOptions();
      render();
    })();
  