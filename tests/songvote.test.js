const core = require("../js/songvote-core.js");

const songs = ["Acadian Driftwood", "The Weight", "Ophelia", "Stage Fright"];

describe("songvote-core", () => {
  test("encode stores the show first, then each ticked title once, under a picks: name", () => {
    const body = core.encode("  Robbie   R ", "next-1", ["The Weight", "Ophelia", "The Weight"], "hi");
    expect(body).toEqual({ p_name: "picks:Robbie R", p_order: ["show:next-1", "The Weight", "Ophelia"], p_notes: "hi" });
  });

  test("encode keeps a name within the database's 80 characters", () => {
    expect(core.encode("x".repeat(200), "s", [], "").p_name.length).toBeLessThanOrEqual(80);
  });

  test("decode round-trips a saved row", () => {
    const body = core.encode("Levon", "next-1", ["Ophelia"], "notes");
    const row = { name: body.p_name, track_order: body.p_order, notes: body.p_notes, updated_at: "2026-12-15" };
    expect(core.decode(row, "next-1")).toEqual({ name: "Levon", picks: ["Ophelia"], notes: "notes", updated: "2026-12-15" });
  });

  test("decode ignores old set-list orders and picks from another show", () => {
    expect(core.decode({ name: "Levon", track_order: ["The Weight"] }, "next-1")).toBeNull();
    expect(core.decode({ name: "picks:Levon", track_order: ["show:old", "The Weight"] }, "next-1")).toBeNull();
  });

  test("tally counts who picked each song, most-picked first, ties in list order", () => {
    const members = [
      { name: "Rick", picks: ["Ophelia", "The Weight"] },
      { name: "Garth", picks: ["The Weight", "Not On The List"] },
      { name: "Richard", picks: ["Stage Fright"] },
    ];
    const t = core.tally(songs, members);
    expect(t.map((x) => [x.title, x.names])).toEqual([
      ["The Weight", ["Rick", "Garth"]],
      ["Ophelia", ["Rick"]],
      ["Stage Fright", ["Richard"]],
      ["Acadian Driftwood", []],
    ]);
  });

  test("nameKey matches names regardless of case and spacing", () => {
    expect(core.nameKey(" Rick  Danko ")).toBe(core.nameKey("rick danko"));
  });
});
