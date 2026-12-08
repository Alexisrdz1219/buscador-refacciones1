// Manda la sesión (token) en todas las llamadas al backend.
// El backend ahora pide sesión para guardar, editar o borrar; este archivo debe cargarse
// antes que cualquier otro script en cada página.
(function () {
  var BACKEND = "buscador-refaccionesbackend.onrender.com";
  var me = document.currentScript && document.currentScript.src;
  var RAIZ = me ? me.replace(/js\/iniJs\/auth-fetch\.js.*$/, "") : "/";
  var avisado = false;

  function token() { try { return localStorage.getItem("token"); } catch (e) { return null; } }
  function esBackend(url) { return String(url || "").indexOf(BACKEND) !== -1; }
  function sinSesion(metodo) {
    if (avisado || metodo === "GET") return;
    avisado = true;
    alert("Tu sesión expiró o no has iniciado sesión. Vuelve a entrar para guardar cambios.");
    try { localStorage.removeItem("token"); localStorage.removeItem("usuario"); } catch (e) { /* */ }
    location.href = RAIZ + "index.html";
  }

  // fetch
  var fetchOriginal = window.fetch && window.fetch.bind(window);
  if (fetchOriginal) {
    window.fetch = function (input, init) {
      var url = typeof input === "string" ? input : input && input.url;
      if (!esBackend(url)) return fetchOriginal(input, init);
      init = init || {};
      var headers = new Headers(init.headers || (typeof input !== "string" && input.headers) || {});
      var t = token();
      if (t && !headers.has("Authorization")) headers.set("Authorization", "Bearer " + t);
      init.headers = headers;
      var metodo = String(init.method || (typeof input !== "string" && input.method) || "GET").toUpperCase();
      return fetchOriginal(input, init).then(function (res) {
        if (res.status === 401 && !/\/login$/.test(url)) sinSesion(metodo);
        return res;
      });
    };
  }

  // XMLHttpRequest (lo usan las páginas de importar)
  var open = XMLHttpRequest.prototype.open;
  var send = XMLHttpRequest.prototype.send;
  var setHeader = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.open = function (metodo, url) {
    this._iemco = esBackend(url) ? { metodo: String(metodo || "GET").toUpperCase(), auth: false } : null;
    return open.apply(this, arguments);
  };
  XMLHttpRequest.prototype.setRequestHeader = function (k) {
    if (this._iemco && String(k).toLowerCase() === "authorization") this._iemco.auth = true;
    return setHeader.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    var info = this._iemco;
    if (info) {
      var t = token();
      if (t && !info.auth) setHeader.call(this, "Authorization", "Bearer " + t);
      this.addEventListener("load", function () { if (this.status === 401) sinSesion(info.metodo); });
    }
    return send.apply(this, arguments);
  };
})();
