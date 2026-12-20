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

  async function showCv(url, isAdmin, path) {
    var body = $('#cvBody'), dl = $('#cvDl');
    body.replaceChildren(h('p', { class: 'muted' }, 'Loading CV\u2026'));
    $('#cvModal').hidden = false; document.body.classList.add('noscroll');
    dl.hidden = !isAdmin;
    dl.onclick = function () { downloadFile(url, (path || 'cv').split('/').pop().replace(/^\d+-/, '')); };
    try {
      if (/\.(png|jpe?g|webp)(\?|$)/i.test(url)) { body.replaceChildren(h('img', { class: 'cv-img', src: url, alt: 'CV', draggable: 'false' })); return; }
      if (!/\.pdf(\?|$)/i.test(url)) throw new Error('nopreview');
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
      var pdf = await pdfjsLib.getDocument(url).promise;
      var width = Math.min(body.clientWidth - 24, 880), dpr = window.devicePixelRatio || 1;
      body.replaceChildren();
      for (var i = 1; i <= pdf.numPages; i++) {
        var page = await pdf.getPage(i);
        var scale = width / page.getViewport({ scale: 1 }).width;
        var vp = page.getViewport({ scale: scale * dpr });
        var cv = h('canvas', { class: 'cv-page' });
        cv.width = vp.width; cv.height = vp.height;
        cv.style.width = width + 'px'; cv.style.height = (vp.height / dpr) + 'px';
        body.append(cv);
        await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
      }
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
