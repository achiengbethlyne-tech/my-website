(function () {
  'use strict';
  var c = window.SITE_CONFIG || {};
  window.sb = null;
  try {
    if (c.SUPABASE_URL && !/PASTE/.test(c.SUPABASE_URL) && c.SUPABASE_ANON_KEY && !/PASTE/.test(c.SUPABASE_ANON_KEY)) {
      window.sb = window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_ANON_KEY);
    }
  } catch (e) { window.sb = null; }

  window.$ = function (s, r) { return (r || document).querySelector(s); };

  // Safe element builder: strings are always added as text (no HTML injection).
  window.h = function (tag, attrs) {
    var e = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') e.className = v;
      else if (k.indexOf('on') === 0 && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c2 = arguments[i];
      if (c2 === null || c2 === undefined || c2 === false) continue;
      if (Array.isArray(c2)) c2.forEach(function (x) { e.append(x); });
      else e.append(c2);
    }
    return e;
  };

  // Download a file as a real download (works for files on another domain).
  window.downloadFile = async function (url, name) {
    var r = await fetch(url);
    if (!r.ok) throw new Error('Download failed');
    var b = await r.blob();
    var a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name || 'file';
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
  };

  // Files that ship with the site. Used until she uploads her own in the admin area.
  // path === null/undefined -> use the shipped default; path === '' -> she removed it on purpose.
  window.DEFAULT_PHOTO = 'assets/profile.jpg';
  window.DEFAULT_CV = 'assets/cv.pdf';
  window.resolveFile = function (path, def) {
    if (path) return window.pubUrl(path);
    if (path === null || path === undefined) return def;
    return '';
  };

  window.pubUrl = function (path) {
    if (!path || !window.sb) return '';
    return window.sb.storage.from('public-files').getPublicUrl(path).data.publicUrl;
  };
})();
