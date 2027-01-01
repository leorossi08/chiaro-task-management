// Applies the saved theme before the first paint, to avoid a flash.
(function () {
  var theme;
  try {
    theme = localStorage.getItem("chiaro.theme");
  } catch (e) {}
  if (theme !== "light" && theme !== "dark") {
    theme = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  document.documentElement.dataset.theme = theme;
  try {
    document.documentElement.dataset.tone = localStorage.getItem("chiaro.tone." + theme) || "";
    var scene = localStorage.getItem("chiaro.scene");
    if (scene) document.documentElement.dataset.scene = scene;
    var fontSize = localStorage.getItem("chiaro.fontSize");
    if (fontSize === "small" || fontSize === "medium" || fontSize === "large") {
      document.documentElement.dataset.fontSize = fontSize;
    }
  } catch (e) {}
})();
