/* ===========================================================================
   ui.js
   Small helpers for building DOM nodes, plus the sheet used by every form.

   There is no template language here on purpose. el() is the only thing a
   new team member needs to learn before they can read every view.
   =========================================================================== */

var App = window.App || {};
window.App = App;

App.ui = (function () {

  /* el("div.card", { onclick: fn }, [child, "text"])
     The tag string accepts "tag.class.class" or just "tag".            */
  function el(spec, attrs, children) {
    var parts = String(spec).split(".");
    var node = document.createElement(parts[0] || "div");
    for (var i = 1; i < parts.length; i++) node.classList.add(parts[i]);

    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k.slice(0, 2) === "on" && typeof v === "function") {
        node.addEventListener(k.slice(2), v);
      } else if (k === "text") {
        node.textContent = v;
      } else if (k === "html") {
        node.innerHTML = v;
      } else if (k === "value") {
        node.value = v;
      } else if (v === true) {
        node.setAttribute(k, "");
      } else {
        node.setAttribute(k, v);
      }
    });

    append(node, children);
    return node;
  }

  function append(node, children) {
    if (children === null || children === undefined || children === false) return;
    if (Array.isArray(children)) {
      children.forEach(function (c) { append(node, c); });
      return;
    }
    if (children instanceof Node) {
      node.appendChild(children);
      return;
    }
    node.appendChild(document.createTextNode(String(children)));
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  function money(n) {
    var sign = n < 0 ? "-" : "";
    return sign + Math.abs(Number(n)).toFixed(2);
  }

  /* --- shared pieces ------------------------------------------------- */

  function sectionLabel(textValue) {
    return el("p.section-label", { text: textValue });
  }

  function emptyState(title, body) {
    return el("div.empty", {}, [
      el("p.empty-title", { text: title }),
      el("p.empty-body", { text: body })
    ]);
  }

  // Marks a place where a later sprint adds functionality. Keeping these
  // visible stops the running app from implying more is finished than is.
  function laterNote(textValue) {
    return el("p.later-note", { text: textValue });
  }

  function button(label, onClick, variant) {
    return el("button.btn" + (variant ? "." + variant : ""), {
      type: "button",
      onclick: onClick,
      text: label
    });
  }

  function field(label, control, hint) {
    return el("div.field", {}, [
      el("label.section-label", { text: label }),
      control,
      hint ? el("p.hint", { text: hint }) : null
    ]);
  }

  function input(attrs) {
    return el("input.input", Object.assign({ type: "text" }, attrs || {}));
  }

  function textarea(attrs) {
    return el("textarea.input.textarea", attrs || {});
  }

  /* A row of mutually exclusive choices. options is
     [{ label: "High", value: "high" }, ...]                            */
  function choiceRow(options, value, onChange) {
    var row = el("div.choices");
    options.forEach(function (opt) {
      var active = String(opt.value) === String(value);
      var b = el("button.choice" + (active ? ".is-active" : ""), {
        type: "button",
        text: opt.label,
        onclick: function () { onChange(opt.value); }
      });
      row.appendChild(b);
    });
    return row;
  }

  /* --- the form sheet ------------------------------------------------
     Every create and edit form in the app opens in this. One place to
     change if the interaction ever needs to become a full screen.      */
  var sheetHost = null;

  function openSheet(title, buildBody) {
    closeSheet();

    var body = el("div.sheet-body");
    var sheet = el("div.sheet", {}, [
      el("div.sheet-head", {}, [
        el("h2.sheet-title", { text: title }),
        el("button.sheet-close", {
          type: "button",
          "aria-label": "Close",
          text: "\u00d7",
          onclick: closeSheet
        })
      ]),
      body
    ]);

    sheetHost = el("div.scrim", {
      onclick: function (e) { if (e.target === sheetHost) closeSheet(); }
    }, [sheet]);

    document.body.appendChild(sheetHost);
    document.body.classList.add("is-locked");
    buildBody(body, closeSheet);

    var firstInput = body.querySelector("input, textarea");
    if (firstInput) firstInput.focus();
  }

  function closeSheet() {
    if (!sheetHost) return;
    sheetHost.remove();
    sheetHost = null;
    document.body.classList.remove("is-locked");
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeSheet();
  });

  function confirmThen(message, onYes) {
    if (window.confirm(message)) onYes();
  }

  return {
    el: el,
    clear: clear,
    money: money,
    sectionLabel: sectionLabel,
    emptyState: emptyState,
    laterNote: laterNote,
    button: button,
    field: field,
    input: input,
    textarea: textarea,
    choiceRow: choiceRow,
    openSheet: openSheet,
    closeSheet: closeSheet,
    confirmThen: confirmThen
  };
})();
