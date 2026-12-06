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

  globalThis.PromptSouko = { config: { STORAGE_KEY, SORT_KEY, labelColors, sortOptions } };
})();
