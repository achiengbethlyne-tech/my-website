(function () {
  'use strict';

  $('#burger').addEventListener('click', function () { $('#menu').classList.toggle('open'); });
  $('#menu').addEventListener('click', function () { $('#menu').classList.remove('open'); });

  if (!window.sb) {
    document.body.prepend(h('div', { class: 'setup-note' },
      'This site is not connected yet. Open config.js and paste your Supabase URL and anon key.'));
    $('#heroName').textContent = 'Setup needed';
    return;
  }

  var waNum = '';
  function waNumber(n) {
    var d = (n || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.charAt(0) === '0') d = '254' + d.slice(1);
    else if (d.length === 9 && /^[17]/.test(d)) d = '254' + d;
    return d;
  }
  function hideSection(id) {
    var s = $('#' + id); if (s) s.hidden = true;
    var n = $('#nav-' + id); if (n) n.hidden = true;
  }
  function initials(name) {
    return (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join('');
  }

  /* CV viewer: visitors can read it on screen but there is no download button.
     (Anyone determined can still screenshot a page: this is a deterrent, not a lock.) */
  function closeCv() { $('#cvModal').hidden = true; document.body.classList.remove('noscroll'); $('#cvBody').replaceChildren(); }
  $('#cvClose').addEventListener('click', closeCv);
  $('#cvModal').addEventListener('click', function (e) { if (e.target === this) closeCv(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeCv(); });
  $('#cvBody').addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // crop the empty white border of a rendered page so the text can use the full screen width
  function trim(c, pad) {
    var w = c.width, hgt = c.height, d = c.getContext('2d').getImageData(0, 0, w, hgt).data;
    var x0 = w, x1 = 0, y0 = hgt, y1 = 0;
    for (var y = 0; y < hgt; y++) for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4;
      if (d[i + 3] > 0 && (d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 <= x0 || y1 <= y0) return { x: 0, y: 0, w: w, h: hgt };
    x0 = Math.max(0, x0 - pad); x1 = Math.min(w - 1, x1 + pad);
    return { x: x0, y: 0, w: x1 - x0 + 1, h: hgt };
  }

  // draw a page as vector graphics: stays perfectly sharp at any zoom (falls back to a bitmap if unavailable)
  async function vectorPage(page, tw) {
    try {
      if (!pdfjsLib.SVGGraphics) return null;
      var vp = page.getViewport({ scale: 1.5 });
      var g = new pdfjsLib.SVGGraphics(page.commonObjs, page.objs);
      var svg = await g.getSVG(await page.getOperatorList(), vp);
      svg.style.cssText = 'position:absolute;left:-9999px;visibility:hidden';
      document.body.append(svg);
      var bb = svg.getBBox(); svg.remove();
      if (!(bb.width > 20 && bb.height > 20)) return null;
      var pad = 14, x = Math.max(0, bb.x - pad), w = Math.min(vp.width - x, bb.width + 2 * pad);
      var y = Math.max(0, bb.y - pad), hh = Math.min(vp.height - y, bb.height + 2 * pad);
      svg.setAttribute('viewBox', x + ' ' + y + ' ' + w + ' ' + hh);
      svg.removeAttribute('width'); svg.removeAttribute('height');
      svg.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none';
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      var wrap = h('div', { class: 'cv-page' });
      wrap.style.width = tw + 'px'; wrap.style.height = (hh * tw / w) + 'px'; wrap.style.maxWidth = 'none';
      wrap.append(svg);
      return wrap;
    } catch (e) { return null; }
  }

  async function showCv(url, isAdmin, path) {
    var body = $('#cvBody'), dl = $('#cvDl');
    body.replaceChildren(h('p', { class: 'muted' }, 'Loading CV\u2026'));
    $('#cvModal').hidden = false; document.body.classList.add('noscroll');
    dl.hidden = !isAdmin; $('#cvZp').hidden = $('#cvZm').hidden = true;
    dl.onclick = function () { downloadFile(url, (path || 'cv').split('/').pop().replace(/^\d+-/, '')); };
    try {
      if (/\.(png|jpe?g|webp)(\?|$)/i.test(url)) { body.replaceChildren(h('img', { class: 'cv-img', src: url, alt: 'CV', draggable: 'false' })); return; }
      if (!/\.pdf(\?|$)/i.test(url)) throw new Error('nopreview');
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
      var pdf = await pdfjsLib.getDocument(url).promise;
      $('#cvZp').hidden = $('#cvZm').hidden = false;
      var steps = [1, 1.5, 2, 3, 4], zi = 0, busy = false;
      var dpr = Math.min(window.devicePixelRatio || 1, 3);
      var draw = async function () {
        if (busy) return; busy = true;
        var base = Math.min(body.clientWidth - 24, 880), left = body.scrollLeft;
        var holder = document.createDocumentFragment();
        for (var i = 1; i <= pdf.numPages; i++) {
          var page = await pdf.getPage(i);
          var tw = base * steps[zi];
          var sv = await vectorPage(page, tw);
          if (sv) { holder.append(sv); continue; }
          var fullW = Math.min(tw * 1.3, 3300 / dpr);
          var vp = page.getViewport({ scale: (fullW / page.getViewport({ scale: 1 }).width) * dpr });
          var big = document.createElement('canvas'); big.width = Math.ceil(vp.width); big.height = Math.ceil(vp.height);
          await page.render({ canvasContext: big.getContext('2d'), viewport: vp }).promise;
          var box = trim(big, Math.round(10 * dpr));
          var cv = h('canvas', { class: 'cv-page' });
          cv.width = box.w; cv.height = box.h;
          cv.getContext('2d').drawImage(big, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
          cv.style.width = tw + 'px'; cv.style.height = (box.h * tw / box.w) + 'px'; cv.style.maxWidth = 'none';
          holder.append(cv);
        }
        body.replaceChildren(holder); body.scrollLeft = left; busy = false;
      };
      $('#cvZp').onclick = function () { if (zi < steps.length - 1) { zi++; draw(); } };
      $('#cvZm').onclick = function () { if (zi > 0) { zi--; draw(); } };
      await draw();
    } catch (err) {
      body.replaceChildren(h('p', { class: 'err' }, 'The CV preview is not available right now. Please contact me for a copy.'));
    }
  }

  async function load() {
    var res = await Promise.all([
      sb.from('profile').select('*').eq('id', 1).maybeSingle(),
      sb.from('services').select('*').order('sort_order').order('created_at'),
      sb.from('experience').select('*').order('sort_order').order('created_at'),
      sb.from('resources').select('*').eq('published', true).order('created_at', { ascending: false }),
      sb.from('documents').select('*').eq('is_public', true).order('created_at', { ascending: false }),
      sb.from('education').select('*').order('sort_order').order('created_at'),
      sb.auth.getSession()
    ]);
    var p = res[0].data || {};
    var services = res[1].data || [], exp = res[2].data || [], resources = res[3].data || [], docs = res[4].data || [];
    var edu = res[5].data || [];
    var isAdmin = !!(res[6].data && res[6].data.session);

    var name = p.full_name || 'Accountant';
    document.title = name + (p.title ? ' | ' + p.title : '');
    $('#brand').textContent = name;
    $('#heroName').textContent = name;
    $('#heroTitle').textContent = p.title || '';
    $('#heroTagline').textContent = p.tagline || '';
    $('#bio').textContent = p.bio || '';
    $('#footer').textContent = '\u00A9 ' + new Date().getFullYear() + ' ' + name + '. All rights reserved.';

    var photo = $('#heroPhoto'), photoUrl = resolveFile(p.photo_path, DEFAULT_PHOTO);
    if (photoUrl) {
      var img = h('img', { src: photoUrl, alt: name });
      img.addEventListener('error', function () { photo.replaceChildren(h('div', { class: 'initials' }, initials(name))); });
      photo.append(img);
    } else photo.append(h('div', { class: 'initials' }, initials(name)));

    var cvUrl = resolveFile(p.cv_path, DEFAULT_CV);
    if (cvUrl) {
      var cv = $('#cvBtn');
      cv.hidden = false;
      cv.addEventListener('click', function (e) { e.preventDefault(); showCv(cvUrl, isAdmin, p.cv_path || 'Bethline-Achieng-Akongo-CV.pdf'); });
    }
    var wa = waNumber(p.whatsapp || p.phone);
    waNum = wa;
    if (wa) { var w = $('#waBtn'); w.href = 'https://wa.me/' + wa; w.hidden = false; }

    if (p.cpa_status) { var b = $('#cpaStatus'); b.textContent = p.cpa_status; b.hidden = false; }
    (p.skills || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean)
      .forEach(function (s) { $('#skills').append(h('span', { class: 'chip' }, s)); });

    if (!services.length) hideSection('services');
    services.forEach(function (s) {
      $('#servicesList').append(h('div', { class: 'card' }, h('h3', null, s.title), h('p', { class: 'prose muted' }, s.description || '')));
    });

    if (!exp.length) hideSection('experience');
    exp.forEach(function (x) {
      $('#experienceList').append(h('div', { class: 't-item' },
        h('h3', null, x.role || ''),
        h('div', { class: 'period' }, [x.organization, x.period].filter(Boolean).join(' \u2022 ')),
        x.description ? h('p', { class: 'prose' }, x.description) : null));
    });

    if (!edu.length) hideSection('education');
    edu.forEach(function (x) {
      $('#educationList').append(h('div', { class: 'card' },
        h('h3', null, x.qualification || ''),
        h('div', null, x.institution || ''),
        h('div', { class: 'muted small' }, x.period || '')));
    });

    if (!resources.length) hideSection('resources');
    resources.forEach(function (r) {
      $('#resourcesList').append(h('details', { class: 'card' }, h('summary', null, r.title), h('div', { class: 'prose' }, r.body || '')));
    });

    if (!docs.length) hideSection('documents');
    docs.forEach(function (d) {
      $('#documentsList').append(h('div', { class: 'card doc' },
        h('div', null, h('h3', null, d.title), d.description ? h('p', { class: 'muted small prose' }, d.description) : null),
        h('a', { class: 'btn sm', href: pubUrl(d.file_path), target: '_blank', rel: 'noopener' }, 'Open / Download')));
    });

    var cl = $('#contactList');
    if (p.phone) cl.append(h('li', null, 'Phone: ', h('a', { href: 'tel:' + p.phone.replace(/\s+/g, '') }, p.phone)));
    if (p.email) cl.append(h('li', null, 'Email: ', h('a', { href: 'mailto:' + p.email }, p.email)));
    if (p.location) cl.append(h('li', null, 'Location: ' + p.location));
    if (p.linkedin) {
      var li = /^https?:\/\//i.test(p.linkedin) ? p.linkedin : 'https://' + p.linkedin;
      cl.append(h('li', null, 'LinkedIn: ', h('a', { href: li, target: '_blank', rel: 'noopener' }, 'View profile')));
    }
  }

  var kindSel = $('#kindSel'), bookFields = $('#bookFields');
  function toggleBook() { bookFields.hidden = kindSel.value !== 'Book a consultation'; }
  kindSel.addEventListener('change', toggleBook); toggleBook();
  $('#bookBtn').addEventListener('click', function () { kindSel.value = 'Book a consultation'; toggleBook(); });
  $('#contactForm [name=pdate]').min = new Date().toISOString().slice(0, 10);

  // Optional email alert to her (free Web3Forms key in config.js). Never blocks the form.
  function notify(d) {
    var key = (window.SITE_CONFIG || {}).NOTIFY_ACCESS_KEY;
    if (!key) return;
    var lines = ['Type: ' + d.kind, 'Name: ' + d.name, 'Contact: ' + d.contact];
    if (d.preferred_date || d.preferred_time) lines.push('Preferred: ' + [d.preferred_date, d.preferred_time].filter(Boolean).join(' '));
    lines.push('', d.message);
    var body = { access_key: key, subject: 'New website enquiry: ' + d.kind, from_name: 'Website', name: d.name, message: lines.join('\n') };
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.contact)) body.email = d.contact;
    fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) }).catch(function () {});
  }

  $('#contactForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = e.target, msg = $('#formMsg'), after = $('#waAfter');
    msg.className = 'msg'; after.hidden = true;
    if (f.website.value) { msg.textContent = 'Thank you! Your message was sent.'; msg.classList.add('ok'); f.reset(); toggleBook(); return; }
    var name = f.name.value.trim(), contact = f.contact.value.trim(), message = f.message.value.trim();
    if (!name || !contact || !message) { msg.textContent = 'Please fill in your name, contact and message.'; msg.classList.add('bad'); return; }
    var isBook = f.kind.value === 'Book a consultation';
    var data = { name: name, contact: contact, kind: f.kind.value, message: message,
      preferred_date: isBook && f.pdate.value ? f.pdate.value : null, preferred_time: isBook && f.ptime.value ? f.ptime.value : null };
    var btn = f.querySelector('button'); btn.disabled = true;
    var r = await sb.from('messages').insert(data);
    btn.disabled = false;
    if (r.error) { msg.textContent = 'Sorry, the message could not be sent. Please use WhatsApp or email instead.'; msg.classList.add('bad'); return; }
    notify(data);
    msg.textContent = isBook ? 'Thank you! Your booking request was sent. I will confirm with you soon.' : 'Thank you! Your message was sent.';
    msg.classList.add('ok');
    if (waNum) {
      var text = 'Hello, I am ' + name + '. ' + data.kind + '.' + (data.preferred_date || data.preferred_time ? ' Preferred: ' + [data.preferred_date, data.preferred_time].filter(Boolean).join(' ') + '.' : '') + ' ' + message + ' (Contact: ' + contact + ')';
      after.href = 'https://wa.me/' + waNum + '?text=' + encodeURIComponent(text); after.hidden = false;
    }
    f.reset(); toggleBook();
  });

  load().catch(function () {
    $('#heroName').textContent = 'Could not load the site';
  });
})();
