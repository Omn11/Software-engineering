/* ===========================================================================
   views/notes.js
   US28 Create, US29 Edit, US30 Delete     Sprint 2
   US31 Search Notes                       Sprint 3
   =========================================================================== */

var App = window.App || {};
window.App = App;
App.views = App.views || {};

(function () {
  var el = App.ui.el;
  var ui = App.ui;
  var S = App.state;
  var sh = App.shared;

  var search = ""; // in memory only

  // US31: matches the title or the body, ignoring case.
  function matches(n, q) {
    if (!q) return true;
    q = q.toLowerCase();
    return n.title.toLowerCase().indexOf(q) !== -1 ||
           (n.body || "").toLowerCase().indexOf(q) !== -1;
  }

  function noteCard(n) {
    var fresh = S.isRecent && S.isRecent(n.id) ? ".is-fresh" : "";
    return el("div.card.is-clickable" + fresh, {
      role: "button", tabindex: "0",
      onclick: function () { noteForm(n.id); },
      onkeydown: function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); noteForm(n.id); }
      }
    }, [
      el("p.card-strong", { text: n.title }),
      n.body ? el("p.note-body", { text: n.body }) : null
    ]);
  }

  function notes() {
    var d = S.get();
    var node = el("div.pad");

    if (!d.notes.length) {
      node.appendChild(ui.emptyState(
        "No notes yet",
        "Use the button in the corner to write the first one."
      ));
      return node;
    }

    var list = el("div");
    function paint() {
      ui.clear(list);
      var shown = d.notes.filter(function (n) { return matches(n, search); });
      if (search) {
        list.appendChild(el("p.meta.result-count", {
          text: shown.length + (shown.length === 1 ? " note" : " notes")
        }));
      }
      if (!shown.length) {
        list.appendChild(ui.emptyState("No matching notes", "Try a different word."));
        return;
      }
      shown.forEach(function (n) { list.appendChild(noteCard(n)); });
    }

    if (App.has("US31")) {
      node.appendChild(ui.searchField("Search notes", search, function (v) {
        search = v;
        paint();
      }));
    }
    node.appendChild(list);
    paint();

    var note = sh.later(["US31"], "Searching notes comes in a later version.");
    if (note) node.appendChild(note);
    return node;
  }

  function noteForm(noteId) {
    var existing = noteId
      ? S.get().notes.filter(function (n) { return n.id === noteId; })[0]
      : null;

    ui.openSheet(existing ? "Edit note" : "New note", function (body, close) {
      var titleInput = ui.input({ placeholder: "Title", value: existing ? existing.title : "" });
      var bodyInput = ui.textarea({
        placeholder: "Write anything you want to keep.",
        value: existing ? existing.body : ""
      });

      function save() {
        var title = titleInput.value.trim();
        if (!title) { titleInput.focus(); return; }
        if (existing) S.updateNote(existing.id, { title: title, body: bodyInput.value.trim() });
        else S.addNote({ title: title, body: bodyInput.value.trim() });
        close();
      }

      body.appendChild(ui.field("Title", titleInput));
      body.appendChild(ui.field("Note", bodyInput));
      body.appendChild(ui.button(existing ? "Save changes" : "Save note", save));

      if (existing) {
        body.appendChild(ui.button("Delete note", function () {
          ui.removeWithUndo("Delete this note?", "Note deleted",
            function () { return S.deleteNote(existing.id); }, close);
        }, "danger"));
      }
    });
  }

  App.views.notes = notes;
  App.views.noteForm = noteForm;
  App.views._notesSearch = function (v) { if (v !== undefined) search = v; return search; };
})();
