/* (archive) — case file app */
(function () {
  'use strict';

  /* ================= helpers ================= */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function nl(s) { return esc(s).replace(/\n/g, '<br>'); }
  function uid() { return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function pad(n, l) { n = String(n); while (n.length < (l || 2)) n = '0' + n; return n; }
  function today() { var d = new Date(); return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); }
  function hexOf(s) { var m = /#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/i.exec(s || ''); return m ? m[0] : ''; }
  function debounce(fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('on'); }, 2200); }
  function h(tag, attrs, html) { var e = document.createElement(tag); if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }

  /* keep only a tiny safe subset of html (blue highlight spans, line breaks) */
  function clean(html) {
    var t = document.createElement('template'); t.innerHTML = String(html || '');
    (function walk(n) {
      Array.prototype.slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) return;
        if (c.nodeType !== 1) { n.removeChild(c); return; }
        var tag = c.tagName.toLowerCase();
        if (['span', 'div', 'br', 'b', 'i', 'font', 'p'].indexOf(tag) < 0) {
          var txt = document.createTextNode(c.textContent); n.replaceChild(txt, c); return;
        }
        var col = '';
        if (tag === 'font') col = c.getAttribute('color') || '';
        var st = c.getAttribute('style') || ''; var m = /color:\s*([^;]+)/i.exec(st); if (m) col = m[1];
        while (c.attributes.length) c.removeAttribute(c.attributes[0].name);
        if (col && /^(#[0-9a-f]{3,8}|rgb\([\d\s,]+\))$/i.test(col.trim())) c.setAttribute('style', 'color:' + col.trim());
        walk(c);
      });
    })(t.content);
    return t.innerHTML;
  }

  /* ================= storage (IndexedDB) ================= */
  var DB = {
    db: null,
    open: function () {
      return new Promise(function (res) {
        try {
          var r = indexedDB.open('archive-app', 1);
          r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
          r.onsuccess = function () { DB.db = r.result; res(); };
          r.onerror = function () { res(); };
        } catch (e) { res(); }
      });
    },
    get: function (k) {
      return new Promise(function (res) {
        if (!DB.db) { try { res(JSON.parse(localStorage.getItem('ar:' + k))); } catch (e) { res(null); } return; }
        var q = DB.db.transaction('kv').objectStore('kv').get(k);
        q.onsuccess = function () { res(q.result == null ? null : q.result); };
        q.onerror = function () { res(null); };
      });
    },
    set: function (k, v) {
      return new Promise(function (res) {
        if (!DB.db) { try { localStorage.setItem('ar:' + k, JSON.stringify(v)); } catch (e) {} res(); return; }
        var tx = DB.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k);
        tx.oncomplete = function () { res(); }; tx.onerror = function () { res(); };
      });
    }
  };
  var S = { chars: [], memos: [], todos: [], lists: [], backups: [], links: [], meta: {} };
  var KEYS = ['chars', 'memos', 'todos', 'lists', 'backups', 'links', 'meta'];
  var pending = {};
  var flush = debounce(function () { Object.keys(pending).forEach(function (k) { DB.set(k, S[k]); }); pending = {}; }, 350);
  function save(k) { pending[k] = 1; flush(); }
  window.addEventListener('beforeunload', function () { Object.keys(pending).forEach(function (k) { DB.set(k, S[k]); }); });

  function migrate() {
    if (!Array.isArray(S.lists)) S.lists = [];
    if (!S.lists.length && S.todos && S.todos.length) { S.lists.push({ id: uid(), name: 'checklist', items: S.todos }); S.todos = []; save('lists'); save('todos'); }
  }

  /* ================= images ================= */
  function fileToData(file, maxW, maxH) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var w = img.naturalWidth, hh = img.naturalHeight, k = Math.min(1, maxW / w, maxH / hh);
          var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(hh * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var out = c.toDataURL('image/webp', 0.9);
          if (out.indexOf('image/webp') < 0) out = c.toDataURL('image/jpeg', 0.9);
          res(out);
        };
        img.onerror = rej; img.src = fr.result;
      };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }
  function pickImage(maxW, maxH) {
    return new Promise(function (res) {
      var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
      i.onchange = function () { var f = i.files[0]; if (!f) return res(null); fileToData(f, maxW, maxH).then(res, function () { toast('사진을 읽을 수 없어요'); res(null); }); };
      i.click();
    });
  }

  /* ================= router ================= */
  var cur = { name: 'home', id: null };
  var pasteFn = null;
  function setPaste(fn) { if (pasteFn) document.removeEventListener('paste', pasteFn); pasteFn = fn; if (fn) document.addEventListener('paste', fn); }
  function go(name, id) {
    setPaste(null);
    cur = { name: name, id: id || null };
    document.body.classList.toggle('home', name === 'home');
    document.body.classList.toggle('inner', name !== 'home');
    $('#top').hidden = name === 'home';
    $$('#gnav a').forEach(function (a) {
      var m = a.dataset.go, on = m === name || (m === 'chars' && (name === 'view' || name === 'edit'));
      a.classList.toggle('on', on);
    });
    var main = $('#main'); main.innerHTML = '';
    window.scrollTo(0, 0);
    ({ home: viewHome, chars: viewChars, view: viewChar, edit: viewEdit, ideas: viewIdeas, backup: viewBackup, links: viewLinks }[name] || viewHome)(main);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-go]');
    if (a) { e.preventDefault(); go(a.dataset.go, a.dataset.id); }
  });

  /* ================= HOME (case file) ================= */
  function viewHome(main) {
    var n = S.chars.length;
    main.innerHTML =
      '<section class="stage">' +
      '<div class="f-back"><div class="f-tab"><span>case file</span><b>No.' + pad(n, 3) + '</b></div><div class="f-tab2">archive</div></div>' +
      '<div class="f-sheet">' +
        '<div class="s-meta"><span>archive</span><span>' + today() + '</span></div>' +
        '<h1 class="home-title">(archive)</h1>' +
        '<div class="s-line"><span>characters <b>' + n + '</b></span><span>memos <b>' + S.memos.length + '</b></span><span>cards <b>' + S.backups.length + '</b></span></div>' +
      '</div>' +
      '<svg class="pclip" viewBox="0 0 24 84" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"><path d="M17 30V68a8 8 0 0 1-16 0V16a6 6 0 0 1 12 0V62a3 3 0 0 1-6 0V28"/></svg>' +
      '<div class="f-front">' +
        tile('chars', '01', 'i-floppy', 'characters', '캐릭터') +
        tile('ideas', '02', 'i-cassette', 'ideas', '아이디어') +
        tile('links', '03', 'i-radio', 'links', '링크') +
        tile('backup', '04', 'i-cd', 'backup', '백업') +
      '</div>' +
      '</section>';
  }
  function tile(go_, no, icon, name, ko) {
    return '<button class="tile" type="button" data-go="' + go_ + '"><span class="no">' + no + '</span><svg><use href="#' + icon + '"/></svg><span><h2>' + name + '</h2><small>' + ko + '</small></span></button>';
  }

  /* ================= page head ================= */
  function head(kicker, title, ctrl) {
    return '<div class="sec-head"><div><div class="sec-kicker">' + kicker + '</div><h1 class="sec-title">' + title + '</h1></div><div class="ctrl">' + (ctrl || '') + '</div></div>';
  }

  /* ================= CHARACTERS ================= */
  function viewChars(main) {
    var arr = S.chars;
    var p = h('div', { 'class': 'page' });
    p.innerHTML = head('archive', 'characters', '<span class="mono pos">' + arr.length + ' files</span><button class="sq" data-rprev aria-label="이전"><svg style="transform:scaleX(-1)"><use href="#i-arrow"/></svg></button><button class="sq" data-rnext aria-label="다음"><svg><use href="#i-arrow"/></svg></button><button class="btn pri" id="newchar">+ new</button>') +
      '<div class="rail" tabindex="0" data-rail></div><div class="progress"><i data-bar></i></div>';
    main.appendChild(p);
    var rail = $('[data-rail]', p);
    if (!arr.length) { rail.innerHTML = '<p class="empty">// 아직 캐릭터가 없어요. 오른쪽 위 + new 로 첫 캐릭터를 만들어요.</p>'; }
    arr.forEach(function (c, i) {
      var a = h('button', { 'class': 'rc', type: 'button', title: c.ko || c.en || '', 'data-go': 'view', 'data-id': c.id });
      a.style.setProperty('--i', Math.min(i, 12));
      a.innerHTML = c.card ? '<img alt="" draggable="false" src="' + esc(c.card) + '">' : '<svg preserveAspectRatio="none" viewBox="0 0 100 200"><line x1="0" y1="0" x2="100" y2="200"/><line x1="100" y1="0" x2="0" y2="200"/></svg>';
      rail.appendChild(a);
    });
    var nb = h('button', { 'class': 'rc new', type: 'button', id: 'newchar2' }, '+ new'); rail.appendChild(nb);
    $('#newchar', p).onclick = $('#newchar2', p).onclick = function () {
      var c = { id: uid(), created: today(), rel: [{}], items: [{}], refs: [{ type: 'img' }] }; S.chars.push(c); save('chars'); go('edit', c.id);
    };
    initRail(p, rail);
  }
  function initRail(p, rail) {
    var bar = $('[data-bar]', p), prev = $('[data-rprev]', p), next = $('[data-rnext]', p);
    function step() { var c = rail.firstElementChild; if (!c) return 260; var g = parseFloat(getComputedStyle(rail).columnGap) || 20; return c.getBoundingClientRect().width + g; }
    function upd() { var sw = rail.scrollWidth || 1, cw = rail.clientWidth || 1; bar.style.width = Math.min(100, cw / sw * 100) + '%'; bar.style.left = (rail.scrollLeft / sw * 100) + '%'; }
    function mv(d) { var n = Math.max(1, Math.floor(rail.clientWidth / step()) - 1); rail.scrollBy({ left: d * step() * n, behavior: 'smooth' }); }
    prev.onclick = function () { mv(-1); }; next.onclick = function () { mv(1); };
    rail.addEventListener('scroll', function () { requestAnimationFrame(upd); }, { passive: true });
    rail.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.preventDefault(); mv(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); mv(-1); } });
    var down = false, sx = 0, sl = 0, moved = false;
    rail.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button !== 0) return; down = true; moved = false; sx = e.clientX; sl = rail.scrollLeft; });
    window.addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - sx; if (!moved && Math.abs(dx) > 6) { moved = true; rail.classList.add('drag'); } if (moved) rail.scrollLeft = sl - dx; });
    window.addEventListener('pointerup', function () { if (!down) return; down = false; if (moved) setTimeout(function () { rail.classList.remove('drag'); }, 0); });
    rail.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    upd();
  }

  /* ================= character sheet ================= */
  var SECS = [
    { id: 'profile', title: '인적사항', en: 'PROFILE', f: [
      { k: 'ko', l: '한글 이름', h: 1 }, { k: 'hanja', l: '한자 이름', h: 1 }, { k: 'en', l: '영문 이름', h: 1 }, { k: 'orig', l: '원문 이름', h: 1 },
      { k: 'nmean', l: '이름의 뜻', t: 'a' }, { k: 'nother', l: '이름 · 그 외' },
      { k: 'birth', l: '생년월일', h: 1 }, { k: 'zodiac', l: '별자리', h: 1 }, { k: 'bflower', l: '탄생화 / 의미', h: 1 }, { k: 'bstone', l: '탄생석 / 의미', h: 1 }, { k: 'bother', l: '생일 · 그 외' },
      { k: 'age', l: '나이', h: 1 }, { k: 'hw', l: '신장 / 체중', h: 1, p: 'cm / kg' }, { k: 'blood', l: '혈액형', h: 1 }, { k: 'relig', l: '종교', h: 1 },
      { k: 'nation', l: '국적 / 거주지' }, { k: 'race', l: '종족' }, { k: 'era', l: '시대', h: 1 }, { k: 'job', l: '직업', h: 1 }, { k: 'hobby', l: '취미' }, { k: 'src', l: '출처' }, { k: 'etc', l: '기타', t: 'a' }] },
    { id: 'detail', title: '세부 설정', en: 'DETAIL', f: [
      { k: 'fam', l: '가족 관계', p: '예) 2남 1녀 중 둘째' }, { k: 'famset', l: '가족 설정', t: 'a', p: '부모님/형제자매 설정, 가족간 사이, 분위기 등' },
      { k: 'edu', l: '최종 학력' }, { k: 'eduset', l: '교육 설정', t: 'a', p: '전공/성적/배워본 것/잘하는 과목, 못하는 과목 등' },
      { k: 'religset', l: '종교 설정', t: 'a', p: '세례명 등' }] },
    { id: 'rel', title: '관계', en: 'RELATIONS', rep: 'rel' },
    { id: 'look', title: '외관', en: 'APPEARANCE', f: [
      { g: '기본', k: 'h2', l: '신장 (cm)', h: 1 }, { g: '기본', k: 'w2', l: '체중 (kg)', h: 1 },
      { g: '머리', k: 'hairc', l: '색상', t: 'c', h: 1 }, { g: '머리', k: 'hairst', l: '스타일', h: 1 }, { g: '머리', k: 'bang', l: '앞머리', h: 1 }, { g: '머리', k: 'back', l: '뒷머리', h: 1 },
      { g: '눈썹', k: 'browc', l: '색상', t: 'c' },
      { g: '눈', k: 'eyec', l: '색상', t: 'c', h: 1 }, { g: '눈', k: 'pupil', l: '동공', t: 'c', h: 1 }, { g: '눈', k: 'lid', l: '쌍꺼풀 유무', h: 1 }, { g: '눈', k: 'lash', l: '속눈썹 길이/묘사', h: 1 }, { g: '눈', k: 'eyeshape', l: '눈매 묘사', t: 'a' },
      { g: '코', k: 'nose', l: '묘사', t: 'a' },
      { g: '입술', k: 'lipc', l: '색상', t: 'c', h: 1 }, { g: '입술', k: 'lip', l: '묘사', h: 1 },
      { g: '전체', k: 'face', l: '얼굴형', h: 1 }, { g: '전체', k: 'skin', l: '피부 색상', t: 'c', h: 1 }, { g: '전체', k: 'body', l: '체형', h: 1 }, { g: '전체', k: 'mood', l: '분위기', h: 1 },
      { g: '신체 특징', k: 'bodyetc', l: '그 외', t: 'a' },
      { g: '상징', k: 'symbol', l: '캐릭터 상징', t: 'a', p: '캐릭터를 상징/대표하는 물건 등' }] },
    { id: 'ing', title: '마도학', en: 'ARCANUM', rep: 'abi' },
    { id: 'main', title: '주능력', en: 'MAIN ABILITY', rep: 'abm' },
    { id: 'sub', title: '부능력', en: 'SUB ABILITY', rep: 'abs' },
    { id: 'person', title: '성격', en: 'PERSONALITY', f: [
      { k: 'pkw', l: '성격 키워드' }, { k: 'skill', l: '특기' }, { k: 'psum', l: '성격 간략 서술', t: 'a' }, { k: 'habit', l: '습관 / 버릇', t: 'a' },
      { k: 'like', l: '호', h: 1, t: 'a' }, { k: 'dislike', l: '불호', h: 1, t: 'a' },
      { k: 'ckw', l: '캐릭터 키워드' }, { k: 'catch', l: '캐치프레이즈' }, { k: 'concept', l: '캐릭터 구상 키워드/문장', t: 'a', p: '구상할 때 조합한 키워드/문장 리스트' }] },
    { id: 'health', title: '건강', en: 'HEALTH', f: [
      { k: 'ill', l: '지병', h: 1 }, { k: 'allergy', l: '알레르기', h: 1 }, { k: 'sight', l: '시력 (좌 / 우)', h: 1 }, { k: 'glass', l: '안경 유무', h: 1 }, { k: 'hetc', l: '기타 건강 설정', t: 'a' }] },
    { id: 'items', title: '소지품', en: 'BELONGINGS', rep: 'items' },
    { id: 'secret', title: '비밀 설정', en: 'CLASSIFIED', f: [
      { k: 'skw', l: '비설 키워드' }, { k: 'ssum', l: '비설 간략 서술', t: 'a' }] },
    { id: 'refs', title: '참고 이미지 · 링크', en: 'REFERENCE', rep: 'refs' },
    { id: 'free', title: '그 외', en: 'NOTE', f: [{ k: 'free', l: '위에서 작성하지 못한 사항', t: 'a' }] }
  ];
  var HEAD = [{ k: 'no', l: '파일 번호', h: 1, p: '예) 01' }, { k: 'sub', l: '부제 / 한 줄 소개', h: 1 }, { k: 'bgmt', l: '테마곡 제목', h: 1, p: '곡명 - 아티스트' }, { k: 'bgml', l: '테마곡 링크', h: 1, p: 'https://...' }];
  var REP = {
    rel: { cols: [['name', '이름', '1fr'], ['rel', '관계', '1fr'], ['memo', '메모', '2fr']], add: '+ 관계 추가' },
    items: { cols: [['v', '물건', '1fr']], add: '+ 물건 추가' },
    abi: { cols: [['name', '이름', '1fr'], ['memo', '설명', '2fr']], add: '+ 마도학 추가' },
    abm: { cols: [['name', '이름', '1fr'], ['memo', '설명', '2fr']], add: '+ 주능력 추가' },
    abs: { cols: [['name', '이름', '1fr'], ['memo', '설명', '2fr']], add: '+ 부능력 추가' },
    refs: { cols: [['type', '종류', '76px', 'sel'], ['url', '이미지 / 링크', '2fr', 'img'], ['cap', '설명', '1.2fr']], add: '+ 행 추가' }
  };

  function cval(f, d) {
    var v = String(d[f.k] || '').trim(); if (!v) return '';
    if (f.t === 'c') { var hx = hexOf(v); if (hx) { var rest = v.replace(hx, '').trim(); return '<i class="cs-sw" style="background:' + hx + '"></i><span class="cs-hex">' + esc(hx.toUpperCase()) + '</span>' + (rest ? ' ' + esc(rest) : ''); } }
    return nl(v);
  }
  function ctable(s, d) {
    var list = []; s.f.forEach(function (f) { var v = cval(f, d); if (v) list.push({ f: f, v: v }); });
    if (!list.length) return '';
    var o = '<table class="cs-t">', g = null, i = 0;
    while (i < list.length) {
      var a = list[i], b = list[i + 1];
      if (a.f.g && a.f.g !== g) { g = a.f.g; o += '<tr class="g"><th colspan="4">' + esc(g) + '</th></tr>'; }
      if (a.f.h && b && b.f.h && b.f.g === a.f.g) { o += '<tr><th>' + esc(a.f.l) + '</th><td>' + a.v + '</td><th>' + esc(b.f.l) + '</th><td>' + b.v + '</td></tr>'; i += 2; }
      else { o += '<tr><th>' + esc(a.f.l) + '</th><td colspan="3">' + a.v + '</td></tr>'; i++; }
    }
    return o + '</table>';
  }
  function sheet(d) {
    var fig = function (u, cap) { return u ? '<figure class="cs-fig"><img src="' + esc(u) + '" alt=""><figcaption>' + cap + '</figcaption></figure>' : ''; };
    var media = fig(d.img1, 'FULL / HALF') + fig(d.img2, 'HEAD');
    var bgm = d.bgmt ? '<span>BGM &#9835; ' + (d.bgml ? '<a href="' + esc(d.bgml) + '" target="_blank" rel="noopener">' + esc(d.bgmt) + '</a>' : esc(d.bgmt)) + '</span>' : '<span></span>';
    var o = '<div class="cs"><div class="cs-head"><span>CHARACTER FILE' + (d.no ? ' <b>No.' + esc(d.no) + '</b>' : '') + '</span>' + bgm + '</div>';
    o += '<div class="cs-top"><p class="cs-name">' + esc(d.ko || d.en || '이름 없음') + '</p>';
    var en = [d.en, d.hanja, d.orig].filter(Boolean).join('  /  '); if (en) o += '<p class="cs-en">' + esc(en) + '</p>';
    if (d.sub) o += '<p class="cs-sub">' + esc(d.sub) + '</p>';
    o += '</div><div class="cs-grid' + (media ? '' : ' nm') + '">' + (media ? '<div class="cs-media">' + media + '</div>' : '') + '<div class="cs-main">';
    SECS.forEach(function (s, i) {
      var body = '';
      if (s.rep === 'rel') {
        var rows = (d.rel || []).filter(function (r) { return r.name || r.rel || r.memo; });
        if (rows.length) body = '<table class="cs-t rel"><thead><tr><th>이름</th><th>관계</th><th>메모</th></tr></thead>' + rows.map(function (r) { return '<tr><td>' + nl(r.name) + '</td><td>' + nl(r.rel) + '</td><td>' + nl(r.memo) + '</td></tr>'; }).join('') + '</table>';
      } else if (s.rep === 'abi' || s.rep === 'abm' || s.rep === 'abs') {
        var ab = (d[s.rep] || []).filter(function (r) { return r.name || r.memo; });
        if (ab.length) body = '<table class="cs-t rel two"><thead><tr><th>이름</th><th>설명</th></tr></thead>' + ab.map(function (r) { return '<tr><td>' + nl(r.name) + '</td><td>' + nl(r.memo) + '</td></tr>'; }).join('') + '</table>';
      } else if (s.rep === 'items') {
        var it = (d.items || []).filter(function (r) { return r.v; });
        if (it.length) body = '<ul class="cs-list">' + it.map(function (r) { return '<li>' + nl(r.v) + '</li>'; }).join('') + '</ul>';
      } else if (s.rep === 'refs') {
        var rf = (d.refs || []).filter(function (r) { return r.url; });
        var im = rf.filter(function (r) { return r.type !== 'link'; }), lk = rf.filter(function (r) { return r.type === 'link'; });
        if (im.length) body += '<div class="cs-refs">' + im.map(function (r) { return '<figure class="cs-fig"><img src="' + esc(r.url) + '" alt="">' + (r.cap ? '<figcaption>' + esc(r.cap) + '</figcaption>' : '') + '</figure>'; }).join('') + '</div>';
        if (lk.length) body += '<ul class="cs-list">' + lk.map(function (r) { return '<li><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.cap || r.url) + '</a></li>'; }).join('') + '</ul>';
      } else body = ctable(s, d);
      if (body) o += '<div class="cs-sec"><h3><span>' + s.title + '</span><i>' + pad(i + 1) + ' / ' + s.en + '</i></h3>' + body + '</div>';
    });
    return o + '</div></div></div>';
  }
  function findChar(id) { for (var i = 0; i < S.chars.length; i++) if (S.chars[i].id === id) return S.chars[i]; return null; }

  function viewChar(main) {
    var c = findChar(cur.id); if (!c) return go('chars');
    var p = h('div', { 'class': 'page' });
    p.innerHTML = '<div class="view-bar"><button class="btn" data-go="chars">&lt;- characters</button><span class="grow"></span><button class="btn" data-go="edit" data-id="' + c.id + '">edit</button><button class="btn" id="delchar">delete</button></div><div style="margin-top:22px">' + sheet(c) + '</div>';
    main.appendChild(p);
    $('#delchar', p).onclick = function () {
      if (!confirm('이 캐릭터를 삭제할까요?\n(되돌릴 수 없어요. 먼저 data > 백업 파일로 저장해 두면 안전해요.)')) return;
      S.chars = S.chars.filter(function (x) { return x.id !== c.id; }); save('chars'); go('chars');
    };
  }

  /* ----- editor ----- */
  function fieldHTML(f, d) {
    var v = d[f.k] || '';
    var c = f.t === 'a' ? '<textarea data-k="' + f.k + '" placeholder="' + esc(f.p || '') + '">' + esc(v) + '</textarea>'
      : f.t === 'c' ? '<div class="cw"><i class="sw" style="background:' + (hexOf(v) || 'transparent') + '"></i><input data-k="' + f.k + '" value="' + esc(v) + '" placeholder="#214B97 또는 색 이름"></div>'
      : '<input data-k="' + f.k + '" value="' + esc(v) + '" placeholder="' + esc(f.p || '') + '">';
    return '<label class="f' + (f.h ? '' : ' full') + '"><span>' + esc(f.l) + '</span>' + c + '</label>';
  }
  function imgField(k, label, hint, d) {
    var u = d[k] || '';
    return '<div class="imgf"><div class="th" style="' + (u ? 'background-image:url(' + "'" + u.replace(/'/g, '%27') + "'" + ')' : '') + '"></div><div class="nm">' + label + '<small>' + hint + '</small></div>' +
      '<button class="btn sm" type="button" data-pick="' + k + '">' + (u ? '바꾸기' : '사진 선택') + '</button>' + (u ? '<button class="btn sm" type="button" data-unpick="' + k + '">삭제</button>' : '') + '</div>';
  }
  function repHTML(id, d) {
    var R = REP[id], arr = d[id] || (d[id] = [{}]);
    var tpl = R.cols.map(function (c) { return c[2]; }).join(' ') + ' 24px';
    var o = '<div data-rep="' + id + '">';
    arr.forEach(function (row, i) {
      o += '<div class="rrow" style="grid-template-columns:' + tpl + '">';
      R.cols.forEach(function (c) {
        if (c[3] === 'sel') o += '<select data-r="' + id + '" data-i="' + i + '" data-c="' + c[0] + '"><option value="img"' + (row[c[0]] !== 'link' ? ' selected' : '') + '>이미지</option><option value="link"' + (row[c[0]] === 'link' ? ' selected' : '') + '>링크</option></select>';
        else if (c[3] === 'img' && row.type !== 'link') o += '<span><button class="btn sm" type="button" data-rpick="' + id + '" data-i="' + i + '">' + (row.url ? '사진 바꾸기' : '사진 선택') + '</button>' + (row.url ? ' <img alt="" src="' + esc(row.url) + '" style="height:26px;vertical-align:middle;margin-left:6px;border:1px solid var(--hair)">' : '') + '</span>';
        else o += '<input placeholder="' + esc(c[1]) + '" data-r="' + id + '" data-i="' + i + '" data-c="' + c[0] + '" value="' + (c[0] === 'url' && String(row[c[0]] || '').indexOf('data:') === 0 ? '' : esc(row[c[0]] || '')) + '">';
      });
      o += '<button class="x" type="button" data-rm="' + id + '" data-i="' + i + '" title="삭제">&times;</button></div>';
    });
    return o + '</div><button class="btn add" type="button" data-add="' + id + '">' + R.add + '</button>';
  }
  function viewEdit(main) {
    var d = findChar(cur.id); if (!d) return go('chars');
    var p = h('div', { 'class': 'page' });
    p.innerHTML = '<div class="view-bar"><button class="btn" data-go="chars">&lt;- characters</button><span class="mono pos" id="saved">저장됨</span><span class="grow"></span><button class="btn pri" data-go="view" data-id="' + d.id + '">done -&gt;</button></div>' +
      '<div class="ed" style="margin-top:14px"><div class="ed-form" id="form"></div><div class="ed-pv" id="pv"></div></div>';
    main.appendChild(p);
    var form = $('#form', p), pv = $('#pv', p);
    function build() {
      var o = '<div class="fsec" style="margin-top:6px"><h4><span>파일 정보 · 이미지</span><i>HEADER</i></h4><div class="fgrid">' + HEAD.map(function (f) { return fieldHTML(f, d); }).join('') + '</div>' +
        imgField('card', '캐릭터 카드 이미지', '목록에 뜨는 세로 1:2 사진 (예: 800x1600)', d) +
        imgField('img1', '반신 / 전신 이미지', '스탠딩 일러스트', d) +
        imgField('img2', '두상 이미지', '증명사진 / 얼굴', d) + '</div>';
      SECS.forEach(function (s, n) {
        o += '<div class="fsec"><h4><span>' + s.title + '</span><i>' + pad(n + 1) + ' / ' + s.en + '</i></h4>';
        if (s.rep) o += repHTML(s.rep, d);
        else { o += '<div class="fgrid">'; var g = null; s.f.forEach(function (f) { if (f.g && f.g !== g) { g = f.g; o += '<div class="gl">' + f.g + '</div>'; } o += fieldHTML(f, d); }); o += '</div>'; }
        o += '</div>';
      });
      form.innerHTML = o;
    }
    function refresh() { pv.innerHTML = sheet(d); }
    var mark = debounce(function () { var s = $('#saved'); if (s) s.textContent = '저장됨'; }, 500);
    function changed() { save('chars'); var s = $('#saved'); if (s) s.textContent = '저장 중...'; mark(); refresh(); }
    form.addEventListener('input', function (e) {
      var t = e.target;
      if (t.dataset.k) { d[t.dataset.k] = t.value; var sw = t.parentNode.querySelector('.sw'); if (sw) sw.style.background = hexOf(t.value) || 'transparent'; }
      else if (t.dataset.r) { d[t.dataset.r][+t.dataset.i][t.dataset.c] = t.value; if (t.dataset.c === 'type') { build(); } }
      else return;
      changed();
    });
    form.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.dataset.add) { d[t.dataset.add].push(t.dataset.add === 'refs' ? { type: 'img' } : {}); build(); changed(); }
      else if (t.dataset.rm) { var a = d[t.dataset.rm]; a.splice(+t.dataset.i, 1); if (!a.length) a.push(t.dataset.rm === 'refs' ? { type: 'img' } : {}); build(); changed(); }
      else if (t.dataset.pick) { var k = t.dataset.pick; var mx = k === 'card' ? [800, 1600] : [1600, 2400]; pickImage(mx[0], mx[1]).then(function (u) { if (u) { d[k] = u; build(); changed(); } }); }
      else if (t.dataset.unpick) { delete d[t.dataset.unpick]; build(); changed(); }
      else if (t.dataset.rpick) { var id = t.dataset.rpick, i = +t.dataset.i; pickImage(1400, 1400).then(function (u) { if (u) { d[id][i].url = u; build(); changed(); } }); }
    });
    build(); refresh();
  }

  /* ================= highlight (blue) ================= */
  var hlBtn = null;
  function selInHl() {
    var s = window.getSelection(); if (!s || s.isCollapsed || !s.rangeCount) return null;
    var n = s.anchorNode; n = n && (n.nodeType === 1 ? n : n.parentElement);
    var box = n && n.closest('[data-hl]'); if (!box) return null;
    var f = s.focusNode; f = f && (f.nodeType === 1 ? f : f.parentElement);
    if (!f || f.closest('[data-hl]') !== box) return null;
    return { box: box, rect: s.getRangeAt(0).getBoundingClientRect() };
  }
  function updHl() {
    hlBtn = hlBtn || $('#hl');
    var r = selInHl();
    if (!r) { hlBtn.hidden = true; return; }
    hlBtn.hidden = false;
    hlBtn.style.left = Math.max(8, Math.min(window.innerWidth - 40, r.rect.left + r.rect.width / 2 - 15)) + 'px';
    hlBtn.style.top = Math.max(8, r.rect.top - 40) + 'px';
  }
  document.addEventListener('mouseup', function () { setTimeout(updHl, 0); });
  document.addEventListener('keyup', function (e) { if (e.shiftKey || e.key.indexOf('Arrow') === 0) updHl(); });
  document.addEventListener('mousedown', function (e) { if (e.target.id === 'hl') e.preventDefault(); });
  document.addEventListener('scroll', function () { var b = $('#hl'); if (b) b.hidden = true; }, true);
  function toggleBlue() {
    var r = selInHl(); if (!r) return;
    var box = r.box, wasEd = box.isContentEditable;
    if (!wasEd) {
      var sel = window.getSelection(), rg = sel.getRangeAt(0).cloneRange();
      box.contentEditable = 'true'; sel.removeAllRanges(); sel.addRange(rg);
    }
    document.execCommand('styleWithCSS', false, true);
    var curc = document.queryCommandValue('foreColor');
    var isBlue = /33,\s*75,\s*151/.test(curc);
    document.execCommand('foreColor', false, isBlue ? '#272727' : '#214b97');
    if (!wasEd) box.contentEditable = 'false';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    updHl();
  }
  document.addEventListener('click', function (e) { if (e.target.id === 'hl') { toggleBlue(); } });
  document.addEventListener('keydown', function (e) { if (e.ctrlKey && e.shiftKey && (e.key === 'B' || e.key === 'b')) { e.preventDefault(); toggleBlue(); } });
  document.addEventListener('paste', function (e) {
    var n = e.target && e.target.closest && e.target.closest('[data-hl]'); if (!n) return;
    e.preventDefault(); var t = (e.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t);
  });

  /* ================= IDEAS ================= */
  var selL = null;
  function viewIdeas(main) {
    migrate();
    if (!S.lists.length) { S.lists.push({ id: uid(), name: 'checklist', items: [] }); save('lists'); }
    if (!selL || !S.lists.some(function (l) { return l.id === selL; })) selL = S.lists[0].id;
    var p = h('div', { 'class': 'page' });
    p.innerHTML = head('notes', 'ideas', '<span class="mono pos">drag text &rarr; <b style="color:var(--blue)">A</b> = blue</span>') +
      '<div class="ideas"><div class="memos" id="memos"></div><aside class="todo-wrap"><div class="ttabs" id="ttabs"></div><div class="todo"><div class="todo-h"><input id="tname" spellcheck="false"><b id="tcount"></b><button class="x" id="tdel" type="button" title="이 장 삭제">&times;</button></div><ul id="tl"></ul><div class="todo-add"><input id="tin" placeholder="할 일 / 쓰고 싶은 것 ... Enter"></div><p class="todo-hint">글씨 클릭 = 줄긋기 · 더블클릭 = 수정</p></div></aside></div>';
    main.appendChild(p);
    function curList() { return S.lists.filter(function (l) { return l.id === selL; })[0]; }
    function drawMemos() {
      var box = $('#memos', p); box.innerHTML = '';
      var nb = h('button', { 'class': 'memo new', type: 'button' }, '+ memo'); box.appendChild(nb);
      nb.onclick = function () { S.memos.unshift({ id: uid(), date: today(), html: '' }); save('memos'); drawMemos(); var f = $('.memo-b', box); if (f) f.focus(); };
      S.memos.forEach(function (m, i) {
        var el = h('div', { 'class': 'memo' });
        el.style.setProperty('--r', ((hash(m.id) % 11) - 5) / 10 + 'deg');
        el.innerHTML = '<div class="memo-h"><span>No.' + pad(S.memos.length - i, 3) + ' · ' + esc(m.date || '') + '</span><button class="x" type="button" title="삭제">&times;</button></div><div class="memo-b" contenteditable="true" data-hl spellcheck="false">' + clean(m.html) + '</div>';
        $('.memo-b', el).addEventListener('input', debounce(function (e) { m.html = clean(e.target.innerHTML); save('memos'); }, 250));
        $('.x', el).onclick = function () { if (m.html && m.html.replace(/<[^>]*>/g, '').trim() && !confirm('이 메모를 지울까요?')) return; S.memos = S.memos.filter(function (x) { return x !== m; }); save('memos'); drawMemos(); };
        box.appendChild(el);
      });
    }
    function drawTabs() {
      var t = $('#ttabs', p); t.innerHTML = '';
      S.lists.forEach(function (l) {
        var b = h('button', { 'class': 'ttab' + (l.id === selL ? ' on' : ''), type: 'button' }, esc(l.name || 'list'));
        b.onclick = function () { selL = l.id; drawTabs(); drawTodos(); };
        t.appendChild(b);
      });
      var add = h('button', { 'class': 'ttab add', type: 'button', title: '체크리스트 장 추가' }, '+');
      add.onclick = function () { var l = { id: uid(), name: 'list ' + (S.lists.length + 1), items: [] }; S.lists.push(l); selL = l.id; save('lists'); drawTabs(); drawTodos(); var n = $('#tname', p); n.focus(); n.select(); };
      t.appendChild(add);
    }
    function count() { var L = curList(); $('#tcount', p).textContent = L.items.filter(function (t) { return t.done; }).length + '/' + L.items.length; }
    function drawTodos() {
      var L = curList(), ul = $('#tl', p); ul.innerHTML = '';
      $('#tname', p).value = L.name || '';
      L.items.forEach(function (it) {
        var li = h('li', { 'class': it.done ? 'done' : '' }, '<button class="ck' + (it.done ? ' on' : '') + '" type="button" aria-label="체크"></button><div class="t" contenteditable="false" data-hl spellcheck="false">' + clean(it.html) + '</div><button class="x" type="button" title="삭제">&times;</button>');
        var ck = $('.ck', li), t = $('.t', li), timer;
        function toggle() { it.done = !it.done; li.classList.toggle('done', it.done); ck.classList.toggle('on', it.done); save('lists'); count(); }
        ck.onclick = toggle;
        t.addEventListener('click', function () {
          if (t.isContentEditable || String(window.getSelection())) return;
          clearTimeout(timer); timer = setTimeout(toggle, 230);
        });
        t.addEventListener('dblclick', function () {
          clearTimeout(timer);
          t.contentEditable = 'true'; t.classList.add('editing'); t.focus();
          var rg = document.createRange(); rg.selectNodeContents(t); rg.collapse(false); var s = window.getSelection(); s.removeAllRanges(); s.addRange(rg);
        });
        t.addEventListener('blur', function () { t.contentEditable = 'false'; t.classList.remove('editing'); it.html = clean(t.innerHTML); save('lists'); });
        t.addEventListener('input', debounce(function () { it.html = clean(t.innerHTML); save('lists'); }, 250));
        t.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); t.blur(); } });
        $('.x', li).onclick = function () { L.items = L.items.filter(function (x) { return x !== it; }); save('lists'); drawTodos(); };
        ul.appendChild(li);
      });
      count();
    }
    $('#tname', p).addEventListener('input', function (e) { var L = curList(); L.name = e.target.value; save('lists'); var on = $('.ttab.on', p); if (on) on.textContent = L.name || 'list'; });
    $('#tdel', p).onclick = function () {
      var L = curList();
      if (L.items.length && !confirm('이 체크리스트 장을 삭제할까요?')) return;
      if (S.lists.length === 1) { L.items = []; L.name = 'checklist'; } else { S.lists = S.lists.filter(function (x) { return x !== L; }); selL = S.lists[0].id; }
      save('lists'); drawTabs(); drawTodos();
    };
    $('#tin', p).addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing) return;
      var v = e.target.value.trim(); if (!v) return;
      curList().items.push({ id: uid(), html: esc(v), done: false }); save('lists'); e.target.value = ''; drawTodos();
    });
    drawMemos(); drawTabs(); drawTodos();
  }

  /* ================= BACKUP (library card) ================= */
  var selB = null;
  function viewBackup(main) {
    var p = h('div', { 'class': 'page' });
    p.innerHTML = head('library', 'backup', '<button class="btn pri" id="newb">+ new card</button>') +
      '<div class="lib"><aside class="cat"><div class="cat-h"><span>catalog</span><span id="bc">' + S.backups.length + '</span></div><ul id="bl"></ul></aside><div id="bcard"></div></div>';
    main.appendChild(p);
    if (!selB || !S.backups.some(function (b) { return b.id === selB; })) selB = S.backups.length ? S.backups[0].id : null;
    function list() {
      var ul = $('#bl', p); ul.innerHTML = '';
      if (!S.backups.length) ul.innerHTML = '<li style="cursor:default"><span style="color:var(--gray)">// 비어 있어요</span></li>';
      S.backups.forEach(function (b) {
        var li = h('li', { 'class': b.id === selB ? 'on' : '' }, '<span>' + esc(b.title || '제목 없음') + '</span><small>' + esc((b.created || '').slice(2)) + '</small>');
        li.onclick = function () { selB = b.id; list(); card(); }; ul.appendChild(li);
      });
      $('#bc', p).textContent = S.backups.length;
    }
    function card() {
      var box = $('#bcard', p); var b = S.backups.filter(function (x) { return x.id === selB; })[0];
      if (!b) { box.innerHTML = '<div class="card"><h2 class="card-title">library <i>card</i></h2><div style="padding:60px 20px;text-align:center;color:var(--gray);font-family:var(--mono);font-size:13px">// + new card 로 첫 카드를 만들어요</div></div>'; return; }
      b.lines = b.lines || [{ d: today(), html: '' }];
      box.innerHTML = '<div class="card"><h2 class="card-title">backup <i>card</i></h2>' +
        '<div class="crow"><label>title</label><input id="bt" value="' + esc(b.title || '') + '" placeholder="제목"></div>' +
        '<div class="crow"><label>source</label><input id="bs" value="' + esc(b.source || '') + '" placeholder="출처 / 작성자 / 어디서 가져왔는지"></div>' +
        '<div class="crow"><label>tags</label><input id="bg" value="' + esc(b.tags || '') + '" placeholder="#세계관 #설정"></div>' +
        '<div class="chead"><div>date</div><div>note</div></div><div class="lines" id="bln"></div>' +
        '<div class="card-foot"><span>no.' + pad(S.backups.indexOf(b) + 1, 3) + ' · ' + esc(b.created || '') + '</span><span><button class="btn sm" id="addl" type="button">+ line</button> <button class="btn sm" id="delb" type="button">delete card</button></span></div></div>';
      function lines() {
        var ln = $('#bln', box); ln.innerHTML = '';
        b.lines.forEach(function (l) {
          var r = h('div', { 'class': 'lrow' }, '<div class="d"><input value="' + esc(l.d || '') + '"></div><div class="n" contenteditable="true" data-hl spellcheck="false">' + clean(l.html) + '</div><button class="x" type="button">&times;</button>');
          $('.d input', r).addEventListener('input', function (e) { l.d = e.target.value; save('backups'); });
          $('.n', r).addEventListener('input', debounce(function (e) { l.html = clean(e.target.innerHTML); save('backups'); }, 250));
          $('.x', r).onclick = function () { b.lines = b.lines.filter(function (x) { return x !== l; }); if (!b.lines.length) b.lines.push({ d: today(), html: '' }); save('backups'); lines(); };
          ln.appendChild(r);
        });
      }
      lines();
      $('#bt', box).addEventListener('input', function (e) { b.title = e.target.value; save('backups'); var li = $('#bl li.on span', p); if (li) li.textContent = b.title || '제목 없음'; });
      $('#bs', box).addEventListener('input', function (e) { b.source = e.target.value; save('backups'); });
      $('#bg', box).addEventListener('input', function (e) { b.tags = e.target.value; save('backups'); });
      $('#addl', box).onclick = function () { b.lines.push({ d: today(), html: '' }); save('backups'); lines(); var all = $$('.lrow .n', box); all[all.length - 1].focus(); };
      $('#delb', box).onclick = function () { if (!confirm('이 카드를 삭제할까요?')) return; S.backups = S.backups.filter(function (x) { return x !== b; }); selB = S.backups.length ? S.backups[0].id : null; save('backups'); list(); card(); };
    }
    $('#newb', p).onclick = function () { var b = { id: uid(), created: today(), title: '', source: '', tags: '', lines: [{ d: today(), html: '' }] }; S.backups.unshift(b); selB = b.id; save('backups'); list(); card(); var t = $('#bt'); if (t) t.focus(); };
    list(); card();
  }

  /* ================= LINKS (library card) ================= */
  function viewLinks(main) {
    var p = h('div', { 'class': 'page wide' });
    p.innerHTML = head('library', 'links', '<span class="mono pos">Ctrl+V &rarr; 링크 붙여넣기 = 바로 기록</span>') + '<div class="card full"><h2 class="card-title">link <i>card</i></h2><div class="chead" style="grid-template-columns:150px 1fr"><div>category</div><div>title / url</div></div><div id="lk"></div><div class="card-foot"><span id="lkc"></span><span>// 이 화면에서 링크를 복사해 붙여넣으면 한 줄씩 쌓여요</span></div></div>';
    main.appendChild(p);
    function draw() {
      var box = $('#lk', p); box.innerHTML = '';
      if (!S.links.length) box.innerHTML = '<div style="padding:70px 20px;text-align:center;color:var(--gray);font-family:var(--mono);font-size:13px">// 링크를 복사한 다음, 이 화면에서 Ctrl+V 해보세요</div>';
      S.links.forEach(function (l) {
        var r = h('div', { 'class': 'lk-row' }, '<div class="c"><input value="' + esc(l.cat || '') + '" placeholder="category"></div><div class="m"><input class="t" value="' + esc(l.title || '') + '" placeholder="이름"><input class="u" value="' + esc(l.url || '') + '" placeholder="https://..."><input class="o" value="' + esc(l.memo || '') + '" placeholder="메모"></div><div class="side"><button class="go" type="button" title="열기">&#8599;</button><button class="x" type="button" title="삭제">&times;</button></div>');
        var ins = $$('input', r);
        ins[0].oninput = function (e) { l.cat = e.target.value; save('links'); };
        ins[1].oninput = function (e) { l.title = e.target.value; save('links'); };
        ins[2].oninput = function (e) { l.url = e.target.value; save('links'); };
        ins[3].oninput = function (e) { l.memo = e.target.value; save('links'); };
        $('.go', r).onclick = function () { var u = (l.url || '').trim(); if (!u) return; if (!/^[a-z]+:\/\//i.test(u)) u = 'https://' + u; window.open(u, '_blank', 'noopener'); };
        $('.x', r).onclick = function () { if (!confirm('이 링크를 지울까요?')) return; S.links = S.links.filter(function (x) { return x !== l; }); save('links'); draw(); };
        box.appendChild(r);
      });
      $('#lkc', p).textContent = S.links.length + ' links';
    }
    setPaste(function (e) {
      if (e.target && e.target.closest && e.target.closest('input,textarea,[contenteditable="true"]')) return;
      var txt = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
      var found = txt.match(/(?:https?:\/\/|www\.)[^\s<>"'`]+/gi) || [];
      e.preventDefault();
      var have = {}; S.links.forEach(function (l) { have[String(l.url || '').toLowerCase()] = 1; });
      var fresh = [];
      found.forEach(function (u) {
        u = u.replace(/[)\]},.;!?]+$/, ''); if (/^www\./i.test(u)) u = 'https://' + u;
        if (have[u.toLowerCase()]) return; have[u.toLowerCase()] = 1;
        var host = u; try { host = new URL(u).hostname.replace(/^www\./, ''); } catch (x) {}
        fresh.push({ id: uid(), cat: '', title: host, url: u, memo: '' });
      });
      if (!found.length) { toast('링크가 아닌 것 같아요 (http:// 또는 https:// 로 시작해야 해요)'); return; }
      if (!fresh.length) { toast('이미 기록된 링크예요'); return; }
      S.links = fresh.concat(S.links); save('links'); draw(); toast('링크 ' + fresh.length + '개를 기록했어요');
    });
    draw();
  }

  /* ================= data export / import ================= */
  function exportAll() {
    var out = { app: 'archive', v: 1, at: new Date().toISOString() };
    KEYS.forEach(function (k) { out[k] = S[k]; });
    S.meta.lastExport = Date.now(); save('meta');
    var blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'archive-backup-' + today().replace(/\./g, '') + '.json'; document.body.appendChild(a); a.click(); a.remove();
    toast('백업 파일을 저장했어요 (다운로드 폴더 확인)'); lastLine();
  }
  function importAll(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result); if (d.app !== 'archive') throw 0;
        if (!confirm('현재 내용을 이 백업 파일의 내용으로 바꿀까요?\n(지금 있는 내용은 사라져요)')) return;
        if (!d.lists) S.lists = [];
        KEYS.forEach(function (k) { if (k !== 'meta' && d[k]) S[k] = d[k]; save(k); });
        migrate(); save('lists');
        toast('불러왔어요'); go(cur.name === 'edit' || cur.name === 'view' ? 'chars' : cur.name, null);
      } catch (e) { toast('백업 파일이 아니에요'); }
    };
    r.readAsText(file);
  }
  function lastLine() {
    var t = S.meta.lastExport; $('#d-last').textContent = t ? '마지막 백업: ' + new Date(t).toLocaleDateString('ko-KR') : '아직 백업한 적이 없어요';
  }
  $('#dbtn').onclick = function (e) { e.stopPropagation(); var p = $('#dpop'); p.hidden = !p.hidden; lastLine(); };
  document.addEventListener('click', function (e) { if (!e.target.closest('.dmenu')) $('#dpop').hidden = true; });
  $('#d-exp').onclick = function () { exportAll(); $('#dpop').hidden = true; };
  $('#d-imp').onclick = function () { $('#d-file').click(); $('#dpop').hidden = true; };
  $('#d-file').onchange = function (e) { var f = e.target.files[0]; if (f) importAll(f); e.target.value = ''; };

  /* ================= boot ================= */
  function boot() {
    try { if (sessionStorage.getItem('ar-splash')) document.body.classList.add('nosplash'); else sessionStorage.setItem('ar-splash', '1'); } catch (e) {}
    DB.open().then(function () { return Promise.all(KEYS.map(function (k) { return DB.get(k); })); }).then(function (vals) {
      KEYS.forEach(function (k, i) { if (vals[i] != null) S[k] = vals[i]; });
      migrate();
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
      go('home');
      var hasData = S.chars.length || S.memos.length || S.backups.length || S.links.length;
      if (hasData && (!S.meta.lastExport || Date.now() - S.meta.lastExport > 7 * 864e5)) setTimeout(function () { toast('data > 백업 파일로 저장 — 잊지 말고 가끔 백업해요'); }, 3200);
    });
  }
  boot();
})();
