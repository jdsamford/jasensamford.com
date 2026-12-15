// Song picks page: each band member ticks the songs they want to play; picks
// save as they go, and the tally shows how many people want each song.
(function () {
  var app = document.querySelector(".picks-app");
  var data = window.LASTWALTZ_SONGS;
  var core = window.SongVote;
  if (!app || !data || !core || !window.LastWaltz) return;
  var rpc = window.LastWaltz.rpc;
  var escapeHtml = window.LastWaltz.escapeHtml;
  var NAME_KEY = "lastwaltz_name";

  var nameInput = app.querySelector("#picks-name");
  var notesInput = app.querySelector("#picks-notes");
  var list = app.querySelector(".picks-list");
  var hint = app.querySelector(".picks-hint");
  var status = app.querySelector(".picks-status");
  var tallyList = app.querySelector(".picks-tally");
  var tallyNote = app.querySelector(".picks-tally-note");

  var members = []; // decoded rows for this show
  var saveTimer = null;
  var saving = false;
  var dirty = false; // changed since the last save started

  app.querySelector(".picks-show-name").textContent = data.show.name;

  list.innerHTML = data.songs.map(function (title, i) {
    return '<li><label class="pick"><input type="checkbox" value="' + escapeHtml(title) + '" data-i="' + i + '" disabled /> ' +
      '<span>' + escapeHtml(title) + "</span></label></li>";
  }).join("");
  var boxes = Array.prototype.slice.call(list.querySelectorAll("input"));

  window.LastWaltz.gate(function (rows) {
    app.hidden = false;
    setRows(rows);
    var saved = null;
    try { saved = localStorage.getItem(NAME_KEY); } catch (e) { /* private mode */ }
    if (saved) {
      nameInput.value = saved;
      loadMine();
    }
  });

  function setRows(rows) {
    members = rows
      .map(function (row) { return core.decode(row, data.show.id); })
      .filter(Boolean);
    renderTally();
  }

  function mine() {
    var key = core.nameKey(nameInput.value);
    return members.filter(function (m) { return core.nameKey(m.name) === key; })[0] || null;
  }

  // Show the picks already saved under the name typed in, and unlock the boxes
  function loadMine() {
    var name = core.cleanName(nameInput.value);
    boxes.forEach(function (b) { b.disabled = !name; });
    hint.hidden = !!name;
    if (!name) return;
    try { localStorage.setItem(NAME_KEY, name); } catch (e) { /* private mode */ }
    var me = mine();
    boxes.forEach(function (b) { b.checked = !!me && me.picks.indexOf(b.value) !== -1; });
    notesInput.value = me ? me.notes : "";
    setStatus(me ? "Welcome back, " + me.name + ". Your picks are loaded." : "");
  }

  function setStatus(text, isError) {
    status.textContent = text;
    status.classList.toggle("is-error", !!isError);
  }

  function queueSave() {
    dirty = true;
    setStatus("Saving...");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 600);
  }

  function save() {
    if (saving) { saveTimer = setTimeout(save, 300); return; }
    var name = core.cleanName(nameInput.value);
    if (!name) return;
    var picks = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
    saving = true;
    dirty = false;
    rpc("lastwaltz_submit", core.encode(name, data.show.id, picks, notesInput.value))
      .then(function () { return rpc("lastwaltz_results"); })
      .then(function (rows) {
        setRows(rows || []);
        if (!dirty) setStatus("Saved. " + picks.length + (picks.length === 1 ? " song" : " songs") + " picked.");
      })
      .catch(function () {
        dirty = true;
        setStatus("Couldn't save. Check your connection; your next tick will try again.", true);
      })
      .then(function () { saving = false; });
  }

  function renderTally() {
    var rows = core.tally(data.songs, members).filter(function (t) { return t.names.length; });
    tallyNote.textContent = members.length
      ? members.length + (members.length === 1 ? " person has" : " people have") + " picked so far: " +
        members.map(function (m) { return m.name; }).join(", ") + "."
      : "No picks yet.";
    tallyList.innerHTML = rows.map(function (t) {
      return "<li><span class=\"picks-tally-count\">" + t.names.length + "</span>" +
        "<span class=\"picks-tally-song\"><strong>" + escapeHtml(t.title) + "</strong>" +
        "<small>" + escapeHtml(t.names.join(", ")) + "</small></span></li>";
    }).join("");
  }

  nameInput.addEventListener("change", loadMine);
  nameInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); loadMine(); }
  });
  list.addEventListener("change", queueSave);
  notesInput.addEventListener("input", queueSave);

  // Pick up everyone else's changes when coming back to the tab
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible" || app.hidden || saving || dirty) return;
    rpc("lastwaltz_results").then(function (rows) { setRows(rows || []); }).catch(function () {});
  });

  window.addEventListener("beforeunload", function (e) {
    if (!dirty && !saving) return;
    e.preventDefault();
    e.returnValue = "";
  });
})();
