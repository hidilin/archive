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
        if (['span', 'div', 'br', 'b', 'i', 'font', 'p', 'h1', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'code', 'strong', 'em', 's', 'u', 'hr', 'mark'].indexOf(tag) < 0) {
          var txt = document.createTextNode(c.textContent); n.replaceChild(txt, c); return;
        }
        var col = '';
        if (tag === 'font') col = c.getAttribute('color') || '';
        var st = c.getAttribute('style') || ''; var m = /color:\s*([^;]+)/i.exec(st); if (m) col = m[1];
        var stt = tag === 'ol' ? c.getAttribute('start') : '';
        while (c.attributes.length) c.removeAttribute(c.attributes[0].name);
        if (stt && /^\d{1,4}$/.test(stt)) c.setAttribute('start', stt);
        if (col && /^(#[0-9a-f]{3,8}|rgb\([\d\s,]+\))$/i.test(col.trim())) c.setAttribute('style', 'color:' + col.trim());
        walk(c);
      });
    })(t.content);
    return t.innerHTML.replace(/\u200b/g, '');
  }

  /* ----- markdown ----- */
  function mdInline(s) {
    s = esc(s);
    return s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/~~([^~]+)~~/g, '<s>$1</s>').replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, '$1<em>$2</em>');
  }
  function mdText(src) {
    var out = [], buf = [], list = '';
    function flush() { if (buf.length) { out.push(buf.join('<br>')); buf = []; } }
    function endList() { if (list) { out.push('</' + list + '>'); list = ''; } }
    String(src || '').split('\n').forEach(function (ln) {
      var m;
      if ((m = /^(#{1,3})\s+(.*)$/.exec(ln))) { flush(); endList(); out.push('<h' + m[1].length + '>' + mdInline(m[2]) + '</h' + m[1].length + '>'); }
      else if ((m = /^\s*[-*]\s+(.*)$/.exec(ln))) { flush(); if (list !== 'ul') { endList(); out.push('<ul>'); list = 'ul'; } out.push('<li>' + mdInline(m[1]) + '</li>'); }
      else if ((m = /^\s*\d+\.\s+(.*)$/.exec(ln))) { flush(); if (list !== 'ol') { endList(); out.push('<ol>'); list = 'ol'; } out.push('<li>' + mdInline(m[1]) + '</li>'); }
      else if ((m = /^>\s?(.*)$/.exec(ln))) { flush(); endList(); out.push('<blockquote>' + mdInline(m[1]) + '</blockquote>'); }
      else if (/^\s*(-{3,}|\*{3,})\s*$/.test(ln)) { flush(); endList(); out.push('<hr>'); }
      else { endList(); buf.push(mdInline(ln)); }
    });
    flush(); endList(); return out.join('');
  }
  /* Enter on an empty quote line leaves the quote */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.shiftKey || !e.target.closest) return;
    var box = e.target.closest('[data-hl][contenteditable="true"]'); if (!box) return;
    var sel = window.getSelection(); if (!sel.rangeCount) return;
    var n = sel.anchorNode, el = n && (n.nodeType === 3 ? n.parentElement : n), bq = el && el.closest('blockquote');
    if (bq && box.contains(bq) && !bq.textContent.replace(/\u200b/g, '').trim()) { e.preventDefault(); document.execCommand('formatBlock', false, 'div'); }
  });
  /* live markdown while typing in any rich text box */
  document.addEventListener('input', function (e) {
    if (e.inputType !== 'insertText' || !e.target.closest) return;
    var box = e.target.closest('[data-hl][contenteditable="true"]'); if (!box) return;
    var sel = window.getSelection(); if (!sel.rangeCount || !sel.isCollapsed) return;
    var node = sel.anchorNode; if (!node || node.nodeType !== 3) return;
    var off = sel.anchorOffset, txt = node.data.slice(0, off), ch = e.data, m;
    if (ch === ' ' || ch === ' ') {
      var first = !node.previousSibling || node.previousSibling.nodeName === 'BR';
      if (first && (m = /^(#{1,3}|[-*]|>|\d+\.)[  ]$/.exec(txt))) {
        node.data = '\u200b' + node.data.slice(off); var r = document.createRange(); r.setStart(node, 1); r.collapse(true); sel.removeAllRanges(); sel.addRange(r);
        var k = m[1], pe = node.parentElement;
        var li0 = pe && pe.closest('li'); if (li0 && box.contains(li0)) document.execCommand(li0.parentElement.nodeName === 'OL' ? 'insertOrderedList' : 'insertUnorderedList');
        var bq = node.parentElement && node.parentElement.closest('blockquote,h1,h2,h3'); if (bq && box.contains(bq)) document.execCommand('formatBlock', false, 'div');
        if (k[0] === '#') document.execCommand('formatBlock', false, 'h' + k.length);
        else if (k === '>') document.execCommand('formatBlock', false, 'blockquote');
        else if (/\d/.test(k)) {
          document.execCommand('insertOrderedList');
          var s2 = window.getSelection(), an = s2.anchorNode, li1 = an && (an.nodeType === 3 ? an.parentElement : an).closest('li');
          if (li1 && li1.parentElement.nodeName === 'OL' && li1.parentElement.firstElementChild === li1 && parseInt(k, 10) > 1) li1.parentElement.setAttribute('start', parseInt(k, 10));
        }
        else document.execCommand('insertUnorderedList');
      }
      return;
    }
    if ('*`~'.indexOf(ch) < 0) return;
    var pats = [[/\*\*([^*\s][^*]*?)\*\*$/, 'strong', 1], [/~~([^~]+)~~$/, 's', 1], [/`([^`]+)`$/, 'code', 1], [/(^|[^*])\*([^*\s][^*]*?)\*$/, 'em', 2]];
    for (var i = 0; i < pats.length; i++) {
      m = pats[i][0].exec(txt); if (!m) continue;
      var inner = m[pats[i][2]], len = m[0].length - (pats[i][2] === 2 ? m[1].length : 0), r2 = document.createRange();
      r2.setStart(node, off - len); r2.setEnd(node, off); sel.removeAllRanges(); sel.addRange(r2);
      var tg = pats[i][1];
      document.execCommand('insertHTML', false, '<' + tg + '>' + esc(inner) + '</' + tg + '>&#8203;'); return;
    }
  });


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
  var S = { chars: [], memos: [], todos: [], lists: [], backups: [], links: [], ids: [], docs: [], talks: [], maps: [], world: [], folders: [], lps: [], meta: {} };
  var KEYS = ['chars', 'memos', 'todos', 'lists', 'backups', 'links', 'ids', 'docs', 'talks', 'maps', 'world', 'folders', 'lps', 'meta'];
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
      i.onchange = function () { var f = i.files[0]; if (!f) return res(null); fileToData(f, maxW, maxH).then(res, function () { toast('Cannot read that image'); res(null); }); };
      i.click();
    });
  }

  /* ================= router ================= */
  var cur = { name: 'home', id: null };
  var VIEWS = {};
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
    (VIEWS[name] || viewHome)(main);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-go]');
    if (a) { e.preventDefault(); go(a.dataset.go, a.dataset.id); }
  });

  /* ================= HOME (file drawer) ================= */
  var MENU = [
    ['chars', 'characters', 'files'], ['idcard', 'id card', ''], ['write', 'writing', ''],
    ['talk', 'records', ''], ['relmap', 'relations', ''], ['world', 'world', ''],
    ['ideas', 'ideas', ''], ['links', 'links', ''], ['lpstore', 'lp storage', ''], ['backup', 'backup', '']
  ];
  function menuCount(k) {
    var m = { chars: S.chars, idcard: S.ids, write: S.docs, talk: S.talks, relmap: S.maps, world: (S.world[0] && S.world[0].tabs) || [], ideas: S.memos, links: S.links, lpstore: S.lps, backup: S.backups }[k];
    return m ? m.length : 0;
  }
  function viewHome(main) {
    var n = S.chars.length;
    var fol = MENU.map(function (m, i) {
      return '<button class="dr-f" type="button" data-pull="' + m[0] + '" style="--i:' + i + ';--c:var(--t' + (i % 9 + 1) + ');--tx:' + ((i % 4) * 25.5) + '%">' +
        '<span class="dr-tab"><b>' + pad(i + 1) + '</b>' + m[1] + '</span>' +
        '<span class="dr-meta">' + menuCount(m[0]) + ' files</span></button>';
    }).join('');
    main.innerHTML =
      '<section class="drawer">' +
      '<h1 class="home-title">(archive)</h1>' +
      '<div class="dr-stack">' + fol + '</div>' +
      '<div class="dr-front"><i></i><i></i><i></i></div>' +
      '<button class="dr-theme" type="button" data-theme-toggle>theme</button>' +
      '</section>';
    var tb = $('.dr-theme', main); if (tb) tb.textContent = 'theme: ' + (['vintage', 'ios'].indexOf(S.meta.theme) < 0 ? 'mono' : S.meta.theme);
    $$('.dr-f', main).forEach(function (f) {
      f.addEventListener('click', function () {
        f.classList.add('pull'); main.querySelector('.drawer').classList.add('leaving');
        setTimeout(function () { go(f.dataset.pull); }, 380);
      });
    });
  }

  /* ================= page head ================= */
  function head(kicker, title, ctrl) {
    return '<div class="sec-head"><div><div class="sec-kicker">' + kicker + '</div><h1 class="sec-title">' + title + '</h1></div><div class="ctrl">' + (ctrl || '') + '</div></div>';
  }

  /* ================= CHARACTERS ================= */
  function viewChars(main) {
    var arr = S.chars;
    var p = h('div', { 'class': 'page' });
    p.innerHTML = head('archive', 'characters', '<span class="mono pos">' + arr.length + ' files</span><button class="sq" data-rprev aria-label="prev"><svg style="transform:scaleX(-1)"><use href="#i-arrow"/></svg></button><button class="sq" data-rnext aria-label="next"><svg><use href="#i-arrow"/></svg></button><button class="btn pri" id="newchar">+ new</button>') +
      '<div class="rail" tabindex="0" data-rail></div><div class="progress"><i data-bar></i></div>';
    main.appendChild(p);
    var rail = $('[data-rail]', p);
    if (!arr.length) { rail.innerHTML = '<p class="empty">// no characters yet — press + new</p>'; }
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
    if (window.AR && AR.shelf && S.folders.some(function (f) { return !f.cid; })) { var sc = h('div'); p.appendChild(sc); AR.shelf(sc, ''); }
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
      { k: 'nation', l: '국적 / 거주지' }, { k: 'race', l: '종족' }, { k: 'gender', l: '성별', h: 1 }, { k: 'affil', l: '소속' }, { k: 'era', l: '시대', h: 1 }, { k: 'job', l: '직업', h: 1 }, { k: 'hobby', l: '취미' }, { k: 'src', l: '출처' }, { k: 'quote', l: '인용구 / 대사', t: 'a' }, { k: 'etc', l: '기타', t: 'a' }] },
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
    return f.t === 'a' ? mdText(v) : nl(v);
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
    var o = '<div class="cs">';
    o += '<div class="cs-top"><p class="cs-name">' + esc(d.ko || d.en || 'Untitled') + '</p>';
    var en = [d.en, d.hanja, d.orig].filter(Boolean).join('  /  '); if (en) o += '<p class="cs-en">' + esc(en) + '</p>';
    if (d.sub) o += '<p class="cs-sub">' + esc(d.sub) + '</p>';
    if (d.bgmt) o += '<p class="cs-bgm">&#9835; ' + (d.bgml ? '<a href="' + esc(d.bgml) + '" target="_blank" rel="noopener">' + esc(d.bgmt) + '</a>' : esc(d.bgmt)) + '</p>';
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

  var PSTYLE = ['photo', 'polaroid', 'tape', 'clip'];
  function pileHTML(p, editing) {
    var im = p.imgs || [], u = im[(p.i || 0) % (im.length || 1)] || '';
    return '<div class="pile ps-' + (p.st || 'photo') + (editing ? ' ed' : '') + '" data-pid="' + p.id + '" style="left:' + p.x + '%;top:' + p.y + '%;width:' + p.w + '%">' +
      '<div class="ph"><img alt="" draggable="false" src="' + esc(u) + '">' + (im.length > 1 && editing !== null ? '<b class="cnt">' + (((p.i || 0) % im.length) + 1) + '/' + im.length + '</b>' : '') + '</div>' +
      (p.st === 'tape' ? '<i class="tp"></i>' : p.st === 'clip' ? '<i class="cl"></i>' : '') + '</div>';
  }
  /* split the sheet into fixed-size pages (W x H px) */
  function paginate(c, W, H, noclip) {
    var tmp = h('div'); tmp.innerHTML = sheet(c);
    var blocks = [], t = $('.cs-top', tmp), md = $('.cs-media', tmp);
    if (t) blocks.push(t); if (md) blocks.push(md);
    $$('.cs-sec', tmp).forEach(function (x) { blocks.push(x); });
    var host = h('div'); host.style.cssText = 'position:fixed;left:-99999px;top:0'; document.body.appendChild(host);
    var imgs = $$('img', tmp); imgs.forEach(function (im) { host.appendChild(im.cloneNode(false)); });
    var waits = $$('img', host).map(function (im) { return im.complete && im.naturalWidth ? 0 : new Promise(function (r) { im.onload = im.onerror = r; }); });
    waits.push(document.fonts && document.fonts.ready ? document.fonts.ready : 0);
    host.innerHTML = '';
    var pages = [], pg, bd;
    function newPage() {
      pg = h('div', { 'class': 'pg cs' }); pg.style.width = W + 'px'; pg.style.height = H + 'px';
      pg.innerHTML = '<div class="pgb"></div><div class="pgn">' + pad(pages.length + 1) + '</div>' + (pages.length === 0 && !noclip ? '<i class="cf-clip"></i>' : '');
      host.appendChild(pg); bd = pg.firstChild; pages.push(pg);
    }
    function over() { return bd.scrollHeight > bd.clientHeight + 1; }
    function place(node) {
      bd.appendChild(node); if (!over()) return;
      var tbl = node.querySelector('table.cs-t'), rows = tbl ? $$('tr', tbl).filter(function (r) { return !r.closest('thead'); }) : [];
      var orig = node.cloneNode(true);
      if (rows.length > 1) {
        var gone = [];
        while (rows.length > 1 && over()) { var r = rows.pop(); gone.unshift(r); r.parentNode.removeChild(r); }
        while (rows.length > 1 && rows[rows.length - 1].classList.contains('g')) { var g = rows.pop(); gone.unshift(g); g.parentNode.removeChild(g); }
        if (!over()) {
          var cont = orig; $$('tr', cont).forEach(function (r) { if (!r.closest('thead')) r.parentNode.removeChild(r); });
          var tb = $('table', cont), body2 = $('tbody', tb) || tb; gone.forEach(function (r) { body2.appendChild(r); });
          var sp = $('h3 span', cont); if (sp) sp.textContent += ' (cont.)';
          newPage(); place(cont); return;
        }
      }
      if (bd.children.length > 1) { bd.removeChild(node); newPage(); place(orig); }
    }
    return Promise.all(waits).then(function () {
      newPage(); blocks.forEach(place);
      pages.forEach(function (p) { host.removeChild(p); });
      host.remove();
      return pages;
    });
  }
  /* ----- extra notes inside a character folder ----- */
  var NF = [['name', 'name'], ['en', 'name (english)'], ['nation', 'nationality'], ['age', 'age'], ['race', 'species'], ['era', 'era'], ['gender', 'sex'], ['job', 'occupation']];
  var NT = { sheet: 'CHARACTER NOTE', lines: 'LINE NOTE', interview: 'INTERVIEW RECORD' };
  function notePage(n, ed, num) {
    var f = n.f || {}, F = function (k, cls) { return ed ? '<input data-nf="' + k + '" value="' + esc(f[k] || '') + '">' : '<b>' + (esc(f[k] || '') || '&nbsp;') + '</b>'; };
    var body = function (cls) { return '<div class="' + cls + '"' + (ed ? ' contenteditable="true" data-nb data-hl spellcheck="false"' : '') + '>' + clean(n.body || '') + '</div>'; };
    var o = '<div class="nt-h"><span>' + NT[n.type] + '</span><span>' + (n.type === 'sheet' ? '' : 'DATE ' + F('date')) + '</span></div>';
    if (n.type === 'sheet') {
      o += '<div class="nt-g">' + NF.map(function (x) { return '<div class="nt-c"><i>' + x[1] + '</i>' + F(x[0]) + '</div>'; }).join('') + '</div>' +
        '<div class="nt-tr"><i>traits</i>' + body('nt-b') + '</div>';
    } else if (n.type === 'lines') {
      o += '<div class="nt-title">' + (ed ? '<input data-nf="title" placeholder="title" value="' + esc(f.title || '') + '">' : '<b>' + esc(f.title || '') + '</b>') + '</div>' + body('nt-ln');
    } else {
      o += '<div class="nt-g">' + [['subject', 'subject'], ['officer', 'officer'], ['place', 'place'], ['case', 'file no.']].map(function (x) { return '<div class="nt-c"><i>' + x[1] + '</i>' + F(x[0]) + '</div>'; }).join('') + '</div><div class="iv">' +
        (n.lines || []).map(function (l, i) {
          return '<div class="iv-r" data-i="' + i + '"><span class="tn">' + pad(i + 1) + '</span>' + (ed ? '<input data-iw value="' + esc(l.who) + '" placeholder="speaker">' : '<b>' + esc(l.who) + '</b>') +
            '<div class="iv-t"' + (ed ? ' contenteditable="true" data-it data-hl' : '') + '>' + clean(l.text || '') + '</div>' + (ed ? '<button class="x" data-dl="' + i + '">&times;</button>' : '') + '</div>';
        }).join('') + (ed ? '<button class="btn sm" data-addl>+ line</button>' : '') + '</div>';
    }
    var pg = h('div', { 'class': 'pg cs np np-' + n.type }); pg.dataset.nid = n.id; pg.style.width = '794px'; pg.style.height = '1122px';
    pg.innerHTML = '<div class="pgb">' + o + '</div><div class="pgn">' + pad(num) + '</div>' + (ed ? '<button class="nd" data-nd title="delete note">&times;</button>' : '');
    return pg;
  }
  function caseHTML(c, editing, sp, w, hh) {
    return '<div class="cf open"><div class="spwrap" style="width:' + w + 'px;height:' + hh + 'px"><div class="spread" id="spread"></div><div class="piles">' + (c.piles || []).filter(function (p) { return (p.sp || 0) === sp; }).map(function (p) { return pileHTML(p, editing); }).join('') + '</div></div></div>';
  }
  function foldHTML(c) {
    return '<div class="fold-stage"><button class="fold" id="fold" type="button"><span class="fd-back"></span><span class="fd-tab">CASE No.' + esc(c.no || pad(S.chars.indexOf(c) + 1)) + '</span>' +
      '<span class="fd-front"><span class="fd-label"><i>CASE FILE</i><b>' + esc(c.ko || c.en || 'Untitled') + '</b><em>' + esc(c.en || '') + '</em><small>' + esc(c.sub || '') + '</small></span><span class="fd-band"></span></span></button><p class="fd-hint">click the folder to open</p></div>';
  }
  function viewChar(main) {
    var c = findChar(cur.id); if (!c) return go('chars');
    if (!c.piles) c.piles = []; if (!c.notes) c.notes = [];
    var p = h('div', { 'class': 'page wide cfpage' }), open = false, reading = false, editing = false, sel = null, sp = 0, sheetPages = [], pages = [];
    p.innerHTML = '<div class="view-bar closed" id="vbar"><button class="btn" data-go="chars">&lt;- characters</button><button class="btn" data-go="mood" data-id="' + c.id + '">MOODBOARD</button><button class="btn ob" id="close">close folder</button><span class="grow"></span>' +
      '<span class="ob nav"><button class="btn sm" id="pv">&lsaquo;</button><span class="mono pos" id="pn"></span><button class="btn sm" id="nx">&rsaquo;</button></span><span class="grow"></span>' +
      '<button class="btn ob" id="read">read</button><button class="btn ob" id="addph" style="display:none!important">+ photo</button><button class="btn ob" id="addnote" style="display:none!important">+ note</button><button class="btn ob" id="lay" style="display:none!important">layout</button><button class="btn ob" id="cover">cover</button><button class="btn ob" id="dl">download</button><button class="btn" data-go="edit" data-id="' + c.id + '">edit</button><button class="btn" id="delchar">delete</button></div>' +
      '<div class="pbar" id="pbar" hidden><span>drag to move</span><label>size <input type="range" id="p-w" min="8" max="45"></label><button class="btn sm" id="p-st">style</button><button class="btn sm" id="p-add">+ add photo to stack</button><button class="btn sm" id="p-del">delete</button></div>' +
      '<div id="stage"></div>';
    main.appendChild(p);
    var stage = $('#stage', p), bar = $('#pbar', p), vbar = $('#vbar', p);
    function cv() { var hx = hexOf(c.cover || ''); return hx ? '--cv:' + hx : ''; }
    function find(id) { return (c.piles || []).filter(function (x) { return x.id === id; })[0]; }
    function noteById(id) { return c.notes.filter(function (x) { return x.id === id; })[0]; }
    function rebuild() { pages = sheetPages.concat(c.notes.map(function (n, i) { return notePage(n, true, sheetPages.length + i + 1); })); if (sp > Math.ceil(pages.length / 2) - 1) sp = Math.max(0, Math.ceil(pages.length / 2) - 1); }
    function scale() { var r = stage.getBoundingClientRect(), avW = stage.clientWidth - 40, avH = window.innerHeight - 16 - r.top - 56; return Math.max(.25, Math.min(avH / 1122, avW / 2 / 794)); }
    function draw() {
      vbar.classList.toggle('closed', !open); bar.hidden = true; stage.style.cssText = cv();
      if (!open) { stage.innerHTML = '<div class="cl-wrap"><div id="deckc"></div></div>'; if (window.AR && AR.deck) AR.deck($('#deckc', stage), c, function () { open = true; if (!pages.length) rebuild(); draw(); }); else stage.innerHTML = foldHTML(c); return; }
      if (reading) { stage.innerHTML = '<div class="rdv">' + sheet(c) + '</div>'; $('#read', p).textContent = 'folder'; return; }
      $('#read', p).textContent = 'read';
      var s = scale(), w = Math.round(794 * 2 * s), hh = Math.round(1122 * s);
      stage.innerHTML = caseHTML(c, editing, sp, w, hh);
      var spr = $('#spread', stage), a = pages[sp * 2], b = pages[sp * 2 + 1];
      spr.style.cssText = 'width:' + (794 * 2) + 'px;height:1122px;transform:scale(' + s + ');transform-origin:0 0';
      spr.appendChild(a); if (b) spr.appendChild(b); else { var bl = h('div', { 'class': 'pg cs blank' }); bl.style.width = '794px'; bl.style.height = '1122px'; spr.appendChild(bl); }
      var n = Math.ceil(pages.length / 2); $('#pn', p).textContent = (sp * 2 + 1) + (b ? '-' + (sp * 2 + 2) : '') + ' / ' + pages.length;
      $('#pv', p).disabled = sp <= 0; $('#nx', p).disabled = sp >= n - 1; upBar();
    }
    function upBar() {
      bar.hidden = !editing || reading || !open; var q = sel && find(sel);
      $$('input,button', bar).forEach(function (x) { x.disabled = !q; });
      if (q) { $('#p-w', bar).value = q.w; var el = $('[data-pid="' + sel + '"]', stage); if (el) el.classList.add('sel'); }
    }
    function full() { paginate(c, 794, 1122).then(function (pp) { if (!document.body.contains(stage)) return; sheetPages = pp; rebuild(); if (open && !reading) draw(); }); }
    function flip(d) { var n = Math.ceil(pages.length / 2); if (sp + d >= 0 && sp + d < n) { sp += d; sel = null; draw(); } }
    draw(); full();
    var rz = debounce(function () { if (document.body.contains(stage) && open && !reading && pages.length) draw(); }, 200);
    window.addEventListener('resize', function r() { if (!document.body.contains(stage)) return window.removeEventListener('resize', r); rz(); });
    document.addEventListener('keydown', function k(e) { if (!document.body.contains(stage)) return document.removeEventListener('keydown', k); if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable) return; if (e.key === 'ArrowRight') flip(1); else if (e.key === 'ArrowLeft') flip(-1); });
    $('#pv', p).onclick = function () { flip(-1); }; $('#nx', p).onclick = function () { flip(1); };
    $('#close', p).onclick = function () { open = reading = editing = false; sel = null; $('#lay', p).textContent = 'layout'; draw(); };
    $('#read', p).onclick = function () { reading = !reading; draw(); };
    $('#cover', p).onclick = function () {
      AR.ask('Cover color (hex, e.g. #C9A66F). Empty = default', c.cover || '', function (v) {
      v = v.trim(); if (/^[0-9a-f]{3,6}$/i.test(v)) v = '#' + v; if (v && !hexOf(v)) return toast('Not a valid hex code'); c.cover = v ? hexOf(v) : ''; save('chars'); draw(); });
    };
    $('#delchar', p).onclick = function () {
      if (!confirm('Delete this character?\n(Cannot be undone. Save a backup from the data menu first.)')) return;
      S.chars = S.chars.filter(function (x) { return x.id !== c.id; }); save('chars'); go('chars');
    };
    $('#addph', p).onclick = function () {
      reading = false;
      pickImage(1200, 1200).then(function (u) {
        if (!u) return; var n = c.piles.length;
        var q = { id: uid(), sp: sp, x: 62 + (n % 3) * 4, y: 6 + (n % 4) * 9, w: 18, st: PSTYLE[n % 4], imgs: [u], i: 0 };
        c.piles.push(q); save('chars'); sel = q.id; editing = true; $('#lay', p).textContent = 'layout done'; draw(); toast('Photo added - drag to place it');
      });
    };
    $('#addnote', p).onclick = function () {
      var m = h('div', { 'class': 'modal' }, '<div class="mbox"><h3>add a note to this folder</h3><div class="mopts"><button class="btn" data-t="sheet">character note</button><button class="btn" data-t="lines">line note</button><button class="btn" data-t="interview">interview record</button><button class="btn" data-t="">cancel</button></div></div>');
      document.body.appendChild(m);
      m.addEventListener('click', function (e) {
        var t = e.target.dataset && e.target.dataset.t; if (t === undefined && e.target !== m) return; m.remove(); if (!t) return;
        var n = { id: uid(), type: t, f: { date: today(), officer: t === 'interview' ? (S.meta.user || '') : '' }, body: '', lines: t === 'interview' ? [{ who: '', text: '' }] : [] };
        c.notes.push(n); save('chars'); reading = false; rebuild(); sp = Math.ceil(pages.length / 2) - 1; draw(); toast('Note added');
      });
    };
    $('#lay', p).onclick = function () { reading = false; editing = !editing; this.textContent = editing ? 'layout done' : 'layout'; if (!editing) sel = null; draw(); };
    $('#p-w', bar).oninput = function () { var q = find(sel); if (q) { q.w = +this.value; save('chars'); $('[data-pid="' + sel + '"]', stage).style.width = q.w + '%'; } };
    $('#p-st', bar).onclick = function () { var q = find(sel); if (q) { q.st = PSTYLE[(PSTYLE.indexOf(q.st) + 1) % 4]; save('chars'); draw(); } };
    $('#p-add', bar).onclick = function () { var q = find(sel); if (q) pickImage(1200, 1200).then(function (u) { if (u) { q.imgs.push(u); save('chars'); draw(); } }); };
    $('#p-del', bar).onclick = function () { if (sel && confirm('Delete this photo stack?')) { c.piles = c.piles.filter(function (x) { return x.id !== sel; }); sel = null; save('chars'); draw(); } };
    var drag = null;
    stage.addEventListener('pointerdown', function (e) {
      var el = e.target.closest('.pile'); if (!el || !editing) return;
      sel = el.dataset.pid; var q = find(sel), pp = $('.piles', stage).getBoundingClientRect();
      drag = { q: q, el: el, sx: e.clientX, sy: e.clientY, ox: q.x, oy: q.y, pw: pp.width, ph: pp.height, mv: false };
      $$('.pile.sel', stage).forEach(function (x) { x.classList.remove('sel'); }); el.classList.add('sel'); upBar(); e.preventDefault();
    });
    window.addEventListener('pointermove', function mv(e) {
      if (!document.body.contains(stage)) return window.removeEventListener('pointermove', mv);
      if (!drag) return; drag.mv = true;
      drag.q.x = Math.max(-5, Math.min(100, drag.ox + (e.clientX - drag.sx) / drag.pw * 100));
      drag.q.y = Math.max(-3, Math.min(100, drag.oy + (e.clientY - drag.sy) / drag.ph * 100));
      drag.el.style.left = drag.q.x + '%'; drag.el.style.top = drag.q.y + '%';
    });
    window.addEventListener('pointerup', function () { if (drag && drag.mv) save('chars'); drag = null; });
    stage.addEventListener('input', function (e) {
      var t = e.target, pg = t.closest && t.closest('.np'); if (!pg) return; var n = noteById(pg.dataset.nid); if (!n) return;
      if (t.dataset.nf) { n.f = n.f || {}; n.f[t.dataset.nf] = t.value; }
      else if (t.dataset.nb !== undefined) n.body = clean(t.innerHTML);
      else if (t.dataset.iw !== undefined) n.lines[+t.closest('.iv-r').dataset.i].who = t.value;
      else if (t.dataset.it !== undefined) n.lines[+t.closest('.iv-r').dataset.i].text = clean(t.innerHTML);
      save('chars');
    });
    stage.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('#fold')) { open = true; if (!pages.length) rebuild(); draw(); return; }
      var pg = t.closest('.np');
      if (pg && t.dataset.nd !== undefined) { if (confirm('Delete this note?')) { c.notes = c.notes.filter(function (x) { return x.id !== pg.dataset.nid; }); save('chars'); rebuild(); draw(); } return; }
      if (pg && t.dataset.addl !== undefined) { noteById(pg.dataset.nid).lines.push({ who: '', text: '' }); save('chars'); rebuild(); draw(); return; }
      if (pg && t.dataset.dl !== undefined) { var nn = noteById(pg.dataset.nid); nn.lines.splice(+t.dataset.dl, 1); if (!nn.lines.length) nn.lines.push({ who: '', text: '' }); save('chars'); rebuild(); draw(); return; }
      var el = t.closest('.pile'); if (!el || editing) return;
      var q = find(el.dataset.pid); if (!q || (q.imgs || []).length < 2) return;
      el.classList.add('flip');
      setTimeout(function () { q.i = ((q.i || 0) + 1) % q.imgs.length; save('chars'); var n = h('div', null, pileHTML(q, false)).firstChild; n.classList.add('flipin'); el.replaceWith(n); }, 170);
    });
    $('#dl', p).onclick = function () { downloadDialog(c); };
  }
  function exportPages(c) {
    var W = 794, H = 1122, sc = 2, wait = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return paginate(c, W, H, false).then(function (pg) {
    (c.notes || []).forEach(function (n, i) { pg.push(notePage(n, false, pg.length + 1)); });
    var host = h('div'); host.style.cssText = 'position:fixed;left:-99999px;top:0';
    pg.forEach(function (el, i) {
      var spn = i >> 1, side = i & 1, ov = h('div', { 'class': 'piles' });
      (c.piles || []).forEach(function (q) {
        if ((q.sp || 0) !== spn) return; var ctr = q.x + q.w / 2; if (ctr < side * 50 || ctr >= side * 50 + 50) return;
        ov.innerHTML += pileHTML({ id: q.id, x: (q.x - side * 50) * 2, y: q.y, w: q.w * 2, st: q.st, imgs: [(q.imgs || [])[(q.i || 0) % (q.imgs || [1]).length]], i: 0 }, null);
      });
      el.style.boxShadow = 'none'; el.style.border = '0'; el.style.background = getComputedStyle(document.body).getPropertyValue('--paper-hi').trim() || '#fff'; el.appendChild(ov); host.appendChild(el);
    });
    document.body.appendChild(host);
    var bg = getComputedStyle(document.body).getPropertyValue('--paper-hi').trim() || '#fff';
    return wait.then(function () {
      return pg.reduce(function (pr, el) { return pr.then(function (arr) { return html2canvas(el, { scale: sc, backgroundColor: bg, useCORS: true, logging: false }).then(function (cv) { arr.push(cv); return arr; }); }); }, Promise.resolve([]));
    }).then(function (arr) { host.remove(); return arr; }, function (er) { host.remove(); throw er; });
    });
  }

  /* ----- download (A4) ----- */
  function downloadDialog(c) {
    var nm = (c.ko || c.en || 'character').replace(/[\\/:*?"<>|]/g, '');
    var m = h('div', { 'class': 'modal' }, '<div class="mbox"><h3>download · A4</h3><p>choose a format</p>' +
      '<div class="mopts"><button class="btn" data-f="pdf">PDF</button><button class="btn" data-f="jpg">JPG</button><button class="btn" data-f="txt">TEXT</button><button class="btn" data-f="x">cancel</button></div><p class="mnote" id="mn"></p></div>');
    document.body.appendChild(m);
    m.addEventListener('click', function (e) {
      var f = e.target.dataset && e.target.dataset.f; if (!f && e.target === m) f = 'x'; if (!f) return;
      if (f === 'x') return m.remove();
      var note = $('#mn', m); note.textContent = 'working...';
      var done = function () { m.remove(); }, fail = function (er) { note.textContent = 'failed: ' + er; };
      if (f === 'txt') { download(new Blob([sheetText(c)], { type: 'text/plain;charset=utf-8' }), nm + '.txt'); return done(); }
      exportPages(c).then(function (pg) {
        if (f === 'jpg') { pg.forEach(function (cv, i) { cv.toBlob(function (b) { download(b, nm + (pg.length > 1 ? '_' + (i + 1) : '') + '.jpg'); }, 'image/jpeg', .92); }); done(); }
        else { makePdf(pg).then(function (b) { download(b, nm + '.pdf'); done(); }); }
      }).catch(fail);
    });
  }
  function download(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); URL.revokeObjectURL(a.href); }, 800); }
  function strip(html) { var t = document.createElement('div'); t.innerHTML = String(html || '').replace(/<br\s*\/?>/gi, '\n'); return t.textContent; }
  function sheetText(d) {
    var o = [], L = function (l, v) { v = strip(v).trim(); if (v) o.push(l + ': ' + v); };
    o.push('CHARACTER FILE' + (d.no ? ' No.' + d.no : '')); o.push(''); L('이름', d.ko); L('영문', d.en); L('부제', d.sub); o.push('');
    SECS.forEach(function (s) {
      var b = [];
      if (s.rep) (d[s.rep] || []).forEach(function (r) { var t = [r.name, r.rel, r.memo, r.v, r.cap, r.type === 'link' ? r.url : ''].filter(Boolean).join(' / '); if (t) b.push('  - ' + strip(t)); });
      else s.f.forEach(function (f) { var v = strip(d[f.k]).trim(); if (v) b.push('  ' + f.l + ': ' + v); });
      if (b.length) { o.push('[' + s.title + ']'); o = o.concat(b); o.push(''); }
    });
    return o.join('\r\n');
  }
  function pagesOf(node, sc) {
    var W = 794, A4 = 1122;
    var wrap = h('div', null); wrap.style.cssText = 'position:fixed;left:-99999px;top:0;width:' + W + 'px';
    var cl = node.cloneNode(true); cl.style.width = W + 'px'; cl.style.maxWidth = 'none'; cl.classList.add('exp'); wrap.appendChild(cl);
    var th = document.body.getAttribute('data-theme'); wrap.setAttribute('data-theme', th); document.body.appendChild(wrap);
    var wait = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return wait.then(function () { return html2canvas(cl, { scale: sc, backgroundColor: getComputedStyle(document.body).getPropertyValue('--paper-hi').trim() || '#fff', useCORS: true }); }).then(function (cv) {
      wrap.remove();
      var ph = A4 * sc, n = Math.max(1, Math.ceil(cv.height / ph)), out = [];
      for (var i = 0; i < n; i++) {
        var p = document.createElement('canvas'); p.width = W * sc; p.height = ph; var g = p.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, p.width, p.height); g.drawImage(cv, 0, i * ph, cv.width, ph, 0, 0, p.width, ph); out.push(p);
      }
      return out;
    });
  }
  function makePdf(pages) {
    var enc = new TextEncoder(), parts = [], off = [], len = 0;
    function put(x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }
    function obj(n, body) { off[n] = len; put(n + ' 0 obj\n'); put(body); put('\nendobj\n'); }
    put('%PDF-1.4\n');
    var jp = pages.map(function (cv) { var d = cv.toDataURL('image/jpeg', .9).split(',')[1], bin = atob(d), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return { u: u, w: cv.width, h: cv.height }; });
    var N = jp.length, kids = [], PW = 595.28, PH = 841.89;
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    for (var i = 0; i < N; i++) kids.push((3 + i * 3) + ' 0 R');
    obj(2, '<< /Type /Pages /Count ' + N + ' /Kids [' + kids.join(' ') + '] >>');
    jp.forEach(function (j, i) {
      var pn = 3 + i * 3, cn = pn + 1, im = pn + 2;
      obj(pn, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + cn + ' 0 R >>');
      var cs = 'q ' + PW + ' 0 0 ' + PH + ' 0 0 cm /Im0 Do Q'; obj(cn, '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
      off[im] = len; put(im + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + j.w + ' /Height ' + j.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + j.u.length + ' >>\nstream\n'); put(j.u); put('\nendstream\nendobj\n');
    });
    var total = 3 + N * 3, xr = len; put('xref\n0 ' + total + '\n0000000000 65535 f \n');
    for (var k = 1; k < total; k++) put(pad(off[k], 10) + ' 00000 n \n');
    put('trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF');
    return Promise.resolve(new Blob(parts, { type: 'application/pdf' }));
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
      '<div class="ed one" style="margin-top:14px"><div class="ed-form" id="form"></div></div>';
    main.appendChild(p);
    var form = $('#form', p);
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
    var mark = debounce(function () { var s = $('#saved'); if (s) s.textContent = '저장됨'; }, 500);
    function changed() { save('chars'); var s = $('#saved'); if (s) s.textContent = '저장 중...'; mark(); }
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
    build();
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
      '<div class="ideas"><div class="memos" id="memos"></div><aside class="todo-wrap"><div class="ttabs" id="ttabs"></div><div class="todo"><div class="todo-h"><input id="tname" spellcheck="false"><b id="tcount"></b><button class="x" id="tdel" type="button" title="delete this tab">&times;</button></div><ul id="tl"></ul><div class="todo-add"><input id="tin" placeholder="to do ... Enter"></div><p class="todo-hint">click = strike · double-click = edit</p></div></aside></div>';
    main.appendChild(p);
    function curList() { return S.lists.filter(function (l) { return l.id === selL; })[0]; }
    function drawMemos() {
      var box = $('#memos', p); box.innerHTML = '';
      var nb = h('button', { 'class': 'memo new', type: 'button' }, '+ memo'); box.appendChild(nb);
      nb.onclick = function () { S.memos.unshift({ id: uid(), date: today(), html: '' }); save('memos'); drawMemos(); var f = $('.memo-b', box); if (f) f.focus(); };
      S.memos.forEach(function (m, i) {
        var el = h('div', { 'class': 'memo' });
        el.style.setProperty('--r', ((hash(m.id) % 11) - 5) / 10 + 'deg');
        el.innerHTML = '<div class="memo-h"><span>No.' + pad(S.memos.length - i, 3) + ' · ' + esc(m.date || '') + '</span><button class="x" type="button" title="delete">&times;</button></div><div class="memo-b" contenteditable="true" data-hl spellcheck="false">' + clean(m.html) + '</div>';
        $('.memo-b', el).addEventListener('input', debounce(function (e) { m.html = clean(e.target.innerHTML); save('memos'); }, 250));
        el.addEventListener('click', function (e) {
          if (e.target.closest('.x') || String(window.getSelection())) return;
          var ov = h('div', { 'class': 'memo-full' }, '<div class="mf-h"><button class="btn sm" type="button">&lt;- back</button><span class="mono">No.' + pad(S.memos.length - S.memos.indexOf(m), 3) + ' &middot; ' + esc(m.date || '') + '</span></div><div class="mf-b" contenteditable="true" data-hl spellcheck="false">' + clean(m.html) + '</div>');
          document.body.appendChild(ov); var fb = $('.mf-b', ov); fb.focus();
          var rg = document.createRange(); rg.selectNodeContents(fb); rg.collapse(false); var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(rg);
          fb.addEventListener('input', debounce(function () { m.html = clean(fb.innerHTML); save('memos'); }, 200));
          var cl = function () { m.html = clean(fb.innerHTML); save('memos'); ov.remove(); document.removeEventListener('keydown', kk); drawMemos(); }, kk = function (ev) { if (ev.key === 'Escape') cl(); };
          document.addEventListener('keydown', kk); $('.btn', ov).onclick = cl;
        });
        $('.x', el).onclick = function () { if (m.html && m.html.replace(/<[^>]*>/g, '').trim() && !confirm('Delete this memo?')) return; S.memos = S.memos.filter(function (x) { return x !== m; }); save('memos'); drawMemos(); };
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
      var add = h('button', { 'class': 'ttab add', type: 'button', title: 'add checklist tab' }, '+');
      add.onclick = function () { var l = { id: uid(), name: 'list ' + (S.lists.length + 1), items: [] }; S.lists.push(l); selL = l.id; save('lists'); drawTabs(); drawTodos(); var n = $('#tname', p); n.focus(); n.select(); };
      t.appendChild(add);
    }
    function count() { var L = curList(); $('#tcount', p).textContent = L.items.filter(function (t) { return t.done; }).length + '/' + L.items.length; }
    function drawTodos() {
      var L = curList(), ul = $('#tl', p); ul.innerHTML = '';
      $('#tname', p).value = L.name || '';
      L.items.forEach(function (it) {
        var li = h('li', { 'class': it.done ? 'done' : '' }, '<button class="ck' + (it.done ? ' on' : '') + '" type="button" aria-label="check"></button><div class="t" contenteditable="false" data-hl spellcheck="false">' + clean(it.html) + '</div><button class="x" type="button" title="delete">&times;</button>');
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
      if (L.items.length && !confirm('Delete this checklist tab?')) return;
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
      if (!S.backups.length) ul.innerHTML = '<li style="cursor:default"><span style="color:var(--gray)">// empty</span></li>';
      S.backups.forEach(function (b) {
        var li = h('li', { 'class': b.id === selB ? 'on' : '' }, '<span>' + esc(b.title || 'Untitled') + '</span><small>' + esc((b.created || '').slice(2)) + '</small>');
        li.onclick = function () { selB = b.id; list(); card(); }; ul.appendChild(li);
      });
      $('#bc', p).textContent = S.backups.length;
    }
    function card() {
      var box = $('#bcard', p); var b = S.backups.filter(function (x) { return x.id === selB; })[0];
      if (!b) { box.innerHTML = '<div class="card"><h2 class="card-title">library <i>card</i></h2><div style="padding:60px 20px;text-align:center;color:var(--gray);font-family:var(--mono);font-size:13px">// press + new card to begin</div></div>'; return; }
      b.lines = b.lines || [{ d: today(), html: '' }];
      box.innerHTML = '<div class="card"><h2 class="card-title">backup <i>card</i></h2>' +
        '<div class="crow"><label>title</label><input id="bt" value="' + esc(b.title || '') + '" placeholder="title"></div>' +
        '<div class="crow"><label>source</label><input id="bs" value="' + esc(b.source || '') + '" placeholder="source / author"></div>' +
        '<div class="crow"><label>tags</label><input id="bg" value="' + esc(b.tags || '') + '" placeholder="#world #lore"></div>' +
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
      $('#bt', box).addEventListener('input', function (e) { b.title = e.target.value; save('backups'); var li = $('#bl li.on span', p); if (li) li.textContent = b.title || 'Untitled'; });
      $('#bs', box).addEventListener('input', function (e) { b.source = e.target.value; save('backups'); });
      $('#bg', box).addEventListener('input', function (e) { b.tags = e.target.value; save('backups'); });
      $('#addl', box).onclick = function () { b.lines.push({ d: today(), html: '' }); save('backups'); lines(); var all = $$('.lrow .n', box); all[all.length - 1].focus(); };
      $('#delb', box).onclick = function () { if (!confirm('Delete this card?')) return; S.backups = S.backups.filter(function (x) { return x !== b; }); selB = S.backups.length ? S.backups[0].id : null; save('backups'); list(); card(); };
    }
    $('#newb', p).onclick = function () { var b = { id: uid(), created: today(), title: '', source: '', tags: '', lines: [{ d: today(), html: '' }] }; S.backups.unshift(b); selB = b.id; save('backups'); list(); card(); var t = $('#bt'); if (t) t.focus(); };
    list(); card();
  }

  /* ================= LINKS (library card) ================= */
  function viewLinks(main) {
    var p = h('div', { 'class': 'page wide' });
    p.innerHTML = head('library', 'links', '<span class="mono pos">Ctrl+V a link = recorded</span>') + '<div class="card full"><h2 class="card-title">link <i>card</i></h2><div class="chead" style="grid-template-columns:150px 1fr"><div>category</div><div>title / url</div></div><div id="lk"></div><div class="card-foot"><span id="lkc"></span><span>// paste links here with Ctrl+V</span></div></div>';
    main.appendChild(p);
    function draw() {
      var box = $('#lk', p); box.innerHTML = '';
      if (!S.links.length) box.innerHTML = '<div style="padding:70px 20px;text-align:center;color:var(--gray);font-family:var(--mono);font-size:13px">// copy a link, then press Ctrl+V here</div>';
      S.links.forEach(function (l) {
        var r = h('div', { 'class': 'lk-row' }, '<div class="c"><input value="' + esc(l.cat || '') + '" placeholder="category"></div><div class="m"><input class="t" value="' + esc(l.title || '') + '" placeholder="name"><input class="u" value="' + esc(l.url || '') + '" placeholder="https://..."><input class="o" value="' + esc(l.memo || '') + '" placeholder="memo"></div><div class="side"><button class="go" type="button" title="open">&#8599;</button><button class="x" type="button" title="delete">&times;</button></div>');
        var ins = $$('input', r);
        ins[0].oninput = function (e) { l.cat = e.target.value; save('links'); };
        ins[1].oninput = function (e) { l.title = e.target.value; save('links'); };
        ins[2].oninput = function (e) { l.url = e.target.value; save('links'); };
        ins[3].oninput = function (e) { l.memo = e.target.value; save('links'); };
        $('.go', r).onclick = function () { var u = (l.url || '').trim(); if (!u) return; if (!/^[a-z]+:\/\//i.test(u)) u = 'https://' + u; window.open(u, '_blank', 'noopener'); };
        $('.x', r).onclick = function () { if (!confirm('Delete this link?')) return; S.links = S.links.filter(function (x) { return x !== l; }); save('links'); draw(); };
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
      if (!found.length) { toast('Not a link (must start with http:// or https://)'); return; }
      if (!fresh.length) { toast('Already recorded'); return; }
      S.links = fresh.concat(S.links); save('links'); draw(); toast(fresh.length + ' link(s) recorded');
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
    toast('Backup saved (check Downloads)'); lastLine();
  }
  function importAll(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result); if (d.app !== 'archive') throw 0;
        if (!confirm('Replace current data with this backup?\n(Current data will be lost)')) return;
        if (!d.lists) S.lists = [];
        KEYS.forEach(function (k) { if (k !== 'meta' && d[k]) S[k] = d[k]; save(k); });
        migrate(); save('lists');
        toast('Loaded'); go(cur.name === 'edit' || cur.name === 'view' ? 'chars' : cur.name, null);
      } catch (e) { toast('Not a backup file'); }
    };
    r.readAsText(file);
  }
  function lastLine() {
    var t = S.meta.lastExport; $('#d-last').textContent = t ? 'last backup: ' + new Date(t).toLocaleDateString('ko-KR') : 'no backup yet';
  }
  $('#dbtn').onclick = function (e) { e.stopPropagation(); var p = $('#dpop'); p.hidden = !p.hidden; lastLine(); };
  document.addEventListener('click', function (e) { if (!e.target.closest('.dmenu')) $('#dpop').hidden = true; });
  $('#d-exp').onclick = function () { exportAll(); $('#dpop').hidden = true; };
  $('#d-imp').onclick = function () { $('#d-file').click(); $('#dpop').hidden = true; };
  $('#d-file').onchange = function (e) { var f = e.target.files[0]; if (f) importAll(f); e.target.value = ''; };

  /* ================= theme ================= */
  var THEMES = ['mono', 'vintage', 'ios'];
  function applyTheme() { var t = THEMES.indexOf(S.meta.theme) < 0 ? 'mono' : S.meta.theme; document.body.setAttribute('data-theme', t); var b = $('#themebtn'); if (b) b.textContent = 'theme: ' + t; }
  function toggleTheme() { var i = THEMES.indexOf(S.meta.theme); S.meta.theme = THEMES[(i + 1) % THEMES.length]; save('meta'); applyTheme(); }
  document.addEventListener('click', function (e) { if (e.target.closest('[data-theme-toggle]')) toggleTheme(); });

  /* ================= shared api for feature modules ================= */
  window.AR = {
    S: S, save: save, go: go, h: h, $: $, $$: $$, esc: esc, nl: nl, uid: uid, pad: pad, today: today, clean: clean, mdText: mdText, toast: toast, head: head,
    hexOf: hexOf, debounce: debounce, hash: hash, pickImage: pickImage, fileToData: fileToData, setPaste: setPaste,
    findChar: function (id) { return findChar(id); }, cur: function () { return cur; },
    register: function (name, fn) { VIEWS[name] = fn; }, notePage: function (n, ed, num) { return notePage(n, ed, num); },
    download: function (blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); },
    shot: function (node, scale) { return window.html2canvas(node, { scale: scale || 2, backgroundColor: null, useCORS: true, logging: false }); }
  };
  VIEWS = { home: viewHome, chars: viewChars, view: viewChar, edit: viewEdit, ideas: viewIdeas, backup: viewBackup, links: viewLinks };

  /* ================= boot ================= */
  function boot() {
    try { if (sessionStorage.getItem('ar-splash')) document.body.classList.add('nosplash'); else sessionStorage.setItem('ar-splash', '1'); } catch (e) {}
    DB.open().then(function () { return Promise.all(KEYS.map(function (k) { return DB.get(k); })); }).then(function (vals) {
      KEYS.forEach(function (k, i) { if (vals[i] != null) S[k] = vals[i]; });
      migrate();
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
      applyTheme();
      go('home');
      if (!S.meta.userAsked) setTimeout(function () { if (!window.AR || !AR.ask) return; AR.ask('Your name (default officer in interview records)', '', function (v) { S.meta.user = v.trim(); S.meta.userAsked = true; save('meta'); }, function () { S.meta.userAsked = true; save('meta'); }); }, S.chars.length ? 400 : 2900);
      var hasData = S.chars.length || S.memos.length || S.backups.length || S.links.length;
      if (hasData && (!S.meta.lastExport || Date.now() - S.meta.lastExport > 7 * 864e5)) setTimeout(function () { toast('Remember to save a backup now and then (data menu)'); }, 3200);
    });
  }
  boot();
})();
