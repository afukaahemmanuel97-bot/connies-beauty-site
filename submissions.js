/* Shared storage layer used by the form (index.html) and the dashboard (dashboard.html). */
window.CB = (function () {
  "use strict";
  var KEY = "connies-submissions-v1";
  var cfg = window.CB_CONFIG || {};

  function listLocal() {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; }
  }
  function writeLocal(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
  }
  function cloudEnabled() { return !!(cfg.CLOUD_URL && cfg.CLOUD_URL.trim()); }

  function post(payload) {
    if (!cloudEnabled()) return Promise.resolve(false);
    // text/plain avoids a CORS preflight; Apps Script reads the raw body.
    return fetch(cfg.CLOUD_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    }).then(function () { return true; }, function () { return false; });
  }

  /* Save (or update) an application. Keeps the original submit time and status if it already exists. */
  function save(rec) {
    var list = listLocal();
    var i = list.findIndex(function (x) { return x.formno === rec.formno; });
    if (i >= 0) {
      rec.submittedAt = list[i].submittedAt;
      rec.status = list[i].status || "Pending";
      list[i] = rec;
    } else {
      list.unshift(rec);
    }
    var okLocal = writeLocal(list);
    return post({ action: "save", record: rec }).then(function (okCloud) {
      return { local: okLocal, cloud: okCloud, isNew: i < 0 };
    });
  }

  function setStatus(formno, status, pin) {
    var list = listLocal();
    list.forEach(function (x) { if (x.formno === formno) { x.status = status; x.updatedAt = new Date().toISOString(); } });
    writeLocal(list);
    return post({ action: "status", formno: formno, status: status, pin: pin || "" });
  }

  function remove(formno, pin) {
    writeLocal(listLocal().filter(function (x) { return x.formno !== formno; }));
    return post({ action: "delete", formno: formno, pin: pin || "" });
  }

  function fetchCloud(pin) {
    if (!cloudEnabled()) return Promise.resolve([]);
    var url = cfg.CLOUD_URL + (cfg.CLOUD_URL.indexOf("?") >= 0 ? "&" : "?") + "pin=" + encodeURIComponent(pin || "") + "&t=" + Date.now();
    return fetch(url).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) throw new Error(j.error || "failed");
      return j.items || [];
    });
  }

  return {
    config: cfg,
    cloudEnabled: cloudEnabled,
    listLocal: listLocal,
    save: save,
    setStatus: setStatus,
    remove: remove,
    fetchCloud: fetchCloud
  };
})();
