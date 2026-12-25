(function () {
  var base = "/life-atlas";
  var path = location.pathname;
  if (path.indexOf(base) === 0) path = path.slice(base.length);
  path = path.replace(/^\/+/, "").replace(/\/+$/, "");
  if (!path || path === "index.html" || /\.[a-z0-9]+$/i.test(path)) return;
  location.replace(base + "/#/" + path + location.search);
})()
