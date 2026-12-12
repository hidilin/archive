(function () {
  'use strict';
  var A = window.AR, S = A.S, $ = A.$, $$ = A.$$, esc = A.esc, h = A.h, uid = A.uid, pad = A.pad, save = A.save, toast = A.toast, head = A.head;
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
    $('#t-new', p).onclick = function () { var d = { id: uid(), title: '', no: pad(S.talks.length + 1, 3), subject: '', officer: '', place: '', date: A.today(), lines: [{ who: '', text: '' }], sig1: '', sig2: '' }; S.talks.unshift(d); save('talks'); load(d); };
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
    p.addEventListener('dblclick', function (e) { var mt = e.target.closest('.mt'); if (mt) { var m = S.maps.filter(function (x) { return x.id === mt.dataset.id; })[0], n = prompt('map name', m.name); if (n) { m.name = n; save('maps'); tabs(); } } });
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
    svg.addEventListener('dblclick', function (e) { var g = e.target.closest('.nd'); if (g) { var n = cur.nodes.filter(function (x) { return x.id === g.dataset.n; })[0], v = prompt('rename', n.name); if (v) { n.name = v; save('maps'); draw(); } } });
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
      if (t.id === 'o-add') { var n = prompt('index name', 'new index'); if (n) { var x = { id: uid(), name: n, quote: '', photos: [], body: '' }; W.tabs.push(x); save('world'); load(x); } }
      else if (t.id === 'o-del') { if (W.tabs.length > 1 && confirm('Delete this index?')) { W.tabs.splice(W.tabs.indexOf(cur), 1); save('world'); load(W.tabs[0]); } else if (W.tabs.length < 2) toast('Cannot delete the last index'); }
      else if (t.id === 'o-ins') A.pickImage(1400, 1400).then(function (u) { if (u) { cur.photos.push(u); save('world'); photos(); } });
      else if (t.classList.contains('wt')) load(W.tabs.filter(function (x) { return x.id === t.dataset.id; })[0]);
      else if (t.dataset.rm) { cur.photos.splice(+t.dataset.rm, 1); save('world'); photos(); }
      else if (t.tagName === 'IMG' && t.dataset.i) { var lb = $('#o-lb'); lb.hidden = false; lb.innerHTML = '<img alt="" src="' + esc(cur.photos[+t.dataset.i]) + '">'; }
      else if (t.closest('#o-lb')) $('#o-lb').hidden = true;
    });
    p.addEventListener('dblclick', function (e) { if (e.target.classList.contains('wt')) { var x = W.tabs.filter(function (z) { return z.id === e.target.dataset.id; })[0], n = prompt('index name', x.name); if (n) { x.name = n; save('world'); tabs(); } } });
    $('#o-q', p).oninput = function () { cur.quote = this.value; save('world'); };
    $('#o-body', p).oninput = function () { cur.body = A.clean(this.innerHTML); save('world'); };
    var dz = $('.wbook', p);
    dz.addEventListener('dragover', function (e) { e.preventDefault(); });
    dz.addEventListener('drop', function (e) { var fs = e.dataTransfer && e.dataTransfer.files; if (fs && fs.length) { e.preventDefault(); Array.prototype.forEach.call(fs, function (f) { if (/^image/.test(f.type)) addFile(f); }); } });
    A.setPaste(function (e) { var f = imgFromClip(e); if (f) { e.preventDefault(); addFile(f); } });
  }

  A.register('idcard', viewId); A.register('write', viewWrite); A.register('talk', viewTalk); A.register('relmap', viewRel); A.register('world', viewWorld);
})();
