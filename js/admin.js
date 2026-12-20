(function () {
  'use strict';

  var authView = $('#authView'), recView = $('#recoveryView'), appView = $('#appView'), loading = $('#loading');
  var recovering = /type=recovery/.test(location.hash);
  var currentTab = 'profile';

  function show(v) {
    loading.hidden = true;
    [authView, recView, appView].forEach(function (x) { x.hidden = x !== v; });
  }
  function toast(msg, bad) {
    var t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show ' + (bad ? 'bad' : 'ok');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.className = 'toast'; }, 4500);
  }
  function setMsg(sel, text, bad) {
    var m = $(sel); m.textContent = text; m.className = 'msg ' + (bad ? 'bad' : 'ok');
  }

  if (!window.sb) {
    show(authView);
    authView.replaceChildren(h('div', { class: 'card' }, h('h2', null, 'Setup needed'),
      h('p', null, 'Open config.js and paste your Supabase Project URL and anon public key, then reload.')));
    return;
  }

  /* ---------- helpers ---------- */
  function safeName(n) { return n.replace(/[^\w.\-]+/g, '_'); }
  async function upload(bucket, file, folder) {
    var path = folder + '/' + Date.now() + '-' + safeName(file.name);
    var r = await sb.storage.from(bucket).upload(path, file, { cacheControl: '3600', upsert: false });
    if (r.error) throw r.error;
    return path;
  }
  async function removeFile(bucket, path) {
    if (path) await sb.storage.from(bucket).remove([path]);
  }
  function fieldEl(f, val) {
    var input;
    if (f.type === 'textarea') { input = h('textarea', { name: f.key, rows: f.rows || 5, placeholder: f.ph || '' }); input.value = val || ''; }
    else if (f.type === 'checkbox') { input = h('input', { type: 'checkbox', name: f.key }); input.checked = !!val; }
    else if (f.type === 'number') { input = h('input', { type: 'number', name: f.key }); input.value = val == null ? 0 : val; }
    else { input = h('input', { type: 'text', name: f.key, placeholder: f.ph || '' }); input.value = val || ''; }
    if (f.req) input.required = true;
    if (f.type === 'checkbox') return h('label', { class: 'chk' }, input, f.label);
    return h('label', { class: 'fld' }, h('span', null, f.label), input);
  }
  function readForm(form, fields) {
    var o = {};
    fields.forEach(function (f) {
      var el = form.elements[f.key];
      if (f.type === 'checkbox') o[f.key] = el.checked;
      else if (f.type === 'number') o[f.key] = parseInt(el.value, 10) || 0;
      else o[f.key] = el.value.trim() || null;
    });
    return o;
  }
  function loadingPanel() { $('#panel').replaceChildren(h('p', { class: 'muted' }, 'Loading…')); }
  function errPanel(msg) { $('#panel').replaceChildren(h('p', { class: 'err' }, msg)); }

  /* ---------- generic add / edit / delete list ---------- */
  async function crud(cfg) {
    loadingPanel();
    var q = await sb.from(cfg.table).select('*').order(cfg.order, { ascending: cfg.asc !== false });
    if (q.error) return errPanel(q.error.message);

    var formBox = h('div', { class: 'card' }); formBox.hidden = true;
    var list = h('div');

    function openForm(row) {
      var form = h('form', null, h('h3', null, row ? 'Edit' : 'Add new'));
      cfg.fields.forEach(function (f) { form.append(fieldEl(f, row ? row[f.key] : (f.def !== undefined ? f.def : ''))); });
      var cancel = h('button', { class: 'btn sm', type: 'button', onclick: function () { formBox.hidden = true; } }, 'Cancel');
      form.append(h('div', { class: 'row-act' }, h('button', { class: 'btn primary', type: 'submit' }, 'Save'), cancel));
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var payload = readForm(form, cfg.fields);
        var r = row ? await sb.from(cfg.table).update(payload).eq('id', row.id) : await sb.from(cfg.table).insert(payload);
        if (r.error) return toast(r.error.message, true);
        toast('Saved');
        crud(cfg);
      });
      formBox.replaceChildren(form);
      formBox.hidden = false;
      formBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    q.data.forEach(function (row) {
      var sub = cfg.subKey && row[cfg.subKey] ? String(row[cfg.subKey]).slice(0, 120) : '';
      list.append(h('div', { class: 'row' },
        h('div', { class: 'row-main' }, h('strong', null, row[cfg.titleKey] || '(untitled)'), sub ? h('div', { class: 'muted small' }, sub) : null),
        h('div', { class: 'row-act' },
          h('button', { class: 'btn sm', type: 'button', onclick: function () { openForm(row); } }, 'Edit'),
          h('button', { class: 'btn sm danger', type: 'button', onclick: async function () {
            if (!confirm('Delete this item? This cannot be undone.')) return;
            var r = await sb.from(cfg.table).delete().eq('id', row.id);
            if (r.error) return toast(r.error.message, true);
            toast('Deleted'); crud(cfg);
          } }, 'Delete'))));
    });
    if (!q.data.length) list.append(h('p', { class: 'muted' }, 'Nothing here yet.'));

    $('#panel').replaceChildren(
      h('h2', null, cfg.label),
      h('p', { class: 'muted' }, cfg.help || ''),
      h('button', { class: 'btn primary', type: 'button', onclick: function () { openForm(null); } }, '+ Add new'),
      formBox, list);
  }

  var TABS = {
    services: { table: 'services', label: 'Services', order: 'sort_order', titleKey: 'title', subKey: 'description',
      help: 'Shown on the public site. Lower "Order" numbers appear first.',
      fields: [{ key: 'title', label: 'Service name', req: true }, { key: 'description', label: 'Description', type: 'textarea', rows: 4 }, { key: 'sort_order', label: 'Order (1, 2, 3 …)', type: 'number', def: 0 }] },
    experience: { table: 'experience', label: 'Experience', order: 'sort_order', titleKey: 'role', subKey: 'organization',
      help: 'Jobs and roles, shown as a timeline. Lower "Order" numbers appear first.',
      fields: [{ key: 'role', label: 'Job title', req: true }, { key: 'organization', label: 'Organization' }, { key: 'period', label: 'Period (e.g. 2023 – Present)' }, { key: 'description', label: 'What you do / did', type: 'textarea', rows: 4 }, { key: 'sort_order', label: 'Order (1, 2, 3 …)', type: 'number', def: 0 }] },
    education: { table: 'education', label: 'Education', order: 'sort_order', titleKey: 'qualification', subKey: 'institution',
      help: 'Schools and qualifications. Lower "Order" numbers appear first.',
      fields: [{ key: 'qualification', label: 'Qualification (e.g. Diploma in Accounts)', req: true }, { key: 'institution', label: 'Institution' }, { key: 'period', label: 'Period (e.g. 2022 \u2013 2024)' }, { key: 'sort_order', label: 'Order (1, 2, 3 \u2026)', type: 'number', def: 0 }] },
    resources: { table: 'resources', label: 'Tips & resources', order: 'created_at', asc: false, titleKey: 'title', subKey: 'body',
      help: 'Short articles or tips. Untick "Published" to hide one without deleting it.',
      fields: [{ key: 'title', label: 'Title', req: true }, { key: 'body', label: 'Text', type: 'textarea', rows: 8 }, { key: 'published', label: 'Published (visible on the site)', type: 'checkbox', def: true }] }
  };

  /* ---------- Profile ---------- */
  async function profileTab() {
    loadingPanel();
    var q = await sb.from('profile').select('*').eq('id', 1).maybeSingle();
    if (q.error) return errPanel(q.error.message);
    var p = q.data || {};
    var fields = [
      { key: 'full_name', label: 'Full name', req: true },
      { key: 'title', label: 'Professional title (e.g. Accounts Technician (ATD) | CPA Candidate)' },
      { key: 'tagline', label: 'Tagline (one short line)' },
      { key: 'bio', label: 'About me', type: 'textarea', rows: 7 },
      { key: 'cpa_status', label: 'CPA / studies status (shown as a badge)' },
      { key: 'skills', label: 'Skills (separate with commas)', type: 'textarea', rows: 2 },
      { key: 'email', label: 'Public email' },
      { key: 'phone', label: 'Phone' },
      { key: 'whatsapp', label: 'WhatsApp number (e.g. 0712345678)' },
      { key: 'location', label: 'Location' },
      { key: 'linkedin', label: 'LinkedIn link' }
    ];
    var form = h('form', { class: 'card' });
    fields.forEach(function (f) { form.append(fieldEl(f, p[f.key])); });

    var photoIn = h('input', { type: 'file', name: 'photo', accept: 'image/*' });
    var cvIn = h('input', { type: 'file', name: 'cv', accept: 'application/pdf,image/*' });
    var rmPhoto = h('input', { type: 'checkbox', name: 'rmPhoto' });
    var rmCv = h('input', { type: 'checkbox', name: 'rmCv' });
    form.append(
      h('label', { class: 'fld' }, h('span', null, 'Photo (image)'), photoIn),
      resolveFile(p.photo_path, DEFAULT_PHOTO) ? h('label', { class: 'chk' }, rmPhoto, 'Remove current photo') : null,
      h('label', { class: 'fld' }, h('span', null, 'CV (PDF or image). Visitors can read it on the site but cannot download it. Only you can.'), cvIn),
      resolveFile(p.cv_path, DEFAULT_CV) ? h('div', { class: 'row-act', style: 'margin-bottom:12px' }, h('span', { class: 'small muted' }, 'Current CV:'),
        h('button', { class: 'btn sm', type: 'button', onclick: function () {
          downloadFile(resolveFile(p.cv_path, DEFAULT_CV), (p.cv_path || 'Bethline-Achieng-Akongo-CV.pdf').split('/').pop().replace(/^\d+-/, '')).catch(function () { toast('Download failed', true); });
        } }, 'Download my CV')) : null,
      resolveFile(p.cv_path, DEFAULT_CV) ? h('label', { class: 'chk' }, rmCv, 'Remove current CV') : null,
      h('button', { class: 'btn primary', type: 'submit' }, 'Save profile'));

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var btn = form.querySelector('button[type=submit]'); btn.disabled = true;
      try {
        var payload = readForm(form, fields);
        payload.id = 1; payload.updated_at = new Date().toISOString();
        if (photoIn.files[0]) { payload.photo_path = await upload('public-files', photoIn.files[0], 'photo'); await removeFile('public-files', p.photo_path); }
        else if (rmPhoto.checked) { payload.photo_path = ''; await removeFile('public-files', p.photo_path); }
        if (cvIn.files[0]) { payload.cv_path = await upload('public-files', cvIn.files[0], 'cv'); await removeFile('public-files', p.cv_path); }
        else if (rmCv.checked) { payload.cv_path = ''; await removeFile('public-files', p.cv_path); }
        var r = await sb.from('profile').upsert(payload, { onConflict: 'id' });
        if (r.error) throw r.error;
        toast('Profile saved'); profileTab();
      } catch (err) { toast(err.message || 'Could not save', true); btn.disabled = false; }
    });
    $('#panel').replaceChildren(h('h2', null, 'Profile'), h('p', { class: 'muted' }, 'This is the main information on the home, about and contact sections.'), form);
  }

  /* ---------- Documents ---------- */
  async function documentsTab() {
    loadingPanel();
    var q = await sb.from('documents').select('*').order('created_at', { ascending: false });
    if (q.error) return errPanel(q.error.message);

    var vis = h('select', { name: 'vis' }, h('option', { value: 'public' }, 'Public (shown on the website)'), h('option', { value: 'private' }, 'Private (only you can open it)'));
    var fileIn = h('input', { type: 'file', name: 'file', required: true });
    var form = h('form', { class: 'card' },
      h('h3', null, 'Upload a document'),
      h('label', { class: 'fld' }, h('span', null, 'Title'), h('input', { type: 'text', name: 'title', required: true })),
      h('label', { class: 'fld' }, h('span', null, 'Short description (optional)'), h('input', { type: 'text', name: 'description' })),
      h('label', { class: 'fld' }, h('span', null, 'Who can see it'), vis),
      h('label', { class: 'fld' }, h('span', null, 'File (any type, up to 50 MB)'), fileIn),
      h('button', { class: 'btn primary', type: 'submit' }, 'Upload'));
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var btn = form.querySelector('button'); btn.disabled = true; btn.textContent = 'Uploading…';
      try {
        var isPublic = vis.value === 'public', bucket = isPublic ? 'public-files' : 'private-files', file = fileIn.files[0];
        var path = await upload(bucket, file, 'docs');
        var r = await sb.from('documents').insert({ title: form.elements.title.value.trim(), description: form.elements.description.value.trim() || null, is_public: isPublic, bucket: bucket, file_path: path, file_name: file.name });
        if (r.error) { await removeFile(bucket, path); throw r.error; }
        toast('Uploaded'); documentsTab();
      } catch (err) { toast(err.message || 'Upload failed', true); btn.disabled = false; btn.textContent = 'Upload'; }
    });

    var list = h('div');
    q.data.forEach(function (d) {
      var openBtn = d.is_public
        ? h('a', { class: 'btn sm', href: pubUrl(d.file_path), target: '_blank', rel: 'noopener' }, 'Open')
        : h('button', { class: 'btn sm', type: 'button', onclick: async function () {
            var s = await sb.storage.from('private-files').createSignedUrl(d.file_path, 120);
            if (s.error) return toast(s.error.message, true);
            window.open(s.data.signedUrl, '_blank');
          } }, 'Open');
      list.append(h('div', { class: 'row' },
        h('div', { class: 'row-main' }, h('strong', null, d.title), h('span', { class: 'tag' + (d.is_public ? '' : ' priv') }, d.is_public ? 'Public' : 'Private'),
          h('div', { class: 'muted small' }, d.file_name || '')),
        h('div', { class: 'row-act' }, openBtn,
          h('button', { class: 'btn sm danger', type: 'button', onclick: async function () {
            if (!confirm('Delete this document and its file?')) return;
            await removeFile(d.bucket, d.file_path);
            var r = await sb.from('documents').delete().eq('id', d.id);
            if (r.error) return toast(r.error.message, true);
            toast('Deleted'); documentsTab();
          } }, 'Delete'))));
    });
    if (!q.data.length) list.append(h('p', { class: 'muted' }, 'No documents yet.'));
    $('#panel').replaceChildren(h('h2', null, 'Documents'), h('p', { class: 'muted' }, 'Certificates, transcripts, reports and more. Public documents appear on the website.'), form, list);
  }

  /* ---------- Messages ---------- */
  async function updateBadge() {
    var r = await sb.from('messages').select('id').eq('is_read', false);
    var n = r.data ? r.data.length : 0;
    var btn = $('#tabs [data-tab=messages]');
    if (btn) btn.textContent = n ? 'Messages (' + n + ')' : 'Messages';
  }
  function replyLink(contact) {
    var c = (contact || '').trim();
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c)) return h('a', { class: 'btn sm', href: 'mailto:' + c }, 'Reply by email');
    var d = c.replace(/\D/g, '');
    if (d.length >= 9) { if (d.charAt(0) === '0') d = '254' + d.slice(1); return h('a', { class: 'btn sm', href: 'https://wa.me/' + d, target: '_blank', rel: 'noopener' }, 'Reply on WhatsApp'); }
    return null;
  }
  async function messagesTab() {
    loadingPanel();
    var q = await sb.from('messages').select('*').order('created_at', { ascending: false });
    if (q.error) return errPanel(q.error.message);
    var list = h('div');
    q.data.forEach(function (m) {
      var want = [m.preferred_date, m.preferred_time].filter(Boolean).join(' ');
      list.append(h('div', { class: 'card' },
        h('strong', null, m.name), h('span', { class: 'tag' }, m.kind || ''), m.is_read ? null : h('span', { class: 'tag priv' }, 'New'),
        h('div', { class: 'small muted' }, new Date(m.created_at).toLocaleString() + ' \u2022 ' + m.contact),
        want ? h('p', null, h('strong', null, 'Wants to book: '), want) : null,
        h('p', { class: 'prose' }, m.message),
        h('div', { class: 'row-act' },
          replyLink(m.contact),
          m.is_read ? null : h('button', { class: 'btn sm', type: 'button', onclick: async function () {
            var r = await sb.from('messages').update({ is_read: true }).eq('id', m.id);
            if (r.error) return toast(r.error.message, true);
            messagesTab();
          } }, 'Mark as read'),
          h('button', { class: 'btn sm danger', type: 'button', onclick: async function () {
            if (!confirm('Delete this message?')) return;
            var r = await sb.from('messages').delete().eq('id', m.id);
            if (r.error) return toast(r.error.message, true);
            messagesTab();
          } }, 'Delete'))));
    });
    if (!q.data.length) list.append(h('p', { class: 'muted' }, 'No messages yet.'));
    $('#panel').replaceChildren(h('h2', null, 'Messages'), h('p', { class: 'muted' }, 'Enquiries and booking requests from the contact form.'), list);
    updateBadge();
  }

  /* ---------- Account ---------- */
  async function accountTab() {
    var u = (await sb.auth.getUser()).data.user;
    var email = u ? u.email : '';

    var emailForm = h('form', { class: 'card' },
      h('h3', null, 'Change login email'),
      h('p', { class: 'muted small' }, 'Current: ' + email + '. A confirmation link is sent to the email addresses involved. The change takes effect after you confirm it.'),
      h('label', { class: 'fld' }, h('span', null, 'New email'), h('input', { type: 'email', name: 'email', required: true })),
      h('button', { class: 'btn primary', type: 'submit' }, 'Change email'));
    emailForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var r = await sb.auth.updateUser({ email: emailForm.elements.email.value.trim() }, { emailRedirectTo: location.origin + location.pathname });
      if (r.error) return toast(r.error.message, true);
      toast('Check your email to confirm the change'); emailForm.reset();
    });

    var pwForm = h('form', { class: 'card' },
      h('h3', null, 'Change password'),
      h('label', { class: 'fld' }, h('span', null, 'Current password'), h('input', { type: 'password', name: 'cur', autocomplete: 'current-password', required: true })),
      h('label', { class: 'fld' }, h('span', null, 'New password (at least 8 characters)'), h('input', { type: 'password', name: 'pw', minlength: 8, autocomplete: 'new-password', required: true })),
      h('label', { class: 'fld' }, h('span', null, 'Confirm new password'), h('input', { type: 'password', name: 'pw2', minlength: 8, autocomplete: 'new-password', required: true })),
      h('button', { class: 'btn primary', type: 'submit' }, 'Change password'));
    pwForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var f = pwForm.elements;
      if (f.pw.value.length < 8) return toast('Use at least 8 characters', true);
      if (f.pw.value !== f.pw2.value) return toast('The new passwords do not match', true);
      var chk = await sb.auth.signInWithPassword({ email: email, password: f.cur.value });
      if (chk.error) return toast('Current password is wrong', true);
      var r = await sb.auth.updateUser({ password: f.pw.value });
      if (r.error) return toast(r.error.message, true);
      toast('Password changed'); pwForm.reset();
    });
    $('#panel').replaceChildren(h('h2', null, 'Account'), emailForm, pwForm);
  }

  /* ---------- tabs ---------- */
  function renderTab(name) {
    currentTab = name;
    updateBadge();
    Array.prototype.forEach.call($('#tabs').children, function (b) { b.classList.toggle('on', b.dataset.tab === name); });
    if (name === 'profile') return profileTab();
    if (name === 'documents') return documentsTab();
    if (name === 'messages') return messagesTab();
    if (name === 'account') return accountTab();
    if (TABS[name]) return crud(TABS[name]);
  }
  $('#tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]'); if (b) renderTab(b.dataset.tab);
  });
  $('#logoutBtn').addEventListener('click', function () { sb.auth.signOut(); });

  /* ---------- login / reset ---------- */
  $('#loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = e.target;
    setMsg('#authMsg', 'Logging in…');
    var r = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
    if (r.error) setMsg('#authMsg', 'Wrong email or password.', true); else setMsg('#authMsg', '');
  });
  $('#showForgot').addEventListener('click', function () { $('#forgotForm').hidden = false; $('#loginForm').hidden = true; $('#showForgot').hidden = true; });
  $('#hideForgot').addEventListener('click', function () { $('#forgotForm').hidden = true; $('#loginForm').hidden = false; $('#showForgot').hidden = false; });
  $('#forgotForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var email = e.target.email.value.trim();
    var r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (r.error) setMsg('#authMsg', r.error.message, true);
    else setMsg('#authMsg', 'If that email is the admin account, a reset link has been sent. Check your inbox and spam.');
  });
  $('#recForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = e.target;
    if (f.pw.value.length < 8) return setMsg('#recMsg', 'Use at least 8 characters.', true);
    if (f.pw.value !== f.pw2.value) return setMsg('#recMsg', 'The passwords do not match.', true);
    var r = await sb.auth.updateUser({ password: f.pw.value });
    if (r.error) return setMsg('#recMsg', r.error.message, true);
    recovering = false;
    history.replaceState(null, '', location.pathname);
    toast('Password updated');
    show(appView); renderTab(currentTab);
  });

  /* ---------- session handling ---------- */
  sb.auth.onAuthStateChange(function (event, session) {
    if (event === 'PASSWORD_RECOVERY') { recovering = true; show(recView); return; }
    if (event === 'SIGNED_OUT') { show(authView); return; }
    if (session && !recovering) {
      if (appView.hidden) { show(appView); setTimeout(function () { renderTab(currentTab); }, 0); }
    } else if (!session) {
      show(authView);
    }
  });
})();
