"use strict";
// Controls shared by the options page and the popup
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};
const check = (text, checked, onchange) => {
  const box = el("input", { type: "checkbox", checked, onchange: () => onchange(box.checked) });
  return el("label", {}, box, " " + text);
};
function length(text, value, onchange) {
  const preset = [3, 5, 10].includes(value);
  const number = el("input", { type: "number", min: 1, max: 600, value, hidden: preset });
  const select = el("select", {}, ...[3, 5, 10].map((n) => el("option", { value: n }, n + "s")),
    el("option", { value: "custom" }, "Custom"));
  select.value = preset ? value : "custom";
  select.onchange = () => {
    number.hidden = select.value !== "custom";
    if (number.hidden) onchange(Number(select.value));
  };
  number.onchange = () => {
    const n = Math.round(Number(number.value));
    if (n >= 1 && n <= 600) onchange(n);
  };
  return el("label", {}, text + " ", select, " ", number);
}
