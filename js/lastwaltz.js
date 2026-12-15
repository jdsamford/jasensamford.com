// Shared by the Last Waltz pages: password gate and Supabase calls
(function () {
  var STORAGE_KEY = "lastwaltz_pw";
  var API = "https://houpnxqbxgbbspvduwgo.supabase.co/rest/v1/rpc/";
  var API_KEY = "sb_publishable_J7KWBU2dWi8xFgDwVsWwbg_rVQ5a_kG";
  var password = null;

  function normalize(pw) {
    return String(pw || "").trim().toLowerCase();
  }

  // Database functions check the band password server-side (scripts/lastwaltz.sql).
  // A failed call rejects with an Error carrying .status and .wrongPassword.
  function rpc(fn, args, pw) {
    var body = Object.assign({ p_password: pw === undefined ? password : normalize(pw) }, args || {});
    return fetch(API + fn, {
      method: "POST",
      headers: { apikey: API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then(function (r) {
      if (r.ok) return r.status === 204 ? null : r.json();
      return r.json().catch(function () { return {}; }).then(function (detail) {
        var err = new Error("Request failed (" + r.status + ")");
        err.status = r.status;
        // check_password raises SQLSTATE 28P01, which PostgREST answers with 403
        err.wrongPassword = r.status === 403 || (detail && detail.code === "28P01");
        throw err;
      });
    });
  }

  // Wires a .setlist-gate form; calls onUnlock(rows) with lastwaltz_results once
  // the password works. A password that worked before is remembered on this device.
  function gate(onUnlock) {
    var form = document.querySelector(".setlist-gate");
    if (!form) return;
    var status = form.querySelector(".form-status");
    var button = form.querySelector('button[type="submit"]');

    function tryPassword(pw) {
      return rpc("lastwaltz_results", null, pw).then(function (rows) {
        password = normalize(pw);
        try { localStorage.setItem(STORAGE_KEY, pw); } catch (e) { /* private mode */ }
        form.hidden = true;
        onUnlock(rows || []);
      });
    }

    function fail(err) {
      status.classList.add("is-error");
      status.textContent = err && err.wrongPassword
        ? "That password didn't work."
        : "Couldn't reach the server. Check your connection and try again.";
      button.disabled = false;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      button.disabled = true;
      status.classList.remove("is-error");
      status.textContent = "Checking...";
      tryPassword(form.elements.namedItem("password").value).catch(fail);
    });

    var saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) { /* private mode */ }
    if (saved) {
      tryPassword(saved).catch(function (err) {
        if (err && err.wrongPassword) {
          try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* private mode */ }
        }
      });
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  window.LastWaltz = { gate: gate, rpc: rpc, escapeHtml: escapeHtml };
})();
