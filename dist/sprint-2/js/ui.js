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


  /* --- added in later sprints -------------------------------------- */

  // A text field that calls onInput on every keystroke. Used by US31, US39.
  function searchField(placeholder, value, onInput) {
    var f = el("input.input.search", {
      type: "search",
      placeholder: placeholder,
      value: value || "",
      "aria-label": placeholder
    });
    f.addEventListener("input", function () { onInput(f.value); });
    return f;
  }

  // An on and off switch. Used by US34 and the module settings in US36/US37.
  function toggle(on, label, onChange, disabled) {
    return el("button.toggle-row", {
      type: "button",
      role: "switch",
      "aria-checked": String(!!on),
      disabled: !!disabled,
      onclick: function () { onChange(!on); }
    }, [
      el("span.toggle-label", { text: label }),
      el("span.switch" + (on ? ".is-on" : ""), {}, [el("span.knob")])
    ]);
  }

  // A small message at the top of the screen that clears itself.
  // US33 uses it when the browser will not show a system notification.
  var toastHost = null;
  // action is optional: { label: "Undo", run: function () {} }. Used by US54.
  function toast(title, body, ms, action) {
    if (!toastHost || !toastHost.parentNode) {
      toastHost = el("div.toast-host", { "aria-live": "polite" });
      document.body.appendChild(toastHost);
    }
    var t = el("div.toast" + (action ? ".has-action" : ""), { role: "status" }, [
      el("div.toast-text", {}, [
        el("p.toast-title", { text: title }),
        body ? el("p.toast-body", { text: body }) : null
      ]),
      action ? el("button.toast-action", {
        type: "button",
        text: action.label,
        onclick: function (e) {
          e.stopPropagation();
          t.remove();
          action.run();
        }
      }) : null
    ]);
    toastHost.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.remove(); }, ms || 8000);
    t.addEventListener("click", function () { t.remove(); });
    return t;
  }

  /* Deleting one task, habit, expense or note.
     Before Sprint 5 the app asks first. From Sprint 5 (US54) it deletes
     straight away and offers Undo for a few seconds, which is faster and
     forgives a mistaken tap. doDelete must return what state.js removed.  */
  function removeWithUndo(question, doneLabel, doDelete, after) {
    if (!App.has("US54")) {
      confirmThen(question, function () { doDelete(); if (after) after(); });
      return;
    }
    var removed = doDelete();
    if (after) after();
    toast(doneLabel, null, 6000, {
      label: "Undo",
      run: function () { App.state.restoreItem(removed); }
    });
  }

  return {
    el: el,
    searchField: searchField,
    toggle: toggle,
    toast: toast,
    removeWithUndo: removeWithUndo,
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
