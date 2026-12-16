(function () {
  'use strict';
  var A = window.AR, S = A.S, $ = A.$, $$ = A.$$, esc = A.esc, h = A.h, uid = A.uid, pad = A.pad, save = A.save, toast = A.toast, head = A.head;

  /* in-app text prompt (Electron has no window.prompt) */
  A.ask = function (label, def, cb, onno) {
    var m = h('div', { 'class': 'modal' }, '<div class="mbox"><h3>' + esc(label) + '</h3><input type="text" id="askv" style="width:100%;margin-top:12px;padding:8px 10px;border:1px solid var(--ink);background:transparent;font:inherit;color:inherit"><div class="mopts"><button class="btn" id="aok">ok</button><button class="btn" id="ano">cancel</button></div></div>');
    document.body.appendChild(m); var i = $('#askv', m); i.value = def || ''; setTimeout(function () { i.focus(); i.select(); }, 30);
    function done(v) { m.remove(); if (v !== null) cb(v); else if (onno) onno(); }
    $('#aok', m).onclick = function () { done(i.value); }; $('#ano', m).onclick = function () { done(null); };
    i.onkeydown = function (e) { if (e.key === 'Enter') done(i.value); else if (e.key === 'Escape') done(null); };
    m.addEventListener('mousedown', function (e) { if (e.target === m) done(null); });
  };
  var MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  function strip(html) { var t = document.createElement('div'); t.innerHTML = String(html || '').replace(/<br\s*\/?>|<\/div>|<\/p>/gi, '\n'); return t.textContent; }
  function shotPng(node, name, sc) {
    return A.shot(node, sc || 2).then(function (cv) { cv.toBlob(function (b) { A.download(b, name + '.png'); }, 'image/png'); });
  }
  function fname(s) { return (s || 'file').replace(/[\\/:*?"<>|]/g, '').trim() || 'file'; }
  function imgFromClip(e) {
    var it = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < it.length; i++) if (it[i].type.indexOf('image') === 0) return it[i].getAsFile();
    return null;
  }

  /* ================= ID CARD ================= */
  function cardHTML(c) {
    var dob = (c.dd || c.mm || c.yy) ? [c.dd ? pad(c.dd, 2) : '', c.mm ? (MON[(+c.mm - 1) % 12] || c.mm) : '', c.yy || ''].filter(Boolean).join(' ') : '';
    var hx = A.hexOf(c.color || '') || '';
    var r = function (l, v, x) { return '<tr><th>' + l + '</th><td>' + (x || esc(v) || '&nbsp;') + '</td></tr>'; };
    return '<div class="idc ' + (c.bg === 'dark' ? 'dk' : 'lt') + '"><div class="idc-top"><span>ID CARD</span><span>No. ' + esc(c.no || '0000') + '</span></div>' +
      '<div class="idc-ph">' + (c.photo ? '<img alt="" src="' + esc(c.photo) + '">' : '<em>PHOTO</em>') + '</div>' +
      '<div class="idc-name">' + esc(c.name || 'NAME') + '</div><div class="idc-en">' + esc(c.en || '') + '</div>' +
      '<table class="idc-t">' + r('CODENAME', c.code) + r('BIRTH', dob) + r('SEX', c.gender) + r('SPECIES', c.race) + r('AFFIL.', c.affil) +
      r('COLOR', '', hx ? '<i class="sw" style="background:' + hx + '"></i>' + hx.toUpperCase() : '&nbsp;') + r('QUOTE', '', c.quote ? '&ldquo;' + esc(c.quote) + '&rdquo;' : '') + '</table></div>';
  }
  function indexHTML(c) {
    var dob = (c.dd || c.mm || c.yy) ? [c.dd ? pad(c.dd, 2) : '', c.mm ? (MON[(+c.mm - 1) % 12] || c.mm) : '', c.yy || ''].filter(Boolean).join(' ') : '';
    var hx = A.hexOf(c.color || '') || '', fg = '';
    if (hx) { var n = parseInt(hx.slice(1), 16), L = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; fg = L < 140 ? 'color:#fff;' : ''; }
    var cell = function (cls, l, v, st) { return '<div class="ix-c ' + cls + '" style="' + (st || '') + '"><i>' + l + '</i><b>' + (esc(v) || '&nbsp;') + '</b></div>'; };
    var strip = ''; for (var i = 1; i <= 10; i++) strip += '<span>' + pad(i) + '</span>';
    return '<div class="ixc"><div class="ix-t">' + esc(c.title || 'CHARACTER FILE') + '</div><div class="ix-no">no. ' + esc(c.no || '') + '</div>' +
      '<div class="ix-g">' + cell('w6', 'name', c.name) + cell('w6', 'name (english)', c.en) +
      cell('w6', 'species', c.race) + cell('w6', 'date of birth', dob) +
      cell('w6', 'age', c.age) + cell('w6', 'affiliation', c.affil) +
      cell('w6', 'symbol color', hx ? hx.toUpperCase() : '', hx ? 'background:' + hx + ';' + fg : '') + cell('w6', 'symbol', c.symbol) +
      cell('w6', 'arcanum', c.arcana) + cell('w6', 'nationality', c.nation) +
      cell('w12 tall', 'theme song', c.song) + '</div><div class="ix-s">' + strip + '</div></div>';
  }
  function viewId(main) {
    var cur = null;
    var p = h('div', { 'class': 'page wide' });
    p.innerHTML = head('02 / id card', 'ID Card', '<button class="btn" id="i-new">+ new id card</button><button class="btn" id="i-newx">+ new index card</button>') +
      '<div class="idw"><div class="idform" id="i-form"></div><div class="idprev"><div id="i-card"></div><div class="idact"><button class="btn pri" id="i-issue">issue</button><button class="btn" id="i-png">PNG</button><button class="btn" id="i-del">delete</button></div></div></div>' +
      '<h3 class="sub-h">issued <i id="i-n"></i></h3><div class="idlist" id="i-list"></div>';
    main.appendChild(p);
    var F = [['name', 'name'], ['en', 'name (english)'], ['no', 'number'], ['gender', 'sex'], ['race', 'species'], ['affil', 'affiliation'], ['code', 'codename'], ['color', 'symbol color (hex)'], ['quote', 'quote']];
    var FX = [['title', 'title'], ['no', 'number'], ['name', 'name'], ['en', 'name (english)'], ['race', 'species'], ['age', 'age'], ['affil', 'affiliation'], ['color', 'symbol color (hex)'], ['symbol', 'symbol'], ['arcana', 'arcanum type'], ['nation', 'nationality'], ['song', 'theme song']];
    function blankX() { return { id: uid(), kind: 'index', title: 'CHARACTER FILE', no: pad(S.ids.length + 1, 4), name: '', en: '', race: '', age: '', affil: '', color: '', symbol: '', arcana: '', nation: '', song: '', dd: '', mm: '', yy: '' }; }
    function dobHTML() { return '<label class="f"><span>date of birth · day / month / year</span><div class="dob"><input data-k="dd" placeholder="DD" maxlength="2" value="' + esc(cur.dd) + '"><input data-k="mm" placeholder="MM" maxlength="2" value="' + esc(cur.mm) + '"><input data-k="yy" placeholder="YYYY" maxlength="6" value="' + esc(cur.yy) + '"></div></label>'; }
    function formX() { $('#i-form').innerHTML = '<div class="fgrid">' + FX.map(function (f) { return '<label class="f"><span>' + f[1] + '</span><input data-k="' + f[0] + '" value="' + esc(cur[f[0]]) + '"></label>'; }).join('') + dobHTML() + '</div>'; }
    function blank() { return { id: uid(), name: '', en: '', no: pad(S.ids.length + 1, 4), bg: 'light', code: '', color: '', gender: '', race: '', affil: '', quote: '', dd: '', mm: '', yy: '', photo: '' }; }
    function form() {
      if (cur.kind === 'index') return formX();
      $('#i-form').innerHTML =
        '<div class="imgf"><div class="th" style="' + (cur.photo ? "background-image:url('" + cur.photo.replace(/'/g, '%27') + "')" : '') + '"></div><div class="nm">id photo<small>portrait works best</small></div><button class="btn sm" id="i-ph">' + (cur.photo ? 'change' : 'choose photo') + '</button></div>' +
        '<div class="bgsel"><span>card color</span><button class="btn sm' + (cur.bg !== 'dark' ? ' on' : '') + '" data-bg="light">white #F2F3F4</button><button class="btn sm' + (cur.bg === 'dark' ? ' on' : '') + '" data-bg="dark">black #2C2B2C</button></div><div class="fgrid">' + F.map(function (f) { return '<label class="f' + (f.length > 2 ? '' : '') + '"><span>' + f[1] + '</span><input data-k="' + f[0] + '" value="' + esc(cur[f[0]]) + '"></label>'; }).join('') +
        '<label class="f"><span>date of birth · day / month / year</span><div class="dob"><input data-k="dd" placeholder="DD" maxlength="2" value="' + esc(cur.dd) + '"><input data-k="mm" placeholder="MM" maxlength="2" value="' + esc(cur.mm) + '"><input data-k="yy" placeholder="YYYY" maxlength="6" value="' + esc(cur.yy) + '"></div></label></div>';
    }
    function prev() { $('#i-card').innerHTML = cur.kind === 'index' ? indexHTML(cur) : cardHTML(cur); }
    function list() {
      $('#i-n').textContent = S.ids.length;
      $('#i-list').innerHTML = S.ids.length ? S.ids.map(function (c) { return '<button class="idmini' + (c.id === cur.id ? ' on' : '') + '" data-id="' + c.id + '"><b>' + esc(c.name || '(Untitled)') + '</b><small>' + esc(c.en || '') + ' · No.' + esc(c.no) + '</small></button>'; }).join('') : '<p class="empty">no cards issued yet</p>';
    }
    function load(c) { cur = c; form(); prev(); list(); }
    load(S.ids[0] || blank());
    $('#i-new', p).onclick = function () { load(blank()); };
    $('#i-newx', p).onclick = function () { load(blankX()); };
    $('#i-form', p).addEventListener('input', function (e) { var k = e.target.dataset.k; if (!k) return; cur[k] = e.target.value; prev(); });
    $('#i-form', p).addEventListener('click', function (e) { var bgb = e.target.closest('[data-bg]'); if (bgb) { cur.bg = bgb.dataset.bg; form(); prev(); return; } if (e.target.id === 'i-ph') A.pickImage(700, 900).then(function (u) { if (u) { cur.photo = u; form(); prev(); } }); });
    $('#i-issue', p).onclick = function () { if (S.ids.indexOf(cur) < 0) S.ids.unshift(cur); save('ids'); list(); toast('issued ✓'); };
    $('#i-del', p).onclick = function () { if (S.ids.indexOf(cur) < 0) return load(blank()); if (confirm('Delete this card?')) { S.ids.splice(S.ids.indexOf(cur), 1); save('ids'); load(S.ids[0] || blank()); } };
    $('#i-png', p).onclick = function () { shotPng($('.idc, .ixc', p), (cur.kind === 'index' ? 'Index_' : 'ID_') + fname(cur.en || cur.name), 4); };
    $('#i-list', p).onclick = function (e) { var b = e.target.closest('.idmini'); if (b) load(S.ids.filter(function (x) { return x.id === b.dataset.id; })[0]); };
    A.setPaste(function (e) { var f = imgFromClip(e); if (f && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); A.fileToData(f, 700, 900).then(function (u) { cur.photo = u; form(); prev(); }); } });
  }

  /* ================= WRITING ================= */
  function viewWrite(main) {
    var cur = S.docs[0] || null;
    var p = h('div', { 'class': 'page wide' });
    p.innerHTML = head('03 / writing', 'Writing', '<button class="btn" id="w-new">+ new</button><button class="btn" id="w-txt">export .txt</button><button class="btn" id="w-del">delete</button>') +
      '<div class="ww"><aside class="wl" id="w-list"></aside><section class="wp"><input id="w-title" placeholder="title" class="w-title"><div id="w-body" class="w-body" contenteditable="true" data-hl spellcheck="false"></div><div class="w-foot"><span id="w-cnt"></span><span class="hint">select text for the blue highlight</span></div></section></div>';
    main.appendChild(p);
    function list() {
      $('#w-list').innerHTML = S.docs.length ? S.docs.map(function (d) { return '<button class="wi' + (d === cur ? ' on' : '') + '" data-id="' + d.id + '"><b>' + esc(d.title || 'Untitled') + '</b><small>' + esc(d.date) + ' · ' + strip(d.body).replace(/\s/g, '').length + ' chars</small></button>'; }).join('') : '<p class="empty">start a new piece</p>';
    }
    function count() { var t = strip($('#w-body').innerHTML); $('#w-cnt').textContent = t.replace(/\s/g, '').length + 'chars (no spaces) · ' + t.length + 'chars'; }
    function load(d) { cur = d; $('#w-title').value = d ? d.title : ''; $('#w-body').innerHTML = d ? d.body : ''; $('#w-title').disabled = $('#w-body').contentEditable = !!d; $('#w-body').contentEditable = d ? 'true' : 'false'; $('#w-title').disabled = !d; list(); count(); }
    load(cur);
    $('#w-new', p).onclick = function () { var d = { id: uid(), title: '', body: '', date: A.today() }; S.docs.unshift(d); save('docs'); load(d); $('#w-title').focus(); };
    $('#w-title', p).oninput = function () { if (cur) { cur.title = this.value; save('docs'); list(); } };
    $('#w-body', p).oninput = function () { if (cur) { cur.body = A.clean(this.innerHTML); save('docs'); count(); list(); } };
    $('#w-list', p).onclick = function (e) { var b = e.target.closest('.wi'); if (b) load(S.docs.filter(function (x) { return x.id === b.dataset.id; })[0]); };
    $('#w-del', p).onclick = function () { if (cur && confirm('Delete this piece?')) { S.docs.splice(S.docs.indexOf(cur), 1); save('docs'); load(S.docs[0] || null); } };
    $('#w-txt', p).onclick = function () { if (cur) A.download(new Blob([(cur.title || '') + '\r\n\r\n' + strip(cur.body).replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' }), fname(cur.title) + '.txt'); };
  }

  /* ================= INTERROGATION RECORDS ================= */
  function viewTalk(main) {
    var cur = S.talks[0] || null;
    var p = h('div', { 'class': 'page wide' });
    p.innerHTML = head('04 / records', 'Records', '<button class="btn" id="t-new">+ new record</button><button class="btn" id="t-png">PNG</button><button class="btn" id="t-del">delete</button>') +
      '<div class="ww"><aside class="wl" id="t-list"></aside><section id="t-doc"></section></div>';
    main.appendChild(p);
    var names = S.chars.map(function (c) { return c.ko || c.en; }).filter(Boolean);
    function list() { $('#t-list').innerHTML = S.talks.length ? S.talks.map(function (d) { return '<button class="wi' + (d === cur ? ' on' : '') + '" data-id="' + d.id + '"><b>' + esc(d.title || 'Untitled') + '</b><small>' + esc(d.date) + '</small></button>'; }).join('') : '<p class="empty">start a new record</p>'; }
    function line(l, i) {
      return '<div class="tl" data-i="' + i + '"><span class="tn">' + pad(i + 1) + '</span><input class="tw" list="t-names" placeholder="speaker" value="' + esc(l.who) + '"><div class="tt" contenteditable="true" data-hl data-ph="statement">' + (l.text || '') + '</div><button class="x" title="delete">&times;</button></div>';
    }
    function doc() {
      var el = $('#t-doc'); if (!cur) { el.innerHTML = '<p class="empty">press + new record</p>'; return; }
      el.innerHTML = '<datalist id="t-names">' + names.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
        '<div class="itg" id="t-sheet"><div class="itg-h"><span>INTERROGATION RECORD</span><span>FILE No. <input data-m="no" value="' + esc(cur.no) + '" size="6"></span></div>' +
        '<h2><input data-m="title" placeholder="record title" value="' + esc(cur.title) + '"></h2>' +
        '<table class="itg-m"><tr><th>SUBJECT</th><td><input data-m="subject" list="t-names" value="' + esc(cur.subject) + '"></td><th>DATE</th><td><input data-m="date" value="' + esc(cur.date) + '"></td></tr>' +
        '<tr><th>OFFICER</th><td><input data-m="officer" list="t-names" value="' + esc(cur.officer) + '"></td><th>PLACE</th><td><input data-m="place" value="' + esc(cur.place) + '"></td></tr></table>' +
        '<div class="itg-l" id="t-lines">' + (cur.lines || []).map(line).join('') + '</div><button class="btn sm" id="t-add">+ line</button>' +
        '<div class="itg-s"><div><i>SUBJECT SIGNATURE</i><input data-m="sig1" value="' + esc(cur.sig1) + '"></div><div><i>OFFICER SIGNATURE</i><input data-m="sig2" value="' + esc(cur.sig2) + '"></div></div></div>';
    }
    function load(d) { cur = d; list(); doc(); }
    load(cur);
    $('#t-new', p).onclick = function () { var d = { id: uid(), title: '', no: pad(S.talks.length + 1, 3), subject: '', officer: S.meta.user || '', place: '', date: A.today(), lines: [{ who: '', text: '' }], sig1: '', sig2: '' }; S.talks.unshift(d); save('talks'); load(d); };
    $('#t-list', p).onclick = function (e) { var b = e.target.closest('.wi'); if (b) load(S.talks.filter(function (x) { return x.id === b.dataset.id; })[0]); };
    $('#t-del', p).onclick = function () { if (cur && confirm('Delete this record?')) { S.talks.splice(S.talks.indexOf(cur), 1); save('talks'); load(S.talks[0] || null); } };
    $('#t-png', p).onclick = function () { if (cur) shotPng($('#t-sheet'), 'Record_' + fname(cur.title), 2); };
    var doc$ = $('#t-doc', p);
    doc$.addEventListener('input', function (e) {
      var t = e.target; if (!cur) return;
      if (t.dataset.m) { cur[t.dataset.m] = t.value; if (t.dataset.m === 'title') list(); }
      else { var row = t.closest('.tl'); if (!row) return; var l = cur.lines[+row.dataset.i]; if (t.classList.contains('tw')) l.who = t.value; else l.text = A.clean(t.innerHTML); }
      save('talks');
    });
    doc$.addEventListener('click', function (e) {
      if (e.target.id === 't-add') { cur.lines.push({ who: '', text: '' }); save('talks'); doc(); return; }
      if (e.target.classList.contains('x')) { var i = +e.target.closest('.tl').dataset.i; cur.lines.splice(i, 1); if (!cur.lines.length) cur.lines.push({ who: '', text: '' }); save('talks'); doc(); }
    });
  }

  /* ================= RELATION MAP ================= */
  var ET = { blood: ['blood', '#272727', ''], friend: ['friend', '#214b97', ''], love: ['love', '#b3402e', ''], hate: ['hate', '#272727', '7 6'] };
  function viewRel(main) {
    var cur = S.maps[0] || null, mode = 'move', et = 'friend', sel = null, from = null;
    var p = h('div', { 'class': 'page wide' });
    p.innerHTML = head('05 / relations', 'Relations', '<button class="btn" id="m-new">+ new map</button><button class="btn" id="m-png">PNG</button><button class="btn" id="m-del">delete map</button>') +
      '<div class="mtabs" id="m-tabs"></div><div class="mtool" id="m-tool"></div><div class="mwrap"><svg id="m-svg" viewBox="0 0 1100 620"></svg></div><div class="mleg" id="m-leg"></div><div class="msel" id="m-sel"></div>';
    main.appendChild(p);
    var svg = $('#m-svg', p);
    function tabs() { $('#m-tabs').innerHTML = S.maps.map(function (m) { return '<button class="mt' + (m === cur ? ' on' : '') + '" data-id="' + m.id + '">' + esc(m.name || '') + '</button>'; }).join(''); }
    function tool() {
      var opts = S.chars.map(function (c) { return '<option value="' + c.id + '">' + esc(c.ko || c.en || 'Untitled') + '</option>'; }).join('');
      $('#m-tool').innerHTML = !cur ? '' : '<select id="m-pick"><option value="">character...</option>' + opts + '</select><button class="btn sm" id="m-addc">+ add</button><input id="m-free" placeholder="or type a name"><button class="btn sm" id="m-addf">+ add</button><span class="sep"></span>' +
        '<button class="btn sm' + (mode === 'move' ? ' on' : '') + '" data-mode="move">move</button><button class="btn sm' + (mode === 'link' ? ' on' : '') + '" data-mode="link">link</button>' +
        Object.keys(ET).map(function (k) { return '<button class="btn sm et' + (et === k ? ' on' : '') + '" data-et="' + k + '"><i style="background:' + ET[k][1] + '"></i>' + ET[k][0] + '</button>'; }).join('');
    }
    function pos(n) { return n; }
    function draw() {
      if (!cur) { svg.innerHTML = '<text x="550" y="300" text-anchor="middle" fill="#8b8d8b" font-size="14">press + new map</text>'; return; }
      var o = '<defs><pattern id="gp" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="currentColor" stroke-opacity=".08"/></pattern></defs><rect width="1100" height="620" fill="url(#gp)"/>';
      var byId = {}; cur.nodes.forEach(function (n) { byId[n.id] = n; });
      cur.edges.forEach(function (e) {
        var a = byId[e.a], b = byId[e.b]; if (!a || !b) return; var t = ET[e.t] || ET.friend;
        var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (e.t === 'blood') o += '<line class="eg" data-e="' + e.id + '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="' + t[1] + '" stroke-width="5"/><line class="eg" data-e="' + e.id + '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="#F5F5F5" stroke-width="2"/>';
        else o += '<line class="eg' + (sel === e.id ? ' sl' : '') + '" data-e="' + e.id + '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="' + t[1] + '" stroke-width="' + (e.t === 'love' ? 2.6 : 2) + '"' + (t[2] ? ' stroke-dasharray="' + t[2] + '"' : '') + '/>';
        if (e.t === 'love') o += '<text x="' + mx + '" y="' + (my + 5) + '" text-anchor="middle" font-size="15" fill="#b3402e" pointer-events="none">&#9829;</text>';
        if (e.t === 'hate') o += '<text x="' + mx + '" y="' + (my + 5) + '" text-anchor="middle" font-size="16" fill="#272727" pointer-events="none">&#10005;</text>';
        if (e.label) o += '<text x="' + mx + '" y="' + (my - 9) + '" text-anchor="middle" font-size="12" fill="currentColor" paint-order="stroke" stroke="var(--paper)" stroke-width="4" pointer-events="none">' + esc(e.label) + '</text>';
        if (sel === e.id) o += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="#214b97" stroke-width="9" stroke-opacity=".18" pointer-events="none"/>';
      });
      cur.nodes.forEach(function (n) {
        var w = Math.max(70, esc(n.name).length * 14 + 34), on = sel === n.id || from === n.id;
        o += '<g class="nd' + (n.dead ? ' dead' : '') + '" data-n="' + n.id + '" transform="translate(' + n.x + ' ' + n.y + ')"><rect x="' + (-w / 2) + '" y="-20" width="' + w + '" height="40" rx="20" fill="' + (n.dead ? 'var(--gray-bg,#e2e2e1)' : 'var(--paper-hi,#fff)') + '" stroke="' + (on ? '#214b97' : 'currentColor') + '" stroke-width="' + (on ? 2.4 : 1.2) + '"' + (n.dead ? ' stroke-dasharray="4 3"' : '') + '/>' +
          '<text y="5" text-anchor="middle" font-size="14" fill="' + (n.dead ? '#8b8d8b' : 'currentColor') + '"' + (n.dead ? ' text-decoration="line-through"' : '') + '>' + esc(n.name) + '</text>' + (n.dead ? '<text x="' + (w / 2 - 6) + '" y="-14" font-size="15" fill="#272727" text-anchor="middle">&#10013;</text>' : '') + '</g>';
      });
      svg.innerHTML = o;
    }
    function leg() { $('#m-leg').innerHTML = Object.keys(ET).map(function (k) { return '<span><svg width="44" height="10"><line x1="0" y1="5" x2="44" y2="5" stroke="' + ET[k][1] + '" stroke-width="' + (k === 'blood' ? 4 : 2) + '"' + (ET[k][2] ? ' stroke-dasharray="' + ET[k][2] + '"' : '') + '/></svg>' + ET[k][0] + '</span>'; }).join('') + '<span><b class="dd">&#10013;</b>deceased</span>'; }
    function selbar() {
      var el = $('#m-sel'), n = cur && cur.nodes.filter(function (x) { return x.id === sel; })[0], e = cur && cur.edges.filter(function (x) { return x.id === sel; })[0];
      el.innerHTML = n ? '<b>' + esc(n.name) + '</b><button class="btn sm" id="s-dead">' + (n.dead ? 'mark alive' : 'mark deceased') + '</button><button class="btn sm" id="s-del">delete</button>'
        : e ? '<b>line</b><input id="s-lab" placeholder="label" value="' + esc(e.label) + '">' + Object.keys(ET).map(function (k) { return '<button class="btn sm et' + (e.t === k ? ' on' : '') + '" data-set="' + k + '">' + ET[k][0] + '</button>'; }).join('') + '<button class="btn sm" id="s-del">delete</button>' : '<span class="hint">drag names · "link" then click two names · click a line to edit</span>';
    }
    function all() { tabs(); tool(); draw(); leg(); selbar(); }
    function addNode(name, cid) { if (!cur || !name) return; var k = cur.nodes.length; cur.nodes.push({ id: uid(), name: name, cid: cid || '', x: 200 + (k % 6) * 140, y: 140 + Math.floor(k / 6) * 120, dead: false }); save('maps'); draw(); }
    load: { all(); }
    p.addEventListener('click', function (e) {
      var t = e.target;
      if (t.id === 'm-new') { var m = { id: uid(), name: 'Map ' + (S.maps.length + 1), nodes: [], edges: [] }; S.maps.push(m); cur = m; sel = from = null; save('maps'); all(); }
      else if (t.id === 'm-del') { if (cur && confirm('Delete this map?')) { S.maps.splice(S.maps.indexOf(cur), 1); cur = S.maps[0] || null; save('maps'); sel = null; all(); } }
      else if (t.id === 'm-png') { if (cur) shotPng($('.mwrap', p), 'Relations_' + fname(cur.name), 2); }
      else if (t.id === 'm-addc') { var s = $('#m-pick'); if (s.value) { var c = A.findChar(s.value); addNode(c.ko || c.en, c.id); s.value = ''; } }
      else if (t.id === 'm-addf') { var f = $('#m-free'); addNode(f.value.trim()); f.value = ''; }
      else if (t.dataset.mode) { mode = t.dataset.mode; from = null; tool(); draw(); }
      else if (t.closest('[data-et]') && !t.dataset.set) { et = t.closest('[data-et]').dataset.et; tool(); }
      else if (t.dataset.set) { var ed = cur.edges.filter(function (x) { return x.id === sel; })[0]; if (ed) { ed.t = t.dataset.set; save('maps'); all(); } }
      else if (t.id === 's-dead') { var nd = cur.nodes.filter(function (x) { return x.id === sel; })[0]; nd.dead = !nd.dead; save('maps'); all(); }
      else if (t.id === 's-del') { cur.nodes = cur.nodes.filter(function (x) { return x.id !== sel; }); cur.edges = cur.edges.filter(function (x) { return x.id !== sel && x.a !== sel && x.b !== sel; }); sel = null; save('maps'); all(); }
      else if (t.classList.contains('mt')) { cur = S.maps.filter(function (x) { return x.id === t.dataset.id; })[0]; sel = from = null; all(); }
      else if (t.closest('.eg')) { sel = t.closest('.eg').dataset.e; draw(); selbar(); }
    });
    p.addEventListener('dblclick', function (e) { var mt = e.target.closest('.mt'); if (mt) { var m = S.maps.filter(function (x) { return x.id === mt.dataset.id; })[0]; A.ask('map name', m.name, function (n) { if (n) { m.name = n; save('maps'); tabs(); } }); } });
    p.addEventListener('input', function (e) { if (e.target.id === 's-lab') { var ed = cur.edges.filter(function (x) { return x.id === sel; })[0]; if (ed) { ed.label = e.target.value; save('maps'); draw(); } } });
    document.addEventListener('keydown', function dk(e) {
      if (!document.body.contains(svg)) return document.removeEventListener('keydown', dk);
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { var b = $('#s-del', p); if (b) { e.preventDefault(); b.click(); } }
    });
    var drag = null;
    function pt(e) { var r = svg.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 1100, y: (e.clientY - r.top) / r.height * 620 }; }
    svg.addEventListener('pointerdown', function (e) {
      var g = e.target.closest('.nd'); if (!g || !cur) return; var id = g.dataset.n;
      if (mode === 'link') {
        if (!from) { from = id; draw(); }
        else if (from !== id) { if (!cur.edges.some(function (x) { return (x.a === from && x.b === id) || (x.a === id && x.b === from); }) || confirm('Already linked. Add another line?')) { var ne = { id: uid(), a: from, b: id, t: et, label: '' }; cur.edges.push(ne); sel = ne.id; save('maps'); } from = null; draw(); selbar(); }
        return;
      }
      sel = id; var n = cur.nodes.filter(function (x) { return x.id === id; })[0], q = pt(e); drag = { n: n, dx: n.x - q.x, dy: n.y - q.y, mv: false }; svg.setPointerCapture(e.pointerId); draw(); selbar();
    });
    svg.addEventListener('pointermove', function (e) { if (!drag) return; var q = pt(e); drag.mv = true; drag.n.x = Math.max(30, Math.min(1070, q.x + drag.dx)); drag.n.y = Math.max(24, Math.min(596, q.y + drag.dy)); draw(); });
    svg.addEventListener('pointerup', function () { if (drag && drag.mv) save('maps'); drag = null; });
    svg.addEventListener('dblclick', function (e) { var g = e.target.closest('.nd'); if (g) { var n = cur.nodes.filter(function (x) { return x.id === g.dataset.n; })[0]; A.ask('rename', n.name, function (v) { if (v) { n.name = v; save('maps'); draw(); } }); } });
    svg.addEventListener('click', function (e) { if (!e.target.closest('.nd') && !e.target.closest('.eg')) { sel = null; draw(); selbar(); } });
  }

  /* ================= WORLD ================= */
  function viewWorld(main) {
    if (!S.world[0]) S.world[0] = { tabs: [] };
    var W = S.world[0]; if (!W.tabs.length) W.tabs.push({ id: uid(), name: 'overview', quote: '', photos: [], body: '' });
    var cur = W.tabs[0];
    var p = h('div', { 'class': 'page wide' });
    p.innerHTML = head('06 / world', 'World', '<button class="btn" id="o-add">+ index</button><button class="btn" id="o-del">delete index</button>') +
      '<div class="wtabs" id="o-tabs"></div><div class="wbook"><div class="wq"><span>&ldquo;</span><textarea id="o-q" rows="2" placeholder="world quote"></textarea></div>' +
      '<div class="wphotos" id="o-ph"></div><div class="wactions"><button class="btn sm" id="o-ins">+ insert photo</button><span class="hint">paste (Ctrl+V) or drop images</span></div>' +
      '<div id="o-body" class="w-body" contenteditable="true" data-hl spellcheck="false" data-ph="write here"></div></div><div class="lb" id="o-lb" hidden></div>';
    main.appendChild(p);
    function tabs() { $('#o-tabs').innerHTML = W.tabs.map(function (t, i) { return '<button class="wt' + (t === cur ? ' on' : '') + '" style="--c:var(--t' + (i % 9 + 1) + ')" data-id="' + t.id + '">' + esc(t.name) + '</button>'; }).join(''); }
    function photos() {
      $('#o-ph').innerHTML = cur.photos.map(function (u, i) { return '<figure><img alt="" src="' + esc(u) + '" data-i="' + i + '"><button class="x" data-rm="' + i + '">&times;</button></figure>'; }).join('');
    }
    function load(t) { cur = t; $('#o-q').value = t.quote || ''; $('#o-body').innerHTML = t.body || ''; tabs(); photos(); }
    load(cur);
    function addFile(f) { A.fileToData(f, 1400, 1400).then(function (u) { if (u) { cur.photos.push(u); save('world'); photos(); } }); }
    p.addEventListener('click', function (e) {
      var t = e.target;
      if (t.id === 'o-add') { A.ask('index name', 'new index', function (n) { if (n) { var x = { id: uid(), name: n, quote: '', photos: [], body: '' }; W.tabs.push(x); save('world'); load(x); } }); }
      else if (t.id === 'o-del') { if (W.tabs.length > 1 && confirm('Delete this index?')) { W.tabs.splice(W.tabs.indexOf(cur), 1); save('world'); load(W.tabs[0]); } else if (W.tabs.length < 2) toast('Cannot delete the last index'); }
      else if (t.id === 'o-ins') A.pickImage(1400, 1400).then(function (u) { if (u) { cur.photos.push(u); save('world'); photos(); } });
      else if (t.classList.contains('wt')) load(W.tabs.filter(function (x) { return x.id === t.dataset.id; })[0]);
      else if (t.dataset.rm) { cur.photos.splice(+t.dataset.rm, 1); save('world'); photos(); }
      else if (t.tagName === 'IMG' && t.dataset.i) { var lb = $('#o-lb'); lb.hidden = false; lb.innerHTML = '<img alt="" src="' + esc(cur.photos[+t.dataset.i]) + '">'; }
      else if (t.closest('#o-lb')) $('#o-lb').hidden = true;
    });
    p.addEventListener('dblclick', function (e) { if (e.target.classList.contains('wt')) { var x = W.tabs.filter(function (z) { return z.id === e.target.dataset.id; })[0]; A.ask('index name', x.name, function (n) { if (n) { x.name = n; save('world'); tabs(); } }); } });
    $('#o-q', p).oninput = function () { cur.quote = this.value; save('world'); };
    $('#o-body', p).oninput = function () { cur.body = A.clean(this.innerHTML); save('world'); };
    var dz = $('.wbook', p);
    dz.addEventListener('dragover', function (e) { e.preventDefault(); });
    dz.addEventListener('drop', function (e) { var fs = e.dataTransfer && e.dataTransfer.files; if (fs && fs.length) { e.preventDefault(); Array.prototype.forEach.call(fs, function (f) { if (/^image/.test(f.type)) addFile(f); }); } });
    A.setPaste(function (e) { var f = imgFromClip(e); if (f) { e.preventDefault(); addFile(f); } });
  }


  /* ================= SHELF: free folders + LP records (on the characters screen) ================= */
  function ytParse(u) {
    u = String(u || '').trim(); var m;
    if ((m = u.match(/[?&]list=([\w-]+)/)) && !/[?&]v=/.test(u) && !/youtu\.be\//.test(u)) return { kind: 'list', id: m[1] };
    if ((m = u.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/))) return { kind: 'v', id: m[1] };
    return null;
  }
  var playingId = '';
  function setSpin() { $$('.lp').forEach(function (el) { var d = $('.disc', el); if (d) d.classList.toggle('spin', el.dataset.lid === playingId); }); }
  var player = null;
  function charName(cid) { var c = cid && A.findChar(cid); return c ? (c.ko || c.en || '') : ''; }
  function ensurePlayer() {
    if (player) return player;
    player = h('div', { 'class': 'lpp min', id: 'lpp' });
    player.innerHTML = '<div class="lpp-v"></div><a class="lpp-o" target="_blank" rel="noopener">open on youtube</a>';
    document.body.appendChild(player);
    var np = $('#nowp');
    np.addEventListener('click', function (e) {
      if (e.target.dataset.stop !== undefined) { $('.lpp-v', player).innerHTML = ''; np.hidden = true; player.classList.add('min'); playingId = ''; setSpin(); }
      else if (e.target.dataset.vid !== undefined) player.classList.toggle('min');
    });
    return player;
  }
  function playLP(lp) {
    var y = ytParse(lp.url); if (!y) return toast('Add a valid YouTube link to this LP');
    var pl = ensurePlayer(), src = y.kind === 'v' ? 'https://www.youtube.com/embed/' + y.id + '?autoplay=1&rel=0&playsinline=1' : 'https://www.youtube.com/embed/videoseries?list=' + y.id + '&autoplay=1&rel=0';
    $('.lpp-v', pl).innerHTML = '<iframe src="' + src + '" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
    var np = $('#nowp'), parts = [lp.title || 'untitled', lp.artist, charName(lp.cid)].filter(Boolean);
    np.innerHTML = '<i class="np-d"></i><span class="np-t">now playing &mdash; ' + esc(parts.join(' / ')) + '</span><button type="button" data-vid title="show / hide video">video</button><button type="button" data-stop title="stop">&times;</button>';
    np.hidden = false; pl.classList.add('min'); $('.lpp-o', pl).href = lp.url; playingId = lp.id; setSpin();
  }
  function discHTML(lp, d) { return '<span class="disc' + (lp.id === playingId ? ' spin' : '') + '" style="--d:' + d + 'px"><i class="dc-g"></i><i class="dc-l" style="--lc:' + (A.hexOf(lp.color || '') || '#B3402E') + '"><b>' + esc((lp.title || '').slice(0, 22)) + '</b></i><i class="dc-s"></i></span>'; }
  function lpDialog(lp, after, dcid) {
    var isNew = !lp; lp = lp || { id: uid(), title: '', artist: '', url: '', color: '', cid: dcid || '' };
    var m = h('div', { 'class': 'modal' }, '<div class="mbox lpd"><h3>' + (isNew ? 'new LP' : 'edit LP') + '</h3>' +
      '<label class="f"><span>title</span><input data-k="title" value="' + esc(lp.title) + '"></label><label class="f"><span>artist</span><input data-k="artist" value="' + esc(lp.artist) + '"></label>' +
      '<label class="f"><span>youtube link</span><input data-k="url" placeholder="https://www.youtube.com/watch?v=..." value="' + esc(lp.url) + '"></label>' +
      '<label class="f"><span>character (optional)</span><select data-k="cid"><option value="">&mdash; none (main playlist)</option>' + S.chars.map(function (c) { return '<option value="' + c.id + '"' + (lp.cid === c.id ? ' selected' : '') + '>' + esc(c.ko || c.en || 'Untitled') + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span>label color (hex)</span><input data-k="color" placeholder="#B3402E" value="' + esc(lp.color) + '"></label>' +
      '<div class="mopts"><button class="btn pri" data-a="ok">save</button>' + (isNew ? '' : '<button class="btn" data-a="del">delete</button>') + '<button class="btn" data-a="x">cancel</button></div></div>');
    document.body.appendChild(m);
    m.addEventListener('click', function (e) {
      var act = e.target.dataset && e.target.dataset.a; if (!act && e.target !== m) return; if (!act) act = 'x';
      if (act === 'ok') {
        $$('input,select', m).forEach(function (i) { lp[i.dataset.k] = i.value.trim(); });
        if (lp.color && /^[0-9a-f]{3,6}$/i.test(lp.color)) lp.color = '#' + lp.color;
        if (lp.url && !ytParse(lp.url)) return toast('That does not look like a YouTube link');
        if (isNew) S.lps.push(lp); save('lps'); m.remove(); after && after();
      } else if (act === 'del') { if (confirm('Delete this LP?')) { S.lps = S.lps.filter(function (x) { return x.id !== lp.id; }); save('lps'); m.remove(); after && after(); } }
      else m.remove();
    });
  }
  A.shelf = function (sec, cid) {
    var fi = 0, li = 0, FD = 28, LD = 36;
    function FL() { return S.folders.filter(function (f) { return (f.cid || '') === (cid || ''); }); }
    function LL() { return cid ? S.lps.filter(function (l) { return l.cid === cid; }) : []; }
    function draw() {
      var F = FL(), L = LL(); fi = Math.min(fi, Math.max(0, F.length - 1)); li = Math.min(li, Math.max(0, L.length - 1));
      sec.className = 'shelf' + (cid ? ' sm' : '');
      var nav = function (k, n) { return n > 1 ? '<div class="stk-nav"><button class="btn sm" data-flip="' + k + ':-1">&lsaquo;</button><span id="pos-' + k + '"></span><button class="btn sm" data-flip="' + k + ':1">&rsaquo;</button></div>' : '<div class="stk-nav"><span id="pos-' + k + '"></span></div>'; };
      sec.innerHTML = '<div class="sh-h"><h3 class="sub-h">folders <i>' + F.length + '</i></h3>' + (cid ? '<button class="btn sm" id="nf">+ folder</button>' : '') + '</div>' +
        (F.length ? '<div class="stk fstk" data-s="f" style="height:' + (170 + Math.min(F.length - 1, 5) * FD) + 'px">' + F.map(function (f) {
          return '<button class="mfold" type="button" data-fid="' + f.id + '" style="' + (A.hexOf(f.cover || '') ? '--cv:' + A.hexOf(f.cover) : '') + '"><span class="mf-tab">' + esc(f.name || 'Untitled') + '</span><span class="mf-body"><span class="mf-l"><b>' + esc(f.name || 'Untitled') + '</b><small>' + (f.notes || []).length + ' pages</small></span></span></button>'; }).join('') + '</div>' + nav('f', F.length) : '<p class="empty">// no folders yet</p>') +
        (cid ? '<div class="sh-h"><h3 class="sub-h">records <i>' + L.length + '</i></h3><button class="btn sm" id="nl">+ LP</button></div>' +
          (L.length ? '<div class="stk lstk" data-s="l" style="width:' + (130 + Math.min(L.length - 1, 5) * LD) + 'px;height:' + (130 + 50) + 'px">' + L.map(function (l) { return lpItem(l, 130); }).join('') + '</div>' + nav('l', L.length) : '<p class="empty">// no records yet</p>') : '');
      layout();
    }
    function layout() {
      var F = FL(), L = LL();
      $$('.mfold', sec).forEach(function (el) {
        var i = F.findIndex(function (x) { return x.id === el.dataset.fid; }), k = (i - fi + F.length) % F.length;
        el.style.setProperty('--k', Math.min(k, 6)); el.style.setProperty('--tx', (4 + (k % 4) * 23) + '%'); el.style.zIndex = 100 - k; el.classList.toggle('far', k > 5); el.classList.toggle('front', k === 0);
      });
      $$('.lp', sec).forEach(function (el) {
        var i = L.findIndex(function (x) { return x.id === el.dataset.lid; }), k = (i - li + L.length) % L.length;
        el.style.setProperty('--k', Math.min(k, 6)); el.style.zIndex = 100 - k; el.classList.toggle('far', k > 5); el.classList.toggle('front', k === 0);
      });
      var pf = $('#pos-f', sec), pl = $('#pos-l', sec);
      if (pf && F.length) pf.textContent = (fi + 1) + ' / ' + F.length + ' · ' + (F[fi].name || 'Untitled');
      if (pl && L.length) pl.textContent = (li + 1) + ' / ' + L.length + ' · ' + (L[li].title || 'untitled');
    }
    function flip(k, d) { if (k === 'f') { var n = FL().length; fi = (fi + d + n) % n; } else { var m = LL().length; li = (li + d + m) % m; } layout(); }
    draw();
    var wt = 0;
    sec.addEventListener('wheel', function (e) {
      var st = e.target.closest('.stk'); if (!st) return; e.preventDefault();
      var now = Date.now(); if (now - wt < 160) return; wt = now; var k = st.dataset.s; if ((k === 'f' ? FL() : LL()).length > 1) flip(k, e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
    sec.addEventListener('click', function (e) {
      var t = e.target;
      if (t.dataset.flip) { var q = t.dataset.flip.split(':'); return flip(q[0], +q[1]); }
      if (t.id === 'nf') { A.ask('Folder name', '', function (n) { var f = { id: uid(), name: n.trim() || 'Untitled', cover: '', notes: [], cid: cid || '' }; S.folders.push(f); save('folders'); A.go('folder', f.id); }); return; }
      if (t.id === 'nl') return lpDialog(null, draw, cid);
      var mf = t.closest('.mfold');
      if (mf) { if (mf.classList.contains('front')) return A.go('folder', mf.dataset.fid); fi = FL().findIndex(function (x) { return x.id === mf.dataset.fid; }); return layout(); }
      var lp = t.closest('.lp');
      if (lp) {
        if (!lp.classList.contains('front')) { li = LL().findIndex(function (x) { return x.id === lp.dataset.lid; }); return layout(); }
        lpClick(e, draw);
      }
    });
  };

  /* ================= DECK: main file / added folders / theme LPs — one file for a lone character, a row of spines otherwise ================= */
  var deckPos = {};
  A.deck = function (box, c, openMain) {
    function items() {
      var out = [{ t: 'main' }];
      S.folders.filter(function (f) { return f.cid === c.id; }).forEach(function (f) { out.push({ t: 'f', f: f }); });
      S.lps.filter(function (l) { return l.cid === c.id; }).forEach(function (l) { out.push({ t: 'l', l: l }); });
      return out;
    }
    var fi = deckPos[c.id] || 0;
    function title(it) { return it.t === 'main' ? (c.ko || c.en || 'Untitled') : it.t === 'f' ? (it.f.name || 'Untitled') : (it.l.title || 'untitled'); }
    function color(it) { var hx = it.t === 'main' ? A.hexOf(c.cover || '') : it.t === 'f' ? A.hexOf(it.f.cover || '') : ''; return hx || (it.t === 'l' ? '#1c1c1d' : '#E6E6E5'); }
    function cover(it, i) {
      var st = '--cv:' + color(it);
      if (it.t === 'main') return '<button class="fold dk" type="button" data-i="' + i + '" style="' + st + '"><span class="fd-back"></span><span class="fd-tab">CASE No.' + esc(c.no || pad(S.chars.indexOf(c) + 1)) + '</span><span class="fd-front"><span class="fd-label"><i>CASE FILE</i><b>' + esc(c.ko || c.en || 'Untitled') + '</b><em>' + esc(c.en || '') + '</em><small>' + esc(c.sub || '') + '</small></span><span class="fd-band"></span></span></button>';
      if (it.t === 'f') return '<button class="fold dk" type="button" data-i="' + i + '" style="' + st + '"><span class="fd-back"></span><span class="fd-tab">FOLDER</span><span class="fd-front"><span class="fd-label"><i>FOLDER</i><b>' + esc(it.f.name || 'Untitled') + '</b><em>' + (it.f.notes || []).length + ' pages</em></span><span class="fd-band"></span></span></button>';
      var l = it.l; return '<button class="fold dk lpc" type="button" data-i="' + i + '"><span class="fd-back"></span><span class="fd-tab">LP</span><span class="fd-front"><span class="dk-disc">' + discHTML(l, 250) + '</span><span class="fd-label"><i>THEME SONG</i><b>' + esc(l.title || 'untitled') + '</b><em>' + esc(l.artist || '') + '</em></span></span><span class="dk-e" data-e title="edit">&hellip;</span></button>';
    }
    function spine(it, i) {
      var cl = color(it), dark = it.t === 'l' || /^#[0-3]/.test(cl);
      return '<button class="spn' + (dark ? ' dark' : '') + (it.t === 'l' ? ' lps' : '') + '" type="button" data-i="' + i + '" style="--sc:' + cl + '" title="' + esc(title(it)) + '"><b>' + esc(title(it)) + '</b><i>' + (it.t === 'main' ? 'FILE' : it.t === 'f' ? 'DIR' : 'LP') + '</i></button>';
    }
    function draw() {
      var I = items(); fi = Math.max(0, Math.min(fi, I.length - 1)); deckPos[c.id] = fi;
      var row;
      if (I.length === 1) row = '<div class="deck one">' + cover(I[0], 0) + '</div>';
      else row = '<div class="deck row">' + I.map(function (it, i) { return i === fi ? cover(it, i) : spine(it, i); }).join('') + '</div>' +
        '<div class="stk-nav deck-nav"><button class="btn sm" data-flip="-1">&lsaquo;</button><span id="dpos">' + (fi + 1) + ' / ' + I.length + ' &middot; ' + esc(title(I[fi])) + '</span><button class="btn sm" data-flip="1">&rsaquo;</button></div>';
      box.innerHTML = row + '<div class="deck-add"><button class="btn sm" id="dkf">+ folder</button><button class="btn sm" id="dkl">+ LP</button></div>';
    }
    function flip(d) { var n = items().length; fi = (fi + d + n) % n; draw(); }
    draw();
    var wt = 0;
    box.addEventListener('wheel', function (e) { if (!e.target.closest('.deck')) return; if (items().length < 2) return; e.preventDefault(); var now = Date.now(); if (now - wt < 170) return; wt = now; flip((e.deltaY || e.deltaX) > 0 ? 1 : -1); }, { passive: false });
    box.addEventListener('click', function (e) {
      var t = e.target;
      if (t.dataset.flip) return flip(+t.dataset.flip);
      if (t.id === 'dkf') { A.ask('Folder name', '', function (n) { var f = { id: uid(), name: n.trim() || 'Untitled', cover: '', notes: [], cid: c.id }; S.folders.push(f); save('folders'); A.go('folder', f.id); }); return; }
      if (t.id === 'dkl') return lpDialog(null, function () { fi = items().length - 1; draw(); }, c.id);
      var el = t.closest('.spn, .dk'); if (!el) return;
      var I = items(), i = +el.dataset.i, it = I[i];
      if (el.classList.contains('spn')) { fi = i; return draw(); }
      if (it.t === 'main') return openMain();
      if (it.t === 'f') return A.go('folder', it.f.id);
      if (t.closest('[data-e]') || !it.l.url) return lpDialog(it.l, draw);
      playLP(it.l);
    });
  };

  function lpItem(l, d) { return '<div class="lp" style="width:' + d + 'px" data-lid="' + l.id + '"><button class="lp-d" type="button" title="play">' + discHTML(l, d) + '</button><div class="lp-c"><b>' + esc(l.title || 'untitled') + '</b><small>' + esc([l.artist, charName(l.cid)].filter(Boolean).join(' · ')) + '</small></div><button class="lp-e" type="button" data-e title="edit">&hellip;</button></div>'; }
  function lpClick(e, redraw) {
    var lp = e.target.closest('.lp'); if (!lp) return; var item = S.lps.filter(function (x) { return x.id === lp.dataset.lid; })[0]; if (!item) return;
    if (e.target.closest('[data-e]') || !item.url) return lpDialog(item, redraw);
    playLP(item);
  }
  /* ================= LP STORAGE (all records / main playlist) ================= */
  function viewLpStore(main) {
    var flt = 'all', p = h('div', { 'class': 'page wide' });
    p.innerHTML = head('lp', 'LP Storage', '<span class="mono pos" id="ln"></span><button class="btn pri" id="nl">+ LP</button>') + '<div class="mtabs" id="lf"></div><div class="lpshelf big" id="lg"></div>';
    main.appendChild(p);
    function draw() {
      var chips = [['all', 'all'], ['main', 'main playlist']], seen = {};
      S.lps.forEach(function (l) { if (l.cid && !seen[l.cid] && A.findChar(l.cid)) { seen[l.cid] = 1; chips.push([l.cid, charName(l.cid)]); } });
      $('#lf', p).innerHTML = chips.map(function (c) { return '<button class="mt' + (flt === c[0] ? ' on' : '') + '" data-f="' + c[0] + '">' + esc(c[1]) + '</button>'; }).join('');
      var ll = S.lps.filter(function (l) { return flt === 'all' || (flt === 'main' ? !l.cid : l.cid === flt); });
      $('#ln', p).textContent = ll.length + ' records';
      $('#lg', p).innerHTML = ll.map(function (l) { return lpItem(l, 170); }).join('') || '<p class="empty">// no records here yet &mdash; press + LP</p>';
    }
    draw();
    p.addEventListener('click', function (e) {
      var t = e.target; if (t.id === 'nl') return lpDialog(null, draw, flt !== 'all' && flt !== 'main' ? flt : '');
      if (t.dataset.f) { flt = t.dataset.f; draw(); return; }
      lpClick(e, draw);
    });
  }
  A.register('lpstore', viewLpStore);

  /* ================= FREE FOLDER (simple sheet / line note / interview record) ================= */
  function viewFolder(main) {
    var f = S.folders.filter(function (x) { return x.id === A.cur().id; })[0]; if (!f) return A.go('chars');
    if (!f.notes) f.notes = [];
    var open = true, sp = 0, pages = [];
    var p = h('div', { 'class': 'page wide cfpage' });
    p.innerHTML = '<div class="view-bar closed" id="vbar">' + (f.cid && A.findChar(f.cid) ? '<button class="btn" data-go="view" data-id="' + f.cid + '">&lt;- ' + esc(charName(f.cid) || 'character') + '</button>' : '<button class="btn" data-go="chars">&lt;- characters</button>') + '<button class="btn ob" id="close">close folder</button><span class="grow"></span>' +
      '<span class="ob nav"><button class="btn sm" id="pv">&lsaquo;</button><span class="mono pos" id="pn"></span><button class="btn sm" id="nx">&rsaquo;</button></span><span class="grow"></span>' +
      '<button class="btn ob" id="addnote">+ note</button><button class="btn" id="ren">rename</button><button class="btn" id="cover">cover</button><button class="btn" id="delf">delete</button></div><div id="stage"></div>';
    main.appendChild(p);
    var stage = $('#stage', p), vbar = $('#vbar', p);
    function cvs() { var hx = A.hexOf(f.cover || ''); return hx ? '--cv:' + hx : ''; }
    function noteById(id) { return f.notes.filter(function (x) { return x.id === id; })[0]; }
    function rebuild() { pages = f.notes.map(function (n, i) { return A.notePage(n, true, i + 1); }); if (sp > Math.ceil(pages.length / 2) - 1) sp = Math.max(0, Math.ceil(pages.length / 2) - 1); }
    function scale() { var r = stage.getBoundingClientRect(); return Math.max(.25, Math.min((window.innerHeight - 16 - r.top - 56) / 1122, (stage.clientWidth - 40) / 2 / 794)); }
    function draw() {
      vbar.classList.toggle('closed', !open); stage.style.cssText = cvs();
      if (!open) {
        stage.innerHTML = '<div class="fold-stage"><button class="fold" id="fold" type="button"><span class="fd-back"></span><span class="fd-tab">FOLDER</span><span class="fd-front"><span class="fd-label"><i>FILE</i><b>' + esc(f.name || 'Untitled') + '</b><em>' + f.notes.length + ' notes</em></span><span class="fd-band"></span></span></button><p class="fd-hint">click the folder to open</p></div>'; return;
      }
      if (!pages.length) { stage.innerHTML = '<div class="cf open"><p class="empty" style="padding:40px;margin:0">// empty &mdash; press + note</p></div>'; $('#pn', p).textContent = ''; return; }
      var s = scale(), w = Math.round(794 * 2 * s), hh = Math.round(1122 * s);
      stage.innerHTML = '<div class="cf open"><div class="spwrap" style="width:' + w + 'px;height:' + hh + 'px"><div class="spread" id="spread" style="width:1588px;height:1122px;transform:scale(' + s + ');transform-origin:0 0"></div></div></div>';
      var spr = $('#spread', stage), a = pages[sp * 2], b = pages[sp * 2 + 1];
      spr.appendChild(a); if (b) spr.appendChild(b); else { var bl = h('div', { 'class': 'pg cs blank' }); bl.style.width = '794px'; bl.style.height = '1122px'; spr.appendChild(bl); }
      var n = Math.ceil(pages.length / 2); $('#pn', p).textContent = (sp * 2 + 1) + (b ? '-' + (sp * 2 + 2) : '') + ' / ' + pages.length;
      $('#pv', p).disabled = sp <= 0; $('#nx', p).disabled = sp >= n - 1;
    }
    function flip(d) { var n = Math.ceil(pages.length / 2); if (sp + d >= 0 && sp + d < n) { sp += d; draw(); } }
    rebuild(); draw();
    window.addEventListener('resize', function r() { if (!document.body.contains(stage)) return window.removeEventListener('resize', r); if (open) draw(); });
    document.addEventListener('keydown', function k(e) { if (!document.body.contains(stage)) return document.removeEventListener('keydown', k); if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable) return; if (e.key === 'ArrowRight') flip(1); else if (e.key === 'ArrowLeft') flip(-1); });
    $('#pv', p).onclick = function () { flip(-1); }; $('#nx', p).onclick = function () { flip(1); };
    $('#close', p).onclick = function () { if (f.cid && A.findChar(f.cid)) A.go('view', f.cid); else A.go('chars'); };
    $('#ren', p).onclick = function () { A.ask('Folder name', f.name || '', function (n) { f.name = n.trim() || 'Untitled'; save('folders'); draw(); }); };
    $('#cover', p).onclick = function () {
      A.ask('Cover color (hex, e.g. #C9A66F). Empty = default', f.cover || '', function (v) {
      v = v.trim(); if (/^[0-9a-f]{3,6}$/i.test(v)) v = '#' + v; if (v && !A.hexOf(v)) return toast('Not a valid hex code'); f.cover = v ? A.hexOf(v) : ''; save('folders'); draw(); });
    };
    $('#delf', p).onclick = function () { if (confirm('Delete this folder and everything in it?')) { S.folders = S.folders.filter(function (x) { return x.id !== f.id; }); save('folders'); if (f.cid && A.findChar(f.cid)) A.go('view', f.cid); else A.go('chars'); } };
    $('#addnote', p).onclick = function () {
      var m = h('div', { 'class': 'modal' }, '<div class="mbox"><h3>add to this folder</h3><div class="mopts"><button class="btn" data-t="sheet">character sheet</button><button class="btn" data-t="lines">line note</button><button class="btn" data-t="interview">interview record</button><button class="btn" data-t="">cancel</button></div></div>');
      document.body.appendChild(m);
      m.addEventListener('click', function (e) {
        var t = e.target.dataset && e.target.dataset.t; if (t === undefined && e.target !== m) return; m.remove(); if (!t) return;
        f.notes.push({ id: uid(), type: t, f: { date: A.today(), officer: t === 'interview' ? (S.meta.user || '') : '' }, body: '', lines: t === 'interview' ? [{ who: '', text: '' }] : [] });
        save('folders'); rebuild(); sp = Math.ceil(pages.length / 2) - 1; draw();
      });
    };
    stage.addEventListener('input', function (e) {
      var t = e.target, pg = t.closest && t.closest('.np'); if (!pg) return; var n = noteById(pg.dataset.nid); if (!n) return;
      if (t.dataset.nf) { n.f = n.f || {}; n.f[t.dataset.nf] = t.value; }
      else if (t.dataset.nb !== undefined) n.body = A.clean(t.innerHTML);
      else if (t.dataset.iw !== undefined) n.lines[+t.closest('.iv-r').dataset.i].who = t.value;
      else if (t.dataset.it !== undefined) n.lines[+t.closest('.iv-r').dataset.i].text = A.clean(t.innerHTML);
      save('folders');
    });
    stage.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('#fold')) { open = true; draw(); return; }
      var pg = t.closest('.np'); if (!pg) return;
      if (t.dataset.nd !== undefined) { if (confirm('Delete this page?')) { f.notes = f.notes.filter(function (x) { return x.id !== pg.dataset.nid; }); save('folders'); rebuild(); draw(); } }
      else if (t.dataset.addl !== undefined) { noteById(pg.dataset.nid).lines.push({ who: '', text: '' }); save('folders'); rebuild(); draw(); }
      else if (t.dataset.dl !== undefined) { var nn = noteById(pg.dataset.nid); nn.lines.splice(+t.dataset.dl, 1); if (!nn.lines.length) nn.lines.push({ who: '', text: '' }); save('folders'); rebuild(); draw(); }
    });
  }
  A.register('folder', viewFolder);

  A.register('idcard', viewId); A.register('write', viewWrite); A.register('talk', viewTalk); A.register('relmap', viewRel); A.register('world', viewWorld);

  /* ================= MOODBOARD ================= */
  var MBC = ['#F5F5F5', '#272727', '#214B97', '#E9DDB8', '#F2C94C', '#E8B4B0', '#B8D4C0'];
  function fgOn(hx) { var n = parseInt(hx.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (r * 299 + g * 587 + b * 114) / 1000 < 140 ? '#F5F5F5' : '#272727'; }
  function viewMood(main) {
    var c = A.findChar(A.cur().id); if (!c) return A.go('chars');
    c.mood = c.mood || { items: [] }; var M = c.mood.items, sel = null;
    var p = h('div', { 'class': 'page wide' });
    p.innerHTML = '<div class="view-bar"><button class="btn" data-go="view" data-id="' + c.id + '">&lt;- ' + esc(c.ko || c.en || 'character') + '</button><span class="mono pos">MOODBOARD &middot; Ctrl+V to paste images &middot; Del removes selected</span><span class="grow"></span>' +
      '<button class="btn" id="mb-img">+ image</button><button class="btn" id="mb-txt">+ text</button><span class="mb-sw" id="mb-sw">' + MBC.map(function (x) { return '<i data-c="' + x + '" style="background:' + x + '" title="text box color"></i>'; }).join('') + '</span><button class="btn" id="mb-del">delete</button></div>' +
      '<div class="mb-wrap" id="mbw"><div class="mb-board" id="mbb"></div></div>';
    main.appendChild(p);
    var wrap = $('#mbw', p), bd = $('#mbb', p), sv = A.debounce(function () { save('chars'); }, 300);
    function byId(id) { return M.filter(function (x) { return x.id === id; })[0]; }
    function draw() {
      bd.innerHTML = '';
      M.forEach(function (it, i) {
        var d = h('div', { 'class': 'mbi ' + it.t + (it.id === sel ? ' sel' : ''), 'data-id': it.id });
        d.style.cssText = 'left:' + it.x + 'px;top:' + it.y + 'px;width:' + it.w + 'px;z-index:' + (i + 1);
        if (it.t === 'img') d.innerHTML = '<img alt="" draggable="false" src="' + esc(it.src) + '"><span class="mbr"></span>';
        else { var bg = it.bg || '#F5F5F5'; d.style.background = bg; d.style.color = fgOn(bg); d.innerHTML = '<span class="mbh"></span><div class="mbt" contenteditable="true" data-hl spellcheck="false">' + A.clean(it.text || '') + '</div><span class="mbr"></span>'; }
        bd.appendChild(d);
      });
    }
    function place(it) { var x = wrap.scrollLeft + 60 + (M.length % 6) * 28, y = wrap.scrollTop + 60 + (M.length % 6) * 28; it.x = x; it.y = y; it.id = A.uid(); M.push(it); sel = it.id; save('chars'); draw(); }
    function addImg(file) {
      A.fileToData(file, 1600, 1600).then(function (u) {
        var im = new Image(); im.onload = function () { place({ t: 'img', src: u, w: Math.min(im.naturalWidth, 320) }); }; im.src = u;
      }, function () { toast('Cannot read that image'); });
    }
    A.setPaste(function (e) {
      var its = (e.clipboardData && e.clipboardData.items) || [], got = false;
      Array.prototype.forEach.call(its, function (x) { if (x.kind === 'file' && /^image\//.test(x.type)) { got = true; addImg(x.getAsFile()); } });
      if (got) e.preventDefault();
    });
    wrap.addEventListener('dragover', function (e) { e.preventDefault(); });
    wrap.addEventListener('drop', function (e) { e.preventDefault(); Array.prototype.forEach.call(e.dataTransfer.files || [], function (f) { if (/^image\//.test(f.type)) addImg(f); }); });
    $('#mb-img', p).onclick = function () { A.pickImage(1600, 1600).then(function (u) { if (!u) return; var im = new Image(); im.onload = function () { place({ t: 'img', src: u, w: Math.min(im.naturalWidth, 320) }); }; im.src = u; }); };
    $('#mb-txt', p).onclick = function () { place({ t: 'text', text: '', w: 220, bg: '#F5F5F5' }); var t = $('.mbi.sel .mbt', bd); if (t) t.focus(); };
    $('#mb-del', p).onclick = function () { if (!sel) return toast('Select something first'); M.splice(M.indexOf(byId(sel)), 1); sel = null; save('chars'); draw(); };
    $('#mb-sw', p).onclick = function (e) { var x = e.target.dataset && e.target.dataset.c; if (!x) return; var it = sel && byId(sel); if (!it || it.t !== 'text') return toast('Select a text box first'); it.bg = x; save('chars'); draw(); };
    document.addEventListener('keydown', function k(e) {
      if (!document.body.contains(bd)) return document.removeEventListener('keydown', k);
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !(e.target.isContentEditable || /INPUT|TEXTAREA/.test(e.target.tagName))) { e.preventDefault(); $('#mb-del', p).onclick(); }
    });
    bd.addEventListener('input', function (e) { var d = e.target.closest('.mbi'); if (!d) return; var it = byId(d.dataset.id); if (it && it.t === 'text') { it.text = A.clean($('.mbt', d).innerHTML); sv(); } });
    var drag = null;
    bd.addEventListener('pointerdown', function (e) {
      var d = e.target.closest('.mbi');
      if (!d) { if (sel) { sel = null; draw(); } return; }
      var it = byId(d.dataset.id), rz = e.target.classList.contains('mbr'), grip = d.classList.contains('img') || e.target.classList.contains('mbh') || rz;
      if (sel !== it.id) { sel = it.id; $$('.mbi', bd).forEach(function (n) { n.classList.toggle('sel', n === d); }); }
      var i = M.indexOf(it); if (i < M.length - 1) { M.splice(i, 1); M.push(it); d.style.zIndex = M.length; }
      if (!grip) return;
      e.preventDefault(); drag = { it: it, d: d, rz: rz, sx: e.clientX, sy: e.clientY, x: it.x, y: it.y, w: it.w }; d.setPointerCapture(e.pointerId);
    });
    bd.addEventListener('pointermove', function (e) {
      if (!drag) return; var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (drag.rz) { drag.it.w = Math.max(70, Math.round(drag.w + dx)); drag.d.style.width = drag.it.w + 'px'; }
      else { drag.it.x = Math.max(0, Math.round(drag.x + dx)); drag.it.y = Math.max(0, Math.round(drag.y + dy)); drag.d.style.left = drag.it.x + 'px'; drag.d.style.top = drag.it.y + 'px'; }
    });
    function end() { if (drag) { drag = null; save('chars'); } }
    bd.addEventListener('pointerup', end); bd.addEventListener('pointercancel', end);
    draw();
  }
  A.register('mood', viewMood);
})();
