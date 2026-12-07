(() => {
  "use strict";

  const { config: { labelColors, sortOptions }, utils: { escapeHtml }, search: { getSnippet } } = globalThis.PromptSouko;

  function createUi(els, state, { onSelectColor, onSelectSort, onSortMenuClose, onExport }) {
    let toastTimer;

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

    function render(items, handleContentAction) {
      els.itemCount.textContent = state.query
        ? `${items.length}件 / 全${state.items.length}件`
        : `${state.items.length}件`;
      els.sortLabel.textContent = sortOptions.find(option => option.value === state.sort)?.label || "新しい順";

      if (state.items.length === 0) {
        els.contentArea.innerHTML = renderEmptyState();
        bindContentEvents(handleContentAction);
        return;
      }

      if (items.length === 0) {
        els.contentArea.innerHTML = renderNoResults();
        bindContentEvents(handleContentAction);
        return;
      }

      els.contentArea.innerHTML = `<div class="prompt-list">${items.map(renderCard).join("")}</div>`;
      bindContentEvents(handleContentAction);
    }

    function renderStorageError({ kind, detail }) {
      const accessDenied = kind === "access";
      const title = accessDenied ? "保存領域にアクセスできません" : "保存データを読み込めません";
      const recovery = accessDenied
        ? "ブラウザーのサイトデータへのアクセス設定を確認し、再読み込みしてください。"
        : "元の保存データを退避して形式を確認するか、別のブラウザープロファイルで正常なJSONバックアップを復元してください。";
      els.itemCount.textContent = "—";
      els.contentArea.innerHTML = `
        <div class="empty-state">
          <div class="empty-card" role="alert">
            <h2>${escapeHtml(title)}</h2>
            <p>${detail ? `${escapeHtml(detail)} ` : ""}データを保護するため、書き込みを停止しました。</p>
            <p>${escapeHtml(recovery)}</p>
          </div>
        </div>`;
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
          ${renderDetailRow("タイトル", item.title, "title")}
          ${renderDetailRow("用途", item.purpose, "purpose")}
          ${renderDetailRow("説明", item.description, "description")}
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

    function renderDetailRow(label, value, field) {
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
      // The HTML parser discards one newline immediately after each textarea tag.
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
            <textarea name="description" rows="3">
${escapeHtml(item.description)}</textarea>
          </div>
          <div class="field">
            <label>本文</label>
            <textarea name="body" rows="5">
${escapeHtml(item.body)}</textarea>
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

    function bindContentEvents(handleContentAction) {
      els.contentArea.querySelectorAll("[data-action]").forEach(button => {
        button.addEventListener("click", handleContentAction);
      });
      els.contentArea.querySelectorAll("textarea").forEach(autoGrow);
    }

    function selectEditColor(button) {
      const form = button.closest("form");
      form.querySelectorAll(".color-option").forEach(el => el.classList.remove("selected"));
      button.classList.add("selected");
      form.elements.labelColor.value = button.dataset.color;
    }

    function renderColorOptions() {
      els.newColorOptions.innerHTML = labelColors.map(color => `
        <button type="button" class="color-option ${color.value === state.newLabelColor ? "selected" : ""}"
          data-color="${color.value}" aria-label="${color.name}">
          <span style="background:${color.value}"></span>
        </button>`).join("");
      els.newColorOptions.querySelectorAll(".color-option").forEach(button => {
        button.addEventListener("click", () => {
          onSelectColor(button.dataset.color);
          renderColorOptions();
        });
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
      const run = async action => {
        if (await action() !== false && overlay.isConnected) close();
      };
      confirm.addEventListener("click", () => run(onConfirm));
      extraButton?.addEventListener("click", () => run(extra.onExtra));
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
                <pre class="full-body-text"></pre>
                <div class="full-body-title">${escapeHtml(item.title)}</div>
              </div>
            </div>
          </section>
        </div>`;

      const overlay = els.modalRoot.querySelector("[data-full-overlay]");
      overlay.querySelector(".full-body-text").textContent = item.body || "未入力";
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
        if (!copyWithSelection(text)) {
          showToast("コピーできませんでした");
          return;
        }
      }

      const original = button.innerHTML;
      button.innerHTML = `<span aria-hidden="true">✓</span>${button.classList.contains("action-button") ? "<span>完了</span>" : ""}`;
      setTimeout(() => { if (button.isConnected) button.innerHTML = original; }, 1000);
      showToast("コピーしました");
    }

    function copyWithSelection(text) {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      try {
        area.select();
        return document.execCommand("copy");
      } catch {
        return false;
      } finally {
        area.remove();
      }
    }

    function showToast(message) {
      clearTimeout(toastTimer);
      els.toast.textContent = message;
      els.toast.classList.add("show");
      toastTimer = setTimeout(() => els.toast.classList.remove("show"), 1800);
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
          onSelectSort(button.dataset.sort);
          closeSortMenu();
          onSortMenuClose();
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
        onExport();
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

    function autoGrow(textarea) {
      const resize = () => {
        textarea.style.height = "auto";
        textarea.style.height = `${Math.min(textarea.scrollHeight, 360)}px`;
      };
      textarea.addEventListener("input", resize);
      resize();
    }

    return {
      render, renderStorageError, selectEditColor, renderColorOptions, openConfirmDialog, openFullModal,
      trapFocus, copyText, showToast, openSortMenu, closeSortMenu, openAppMenu, closeAppMenu, autoGrow
    };
  }

  globalThis.PromptSouko.createUi = createUi;
})();
