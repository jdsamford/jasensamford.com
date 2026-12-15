// Song picks with no DOM: how each member's ticks are stored and how they're tallied.
//
// Storage reuses the set-list poll's database functions unchanged
// (scripts/lastwaltz.sql): one row per member, saved by lastwaltz_submit and
// read back by lastwaltz_results. A picks row is told apart from an old set-list
// order by its name, "picks:<name>", so a member's old order is never replaced.
// Its track_order holds "show:<id>" first, then the titles they ticked.
(function (root) {
  var NAME_PREFIX = "picks:";
  var SHOW_PREFIX = "show:";
  var MAX_NAME = 70; // the database allows 80 characters, prefix included

  function cleanName(name) {
    return String(name || "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
  }

  function nameKey(name) {
    return cleanName(name).toLowerCase();
  }

  // picks: array of titles
  function encode(name, showId, picks, notes) {
    var seen = {};
    var titles = picks.filter(function (t) {
      if (seen[t]) return false;
      seen[t] = true;
      return true;
    });
    return { p_name: NAME_PREFIX + cleanName(name), p_order: [SHOW_PREFIX + showId].concat(titles), p_notes: notes || "" };
  }

  // Returns { name, picks, notes, updated } for a picks row of this show, else null
  // (an old set-list order, or picks from an earlier show).
  function decode(row, showId) {
    if (!row || typeof row.name !== "string" || row.name.indexOf(NAME_PREFIX) !== 0) return null;
    var order = row.track_order || [];
    if (order[0] !== SHOW_PREFIX + showId) return null;
    return { name: row.name.slice(NAME_PREFIX.length), picks: order.slice(1), notes: row.notes || "", updated: row.updated_at };
  }

  // members: decoded rows. Returns [{ title, names }] most-picked first; ties keep
  // the song list's order. Picks of songs no longer on the list are ignored.
  function tally(songs, members) {
    return songs
      .map(function (title, index) {
        var names = members
          .filter(function (m) { return m.picks.indexOf(title) !== -1; })
          .map(function (m) { return m.name; });
        return { title: title, names: names, index: index };
      })
      .sort(function (a, b) { return b.names.length - a.names.length || a.index - b.index; });
  }

  var api = { MAX_NAME: MAX_NAME, cleanName: cleanName, nameKey: nameKey, encode: encode, decode: decode, tally: tally };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SongVote = api;
})(this);
