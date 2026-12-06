(() => {
  "use strict";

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

  function getVisibleItems(allItems, queryText, sort) {
    const query = queryText.trim().toLocaleLowerCase("ja");
    let items = allItems.filter(item => {
      if (!query) return true;
      return [item.title, item.purpose, item.description, item.body]
        .some(value => String(value || "").toLocaleLowerCase("ja").includes(query));
    });

    items = [...items].sort((a, b) => {
      switch (sort) {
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

  globalThis.PromptSouko.search = { getSnippet, getVisibleItems };
})();
