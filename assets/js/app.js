/* 校史 H5 主逻辑：翻页 / 时间轴 / 交互 / 弹窗 / 配乐 / 氛围粒子 */
(function(){
  'use strict';
  var D = window.SX_DATA;
  var $ = function(id){ return document.getElementById(id); };
  var stage = $('stage');
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- 舞台等比缩放 ---------- */
  function fit(){
    var s = Math.min(window.innerWidth / 750, window.innerHeight / 1334);
    stage.style.transform = 'translate(-50%,-50%) scale(' + s + ')';
  }
  window.addEventListener('resize', fit); fit();

  /* ---------- 按需加载与照片取景 ---------- */
  var PAGE_LOADED = {};
  function fitCrop(img){
    if (!img.naturalWidth || !img.naturalHeight) return;
    var box = img.parentElement;
    var fw = box.clientWidth || box.offsetWidth, fh = box.clientHeight || box.offsetHeight;
    if (!fw || !fh) return;
    var c = (img.getAttribute('data-crop') || '0,0,100,100').split(',').map(Number);
    var nw = img.naturalWidth, nh = img.naturalHeight;
    var x1 = c[0] / 100 * nw, y1 = c[1] / 100 * nh, x2 = c[2] / 100 * nw, y2 = c[3] / 100 * nh;
    var cw = x2 - x1, ch = y2 - y1;
    if (img.getAttribute('data-fit') === 'fill'){
      var sx = fw / cw, sy = fh / ch;
      img.style.width = (nw * sx) + 'px';
      img.style.height = (nh * sy) + 'px';
      img.style.left = (-x1 * sx) + 'px';
      img.style.top = (-y1 * sy) + 'px';
      return;
    }
    var s = Math.max(fw / cw, fh / ch);
    img.style.width = (nw * s) + 'px';
    img.style.height = (nh * s) + 'px';
    img.style.left = (fw / 2 - (x1 + x2) / 2 * s) + 'px';
    img.style.top = (fh / 2 - (y1 + y2) / 2 * s) + 'px';
  }
  function setupCrop(img){
    if (img.__cropBound) return;
    img.__cropBound = true;
    if (img.complete && img.naturalWidth) fitCrop(img);
    img.addEventListener('load', function(){ fitCrop(img); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('img.crop'), setupCrop);
  /* 弱网 / 边缘节点偶发失败时自动重试图片（带参数绕开失败缓存） */
  function setImgSrc(im, url){
    if (!im || !url) return;
    im.__baseSrc = url;
    im.__try = 0;
    if (!im.__retryBound){
      im.__retryBound = true;
      im.addEventListener('error', function(){
        if (!im.__baseSrc) return;
        var n = im.__try || 0;
        if (n >= 3) return;
        im.__try = n + 1;
        setTimeout(function(){
          im.src = im.__baseSrc + (im.__baseSrc.indexOf('?') >= 0 ? '&' : '?') + 'r=' + im.__try + '_' + Date.now();
        }, 900 * im.__try);
      });
    }
    im.src = url;
  }
  function retryBrokenImgs(root){
    var imgs = (root || document).querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++){
      var im = imgs[i];
      if (im.__baseSrc && im.complete && im.naturalWidth === 0 && (im.__try || 0) < 3){
        im.__try = (im.__try || 0) + 1;
        im.src = im.__baseSrc + (im.__baseSrc.indexOf('?') >= 0 ? '&' : '?') + 'r=' + im.__try + '_' + Date.now();
      }
    }
  }
  function loadPage(n){
    if (PAGE_LOADED[n]) return;
    PAGE_LOADED[n] = true;
    var imgs = document.querySelectorAll('#p' + n + ' img[data-src]');
    Array.prototype.forEach.call(imgs, function(im){
      var url = im.getAttribute('data-src');
      im.removeAttribute('data-src');
      setImgSrc(im, url);
      if (im.classList.contains('crop')) fitCrop(im);
    });
  }
  /* 轮播图不在 data-src 里，由 CAR.show() 按当前组单独加载：进页只取当前组，其余组空闲后再预热 */
  function warmPage(n){
    var car = window.CAR && window.CAR['p' + n];
    if (car && car.warm) car.warm();
  }
  loadPage(2);
  /* 只接管 #stage 里的内容图；开屏加载动画的相片（#preload）不参与重试逻辑 */
  Array.prototype.forEach.call(document.querySelectorAll('#stage img[src]'), function(im){
    if (!im.__baseSrc && !im.getAttribute('data-src')) setImgSrc(im, im.getAttribute('src'));
  });

  /* ---------- 时间轴组件 ---------- */
  var POS = { 3: [18, 50, 82], 4: [9, 36.3, 63.7, 91], 5: [8, 29, 50, 71, 92], 6: [6, 23.6, 41.2, 58.8, 76.4, 94], 7: [6, 20.8, 35.7, 50.5, 65.3, 80.2, 95] };
  function createTimeline(id, key, opts){
    opts = opts || {};
    var data = D.TIMELINES[key];
    var nodes = data.nodes, n = nodes.length;
    var el = $(id);
    var noLabel = el.classList.contains('no-label');
    var pos = POS[n] || POS[5];
    var html = '<div class="tl-track"><i class="tl-fill"></i></div>';
    for (var i = 0; i < n; i++){
      html += '<button class="tl-node" type="button" data-i="' + i + '" style="left:' + pos[i] + '%" aria-label="' + nodes[i].y + '">' +
        '<span class="tl-year">' + nodes[i].y + '</span><i class="tl-dot"></i>' +
        (noLabel ? '' : '<span class="tl-lab">' + nodes[i].l + '</span>') + '</button>';
    }
    el.innerHTML = html;
    /* 轨道起止对齐首尾节点圆心，进度线才能准确连到最后一个节点 */
    var track = el.querySelector('.tl-track');
    track.style.left = pos[0] + '%';
    track.style.right = (100 - pos[n - 1]) + '%';
    var span = pos[n - 1] - pos[0];
    var fill = el.querySelector('.tl-fill');
    var nodeEls = [].slice.call(el.querySelectorAll('.tl-node'));
    var st = { cur: -1, lit: -1, timer: null, playing: false, locked: el.classList.contains('locked') };

    function clearTimer(){ if (st.timer) { clearTimeout(st.timer); st.timer = null; } }
    function paint(upto, curIdx){
      for (var i = 0; i < n; i++){
        nodeEls[i].classList.toggle('lit', i <= upto);
        nodeEls[i].classList.toggle('cur', i === curIdx);
      }
      fill.style.width = upto >= 0 ? ((pos[upto] - pos[0]) / span * 100) + '%' : '0%';
    }
    function reset(){ clearTimer(); st.lit = -1; st.cur = -1; st.playing = false; paint(-1, -1); }
    function lock(b){ st.locked = b; el.classList.toggle('locked', b); if (b) reset(); }
    function setHint(text){ if (opts.hintEl && $(opts.hintEl)) $(opts.hintEl).innerHTML = '<span>' + text + '</span>'; }
    function select(i){
      clearTimer(); st.playing = false; st.lit = i; st.cur = i; paint(i, i);
      if (opts.onSelect) opts.onSelect(i, true);
    }
    function sync(i){
      clearTimer(); st.playing = false; st.lit = i; st.cur = i; paint(i, i);
    }
    function play(){
      reset(); st.playing = true;
      var step = 0, gap = opts.step || 430;
      function next(){
        if (step >= n){
          st.playing = false;
          if (opts.onDone) opts.onDone();
          return;
        }
        st.lit = step; st.cur = step; paint(step, step);
        if (opts.onStep) opts.onStep(step);
        step++;
        st.timer = setTimeout(next, gap);
      }
      next();
    }
    el.addEventListener('click', function(e){
      if (st.locked){
        if (opts.onLockedClick) opts.onLockedClick();
        return;
      }
      if (opts.p9){ if (opts.onTrackClick) opts.onTrackClick(); return; }
      var b = e.target.closest ? e.target.closest('.tl-node') : null;
      if (!b) return;
      select(+b.getAttribute('data-i'));
    });
    return { el: el, pos: pos, nodes: nodes, reset: reset, lock: lock, play: play, select: select, sync: sync,
      setHint: setHint, stop: clearTimer, isLocked: function(){ return st.locked; } };
  }

  /* ---------- 图片加载优先级：当前页、当前组先取，其余空闲时再预热 ---------- */
  var pendingIds = {}, pendingTimeout = null;
  var taskId = 0, idle;
  function flushPending(){
    pendingTimeout = null;
    var list = [];
    for (var id in pendingIds){ if (pendingIds[id]) list.push(pendingIds[id]); }
    pendingIds = {};
    list.sort(function(a, b){ return (a.prio || 9) - (b.prio || 9); });
    for (var i = 0; i < list.length; i++) list[i].run();
  }
  function scheduleTask(prio, run){
    if (typeof idle === 'undefined'){
      idle = window.requestIdleCallback ? window.requestIdleCallback.bind(window) : function(fn){ return setTimeout(fn, 250); };
    }
    var id = ++taskId;
    pendingIds[id] = { prio: prio, run: run };
    var fire = function(){ if (pendingIds[id]) flushPending(); };
    if (prio <= 2) fire();
    else idle(fire, { timeout: 900 });
    if (!pendingTimeout) pendingTimeout = setTimeout(flushPending, 350);
  }

  var TL = {};
  /* onStep：进场首轮自动随轴换图；onSelect：用户点年份 → 切组并由用户接管；onDone：首轮结束 → 进入循环 */
  TL.p3 = createTimeline('tlP3', 'p3', {
    hintEl: 'hintP3', step: 1600,
    onStep: function(i){
      TL.p3.setHint(TL.p3.nodes[i].d);
      if (window.CAR) CAR.p3.show(i, 0, false);
    },
    onSelect: function(i){
      TL.p3.setHint(TL.p3.nodes[i].d);
      if (window.CAR) CAR.p3.go(i, { user: true });
    },
    onDone: function(){
      TL.p3.setHint(D.TIMELINES.p3.hint);
      if (window.CAR) CAR.p3.startLoop();
    }
  });
  TL.p4 = createTimeline('tlP4', 'p4', {
    hintEl: 'hintP4', step: 1600,
    onStep: function(i){
      TL.p4.setHint(TL.p4.nodes[i].d);
      if (window.CAR) CAR.p4.show(i, 0, false);
    },
    onSelect: function(i){
      TL.p4.setHint(TL.p4.nodes[i].d);
      if (window.CAR) CAR.p4.go(i, { user: true });
    },
    onDone: function(){
      TL.p4.setHint(D.TIMELINES.p4.hint);
      if (window.CAR) CAR.p4.startLoop();
    }
  });
  TL.p5 = createTimeline('tlP5', 'p5', {
    hintEl: 'hintP5', step: 1400,
    onStep: function(i){
      TL.p5.setHint(TL.p5.nodes[i].d);
      if (window.CAR) CAR.p5.show(i, 0, false);
    },
    onSelect: function(i){
      TL.p5.setHint(TL.p5.nodes[i].d);
      if (window.CAR) CAR.p5.go(i, { user: true });
    },
    onDone: function(){
      TL.p5.setHint(D.TIMELINES.p5.hint);
      if (window.CAR) CAR.p5.startLoop();
    }
  });
  TL.p7 = createTimeline('tlP7', 'p7', {
    hintEl: 'hintP7', step: 1600,
    onStep: function(i){
      TL.p7.setHint(TL.p7.nodes[i].d);
      if (window.CAR) CAR.p7.show(i, 0, false);
    },
    onSelect: function(i){
      TL.p7.setHint(TL.p7.nodes[i].d);
      if (window.CAR) CAR.p7.go(i, { user: true });
    },
    onDone: function(){
      TL.p7.setHint(D.TIMELINES.p7.readyHint);
      if (window.CAR) CAR.p7.startLoop();
    }
  });
  TL.p8 = createTimeline('tlP8', 'p8', {
    hintEl: 'hintP8', step: 360,
    onStep: function(i){ TL.p8.setHint(TL.p8.nodes[i].y + ' 年 · ' + TL.p8.nodes[i].d); },
    onSelect: function(i){ TL.p8.setHint(TL.p8.nodes[i].y + ' 年 · ' + TL.p8.nodes[i].d); },
    onDone: function(){ TL.p8.setHint(D.TIMELINES.p8.summary); },
    onLockedClick: function(){ pulseSeal(); }
  });
  TL.p9 = createTimeline('tlP9', 'p9', {
    step: 340, p9: true,
    onTrackClick: function(){ replayP9(); }
  });

  /* ---------- 图随轴动轮播（photoCarousel） ---------- */
  var CAR = {};
  (function(){
    var BASE = 'assets/img/slides/';
    function build(key, hooks){
      hooks = hooks || {};
      var cfg = D.PHOTOS[key];
      var page = $('p' + key.slice(1));
      var box = $('slides' + key.toUpperCase());
      var root = $('car' + key.toUpperCase());
      var n = cfg.groups.length, slides = [], dotHtml = '';
      for (var g = 0; g < n; g++){
        var grp = cfg.groups[g];
        for (var i = 0; i < grp.imgs.length; i++){
          var wrap = document.createElement('div');
          wrap.className = 'slide';
          var img = document.createElement('img');
          img.alt = grp.cap || '';
          img.decoding = 'async'; img.draggable = false;
          var url = BASE + grp.imgs[i];
          img.setAttribute('data-src', url);   // 首屏不预载：进页由 show() 按当前组懒加载
          if (grp.ops && grp.ops[i]) img.style.setProperty('--op', grp.ops[i]);   // 逐图构图焦点
          wrap.appendChild(img); box.appendChild(wrap);
          slides.push({ el: wrap, img: img, g: g, i: i });
        }
        dotHtml += '<button class="car-dot" type="button" role="tab" data-i="' + g + '" aria-label="' + grp.cap + '"></button>';
      }
      /* 逐图专用不透明标注底板：仅对配置了 bands 的图片启用 */
      var phBox = box.parentElement, bandEl = phBox.querySelector('.note-back');
      if (!bandEl){ bandEl = document.createElement('i'); bandEl.className = 'note-back'; phBox.appendChild(bandEl); }
      var capEl = root.querySelector('.car-cap'), idxEl = root.querySelector('.car-idx');
      var dotsBox = root.querySelector('.car-dots'), badgeEl = root.querySelector('.car-badge');
      dotsBox.innerHTML = dotHtml;
      var dots = [].slice.call(dotsBox.children);
      if (cfg.badge){ badgeEl.textContent = cfg.badge; } else { badgeEl.style.display = 'none'; }
      var st = { cur: 0, img: 0, locked: !!cfg.locked, paused: false, loopOn: false, firstPass: false,
        userTaken: false, timer: null, subTimer: null, pauseTimer: null, _warmStop: null };
      root.classList.toggle('locked', st.locked);

      function isActive(){ return page.classList.contains('active'); }
      function clearLoop(){
        if (st.timer){ clearTimeout(st.timer); st.timer = null; }
        if (st.subTimer){ clearTimeout(st.subTimer); st.subTimer = null; }
      }
      function clearPauseTimer(){ if (st.pauseTimer){ clearTimeout(st.pauseTimer); st.pauseTimer = null; } }
      function ensureLoaded(g){
        for (var k = 0; k < slides.length; k++){
          var s = slides[k];
          if (s.g === g && s.img.getAttribute('data-src')){
            var url = s.img.getAttribute('data-src');
            s.img.removeAttribute('data-src');
            setImgSrc(s.img, url);
          }
        }
      }
      /* 空闲时预热其余图组：一次只取一张，不跟当前组抢带宽 */
      function warm(){
        var q = [];
        for (var kk = 0; kk < slides.length; kk++){
          var ss = slides[kk];
          if (ss.g !== st.cur && ss.img.getAttribute('data-src')) q.push(ss);
        }
        if (!q.length) return;
        var stalled = false, qi = 0;
        st._warmStop = function(){ stalled = true; };
        (function next(){
          if (stalled || qi >= q.length || !isActive()) return;
          scheduleTask(3, function(){
            if (stalled || !isActive()) return;
            var s = q[qi++], url = s.img.getAttribute('data-src');
            if (!url){ next(); return; }
            s.img.removeAttribute('data-src');
            setImgSrc(s.img, url);
            setTimeout(next, 180);
          });
        })();
      }
        function show(g, i, fromUser){
        g = ((g % n) + n) % n;
        var grp = cfg.groups[g];
        if (i == null || i >= grp.imgs.length) i = 0;
        st.cur = g; st.img = i;
        /* 当前组图片必须在切换前取下来：用最高优先级，不等空闲 */
        if (st._warmStop) st._warmStop();
        ensureLoaded(g);
        for (var k = 0; k < slides.length; k++){
          slides[k].el.classList.toggle('on', slides[k].g === g && slides[k].i === i);
        }
        capEl.textContent = grp.cap;
        var bd = (grp.bands && grp.bands[i]) || 0;
        if (bd > 0){ bandEl.style.height = bd + 'px'; bandEl.classList.add('on'); }
        else { bandEl.classList.remove('on'); }
        idxEl.textContent = (grp.imgs.length > 1 ? '图 ' + (i + 1) + '/' + grp.imgs.length + '　' : '') + (g + 1) + ' / ' + n;
        for (var d = 0; d < dots.length; d++){
          dots[d].classList.toggle('on', d === g);
          dots[d].classList.toggle('lit', d < g);
        }
        if (hooks.onShow) hooks.onShow(g, i, fromUser);
      }
      function scheduleSub(g){
        if (st.subTimer){ clearTimeout(st.subTimer); st.subTimer = null; }
        if (reduceMotion || st.userTaken) return;
        var grp = cfg.groups[g];
        if (grp.imgs.length > 1 && st.img === 0 && cfg.sub){
          st.subTimer = setTimeout(function(){
            st.subTimer = null;
            if (!isActive() || st.paused || st.locked || st.firstPass || st.userTaken) return;
            show(st.cur, 1, false);
          }, cfg.sub);
        }
      }
      function scheduleLoop(){
        if (st.timer){ clearTimeout(st.timer); st.timer = null; }
        if (reduceMotion || st.paused || st.locked || st.firstPass || st.userTaken || !st.loopOn || !isActive()) return;
        st.timer = setTimeout(function(){
          st.timer = null;
          if (!isActive() || st.paused || st.locked || st.firstPass || st.userTaken || !st.loopOn) return;
          var g = (st.cur + 1) % n;
          show(g, 0, false);
          scheduleSub(g);
          scheduleLoop();
        }, cfg.loop || 3200);
      }
      function userTakeover(){
        /* 用户接管：本章后续完全由用户手动控制，不再自动恢复 */
        st.userTaken = true;
        clearLoop(); clearPauseTimer();
        st.loopOn = false; st.firstPass = false;
      }
      function go(g, opts){
        opts = opts || {};
        if (opts.user) st.userTaken = true; else st.firstPass = false;
        clearLoop();
        show(g, 0, !!opts.user);
        if (opts.user) userTakeover();
        else if (!st.userTaken){ scheduleSub(st.cur); scheduleLoop(); }
      }
      function enter(){
        clearLoop(); clearPauseTimer();
        st.paused = false; st.loopOn = false; st.firstPass = !reduceMotion && cfg.mode === 'auto';
        st.userTaken = false;
        st.locked = !!cfg.locked;
        root.classList.toggle('locked', st.locked);
        show(0, 0, false);
      }
      function leave(){
        clearLoop(); clearPauseTimer();
        if (st._warmStop) st._warmStop();
        st.paused = false; st.loopOn = false; st.firstPass = false; st.userTaken = false;
        show(0, 0, false);
      }
      function lock(b){
        st.locked = b;
        root.classList.toggle('locked', b);
        if (b) clearLoop();
      }
      function startLoop(){
        st.firstPass = false;
        st.loopOn = true;
        if (st.locked || st.paused || reduceMotion || st.userTaken) return;
        scheduleSub(st.cur);
        scheduleLoop();
      }
      function pause(){ st.paused = true; clearLoop(); }
      function resume(){
        if (!st.paused) return;
        st.paused = false;
        if (!isActive() || st.locked || reduceMotion || !st.loopOn || st.userTaken) return;
        scheduleSub(st.cur);
        scheduleLoop();
      }
      function step(dir){
        if (st.locked) return;
        clearPauseTimer();
        st.firstPass = false;
        clearLoop();
        var g = (st.cur + dir + n) % n;
        show(g, 0, true);
        userTakeover();
        if (hooks.onUserGroup) hooks.onUserGroup(g);
      }
      root.querySelector('.car-prev').addEventListener('click', function(){ step(-1); });
      root.querySelector('.car-next').addEventListener('click', function(){ step(1); });
      dotsBox.addEventListener('click', function(e){
        var b = e.target.closest ? e.target.closest('.car-dot') : null;
        if (!b || st.locked) return;
        clearPauseTimer(); st.firstPass = false; clearLoop();
        var g = +b.getAttribute('data-i');
        show(g, 0, true);
        userTakeover();
        if (hooks.onUserGroup) hooks.onUserGroup(g);
      });
      /* 画框手势：短按看大图、左右滑切图。统一挂到 stage 用几何判定，
         避免手指落在 .car 题注/按钮层上收不到 touchend（iQOO/微信常见） */
      var frame = page.querySelector('.frame');
      function inFrame(x, y){
        if (!frame || !page.classList.contains('active')) return false;
        var r = frame.getBoundingClientRect();
        return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      }
      function openHere(lock){
        /* 擦拭素材完全揭示前不允许任何输入方式打开大图 */
        if (key === 'p7' && (!p7Ready || st.locked)) return;
        /* lock 为按下瞬间记录的图（{file, cap}），避免抬起前轮播切走导致开错图 */
        if (lock && lock.file){
          if (window.openZoom) window.openZoom(lock.file, lock.cap || '');
          return;
        }
        var grp = cfg.groups[st.cur];
        if (!grp) return;
        var file = (grp.imgs[st.img] || grp.imgs[0]).split('?')[0];
        var cap = (grp.caps && grp.caps[st.img]) || grp.cap;
        if (window.openZoom) window.openZoom(file, cap);
      }
      function snapHere(){
        var grp = cfg.groups[st.cur];
        if (!grp) return null;
        return { file: (grp.imgs[st.img] || grp.imgs[0]).split('?')[0],
                 cap: (grp.caps && grp.caps[st.img]) || grp.cap };
      }
      function swipeHere(dx, dy){
        if (st.locked) return;
        if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy) * 1.3) return;
        step(dx < 0 ? 1 : -1);
      }
      /* 每页把自己的画框回调登记到全局表，stage 的手势器按下时按激活页取用 */
      (window.__sxFrameCbs || (window.__sxFrameCbs = {}))[key] = { inFrame: inFrame, open: openHere, swipe: swipeHere, snap: snapHere };
      if (!window.__sxGestureBound){
        window.__sxGestureBound = true;
        var STAGE = $('stage');
        var gs = { x: 0, y: 0, t: 0, on: false, moved: false, pid: null, f: null, lock: null };
        var lastZoneOpen = 0;
        var lastSwipeAt = 0;   /* 翻页/滑动后 600ms 内不响应 click，避免翻页结束自动弹大图 */
        function pick(x, y){
          var cbs = window.__sxFrameCbs || {};
          for (var k in cbs){
            if (cbs[k] && cbs[k].inFrame(x, y)) return cbs[k];
          }
          return null;
        }
        function isControlTarget(t){
          if (!t) return false;
          if (t.closest){
            if (t.closest('.car-arrow,.car-dot,.car-cap,.car-idx,.car-badge,.tbar,.back')) return true;
          }
          var el = t.nodeType === 1 ? t : t.parentElement;
          while (el && el !== STAGE){
            if (el.classList && (el.classList.contains('car-arrow') || el.classList.contains('car-dot') ||
                el.classList.contains('car-cap') || el.classList.contains('car-idx') || el.classList.contains('car-badge'))) return true;
            el = el.parentElement;
          }
          return false;
        }
        function gDown(x, y, target){
          if (isControlTarget(target)) return;
          if (Date.now() - (window.__sxLastGo || 0) < 1200) return;
          /* 进入新页时 page 尚未激活则取不到回调 */
          var f = pick(x, y); if (!f) return;
          gs.x = x; gs.y = y; gs.t = Date.now(); gs.on = true; gs.moved = false; gs.f = f;
          /* 按下即锁住当前显示的图：避免手指抬起前自动轮播把画面切走，导致打开的不是用户点的那张 */
          try { gs.lock = f.snap ? f.snap() : null; } catch(err){ gs.lock = null; }
        }
        function gMove(x, y){
          if (!gs.on) return;
          if (Math.abs(x - gs.x) > 12 || Math.abs(y - gs.y) > 12) gs.moved = true;
        }
        function gUp(x, y){
          if (!gs.on) return; gs.on = false; gs.pid = null;
          var f = gs.f; gs.f = null;
          var lock = gs.lock; gs.lock = null;
          if (!f) return;
          var dx = x - gs.x, dy = y - gs.y;
          if (Math.abs(dx) > 12 || Math.abs(dy) > 12 || Date.now() - gs.t > 700){
            /* 超出短按容差：按滑动手势处理（左右滑切图） */
            lastSwipeAt = Date.now();
            if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.3) f.swipe(dx, dy);
            return;
          }
          try { f.open(lock); } catch(err){ try { f.open(); } catch(err2){} }
          lastZoneOpen = Date.now();
        }
        STAGE.addEventListener('touchstart', function(e){
          if (e.touches.length !== 1) { gs.on = false; return; }
          gDown(e.touches[0].clientX, e.touches[0].clientY, e.target);
        }, { passive: true });
        STAGE.addEventListener('touchmove', function(e){ if (e.touches.length === 1) gMove(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
        STAGE.addEventListener('touchend', function(e){
          if (e.changedTouches && e.changedTouches[0]) gUp(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
        }, { passive: true });
        STAGE.addEventListener('touchcancel', function(){ gs.on = false; }, { passive: true });
        /* 部分微信/定制浏览器会吞掉 touchend：用 click 兜底；600ms 内 touch 已处理则不重复 */
        STAGE.addEventListener('click', function(e){
          if (Date.now() - lastZoneOpen < 600) return;
          if (Date.now() - lastSwipeAt < 600) return;   /* 刚发生滑动/翻页，补发的 click 不算点击 */
          if (Date.now() - (window.__sxLastGo || 0) < 1200) return;   /* 刚切页（点章节/箭头）补发的 click，避免自动弹大图 */
          if (window.isZoomOpen && window.isZoomOpen()) return;
          var f = pick(e.clientX, e.clientY);
          if (!f) return;
          if (isControlTarget(e.target)) return;
          lastZoneOpen = Date.now();
          f.open();
        }, { passive: true });
        /* 桌面：PointerEvent 或 mouse 兜底 */
        if (window.PointerEvent){
          STAGE.addEventListener('pointerdown', function(e){
            if (e.pointerType !== 'mouse' || e.button !== 0) return;
            gs.pid = e.pointerId; gDown(e.clientX, e.clientY, e.target);
          }, { passive: true });
          STAGE.addEventListener('pointermove', function(e){ if (e.pointerId === gs.pid) gMove(e.clientX, e.clientY); }, { passive: true });
          STAGE.addEventListener('pointerup', function(e){ if (e.pointerId === gs.pid) gUp(e.clientX, e.clientY); }, { passive: true });
        } else {
          STAGE.addEventListener('mousedown', function(e){ if (e.button === 0) gDown(e.clientX, e.clientY, e.target); }, { passive: true });
          STAGE.addEventListener('mouseup', function(e){ gUp(e.clientX, e.clientY); }, { passive: true });
        }
      }

      return { key: key, cfg: cfg, n: n, show: show, go: go, enter: enter, leave: leave, lock: lock,
        startLoop: startLoop, pause: pause, resume: resume, step: step, warm: warm,
        cur: function(){ return st.cur; }, isLocked: function(){ return st.locked; } };
    }
    CAR.p3 = build('p3', {
      onUserGroup: function(g){ TL.p3.sync(g); TL.p3.setHint(D.TIMELINES.p3.nodes[g].d); }
    });
    CAR.p4 = build('p4', {
      onUserGroup: function(g){ TL.p4.sync(g); TL.p4.setHint(D.TIMELINES.p4.nodes[g].d); }
    });
    CAR.p5 = build('p5', {
      onUserGroup: function(g){ TL.p5.sync(g); TL.p5.setHint(D.TIMELINES.p5.nodes[g].d); }
    });
    CAR.p6 = build('p6', {
      onShow: function(g){ if (g !== curProd) paintProd(g); }
    });
    CAR.p7 = build('p7', {
      onUserGroup: function(g){ TL.p7.sync(g); TL.p7.setHint(D.TIMELINES.p7.nodes[g].d); }
    });
    CAR.p8 = build('p8', {});
    window.CAR = CAR;
    window.__carPause = function(){ var c = CAR['p' + cur]; if (c) c.pause(); };
    window.__carResume = function(){ var c = CAR['p' + cur]; if (c) c.resume(); };
  })();

  /* ---------- P6 产品切换（与轮播同索引） ---------- */
  var curProd = 0;
  var prodDescTimer = null;
  (function(){
    var tabs = $('prodTabs');
    var html = '';
    for (var i = 0; i < D.PRODUCTS.length; i++){
      html += '<button class="prod-tab" type="button" data-i="' + i + '" title="' + D.PRODUCTS[i].tag + '">' + D.PRODUCTS[i].n + '</button>';
    }
    tabs.innerHTML = html;
    tabs.addEventListener('click', function(e){
      var b = e.target.closest ? e.target.closest('.prod-tab') : null;
      if (!b) return;
      setProd(+b.getAttribute('data-i'), true);
    });
  })();
  function paintProd(i){
    curProd = i;
    var tabs = $('prodTabs').querySelectorAll('.prod-tab');
    for (var k = 0; k < tabs.length; k++) tabs[k].classList.toggle('on', k === i);
    var desc = $('prodDesc');
    desc.classList.add('fade');
    if (prodDescTimer) clearTimeout(prodDescTimer);
    prodDescTimer = setTimeout(function(){
      prodDescTimer = null;
      desc.textContent = D.PRODUCTS[curProd].d;
      desc.classList.remove('fade');
    }, 120);
  }
  function setProd(i, byUser){
    i = ((i % D.PRODUCTS.length) + D.PRODUCTS.length) % D.PRODUCTS.length;
    paintProd(i);
    if (window.CAR) CAR.p6.go(i, { user: !!byUser });
  }

  /* ---------- P4 酒精灯注记 ---------- */
  function toggleLamp(){
    var p = $('p4');
    p.classList.toggle('note-on');
    if (p.classList.contains('note-on')){
      $('lampTip').classList.add('off');
      $('lampHit').classList.remove('flash');
      void $('lampHit').offsetWidth;
      $('lampHit').classList.add('flash');
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) {} }
    }
  }
  window.toggleLamp = toggleLamp;
  $('lampHit').addEventListener('animationend', function(){ $('lampHit').classList.remove('flash'); });

  /* ---------- P7 岁月尘埃 ---------- */
  var p7Ready = false, dustState = { cells: null, cleared: false };
  (function(){
    var cv = $('dustP7'), ctx = cv.getContext('2d');
    var LW = 650, LH = 560, GX = 8, GY = 14;
    cv.width = LW; cv.height = LH;
    function drawDust(){
      dustState.cleared = false; p7Ready = false;
      cv.classList.remove('done');
      cv.style.pointerEvents = 'auto';
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, LW, LH);
      var lg = ctx.createLinearGradient(0, 0, LW, LH);
      lg.addColorStop(0, 'rgba(206,186,150,.88)');
      lg.addColorStop(0.5, 'rgba(190,168,132,.84)');
      lg.addColorStop(1, 'rgba(172,150,116,.9)');
      ctx.fillStyle = lg; ctx.fillRect(0, 0, LW, LH);
      // 尘埃斑驳
      for (var i = 0; i < 180; i++){
        var x = Math.random() * LW, y = Math.random() * LH, r = 8 + Math.random() * 38;
        var rg = ctx.createRadialGradient(x, y, 0, x, y, r);
        var bright = Math.random() > .45;
        rg.addColorStop(0, bright ? 'rgba(244,232,208,.16)' : 'rgba(106,84,58,.12)');
        rg.addColorStop(1, 'rgba(200,180,145,0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
      }
      for (var j = 0; j < 120; j++){
        ctx.fillStyle = 'rgba(248,238,216,' + (0.2 + Math.random() * 0.35).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(Math.random() * LW, Math.random() * LH, Math.random() * 2.4 + .6, 0, 6.283); ctx.fill();
      }
      // 网格
      ctx.strokeStyle = 'rgba(120,94,62,.10)'; ctx.lineWidth = 1;
      for (var gx = 1; gx < GX; gx++){ ctx.beginPath(); ctx.moveTo(gx * LW / GX, 0); ctx.lineTo(gx * LW / GX, LH); ctx.stroke(); }
      for (var gy = 1; gy < GY; gy++){ ctx.beginPath(); ctx.moveTo(0, gy * LH / GY); ctx.lineTo(LW, gy * LH / GY); ctx.stroke(); }
      // 中央提示
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 34px "KaiTi","STKaiti",serif';
      ctx.fillStyle = 'rgba(86,58,36,.6)';
      ctx.fillText('岁月尘埃 · 拖动擦净', LW / 2, LH / 2 - 16);
      ctx.font = '24px "KaiTi","STKaiti",serif';
      ctx.fillStyle = 'rgba(86,58,36,.45)';
      ctx.fillText('九十二年校名沿革藏在尘埃之下', LW / 2, LH / 2 + 32);
      ctx.restore();
      dustState.cells = [];
      for (var k = 0; k < GX * GY; k++) dustState.cells.push(false);
    }
    function eraseAt(cx, cy){
      if (dustState.cleared) return;
      var r = cv.getBoundingClientRect();
      var x = (cx - r.left) / r.width * LW, y = (cy - r.top) / r.height * LH;
      if (x < -30 || y < -30 || x > LW + 30 || y > LH + 30) return;
      ctx.globalCompositeOperation = 'destination-out';
      var br = 48;
      var g = ctx.createRadialGradient(x, y, br * 0.25, x, y, br);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.72, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, br, 0, 6.283); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      var cw = LW / GX, ch = LH / GY, any = false;
      for (var gy = 0; gy < GY; gy++){
        for (var gx = 0; gx < GX; gx++){
          var idx = gy * GX + gx;
          if (dustState.cells[idx]) continue;
          var dx = (gx + .5) * cw - x, dy = (gy + .5) * ch - y;
          if (dx * dx + dy * dy < br * br * 1.05){ dustState.cells[idx] = true; any = true; }
        }
      }
      if (!any) return;
      var cnt = 0;
      for (var i = 0; i < dustState.cells.length; i++) if (dustState.cells[i]) cnt++;
      if (cnt / dustState.cells.length > 0.55){
        dustState.cleared = true;
        cv.classList.add('done');
        TL.p7.setHint(D.TIMELINES.p7.readyHint);
        setTimeout(function(){
          if (!dustState.cleared) return;
          if (!document.getElementById('p7').classList.contains('active')) return;
          cv.style.pointerEvents = 'none';
          p7Ready = true;
          TL.p7.lock(false);
          if (window.CAR) CAR.p7.lock(false);
          if (reduceMotion){ TL.p7.sync(0); if (window.CAR) CAR.p7.show(0, 0, false); }
          else TL.p7.play();
        }, 900);
      }
    }
    function bindDrag(el, onStart, onMove, onEnd){
      var active = false, last = null;
      function pt(e){
        var t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
        return { x: t.clientX, y: t.clientY };
      }
      el.addEventListener('touchstart', function(e){ active = true; var p = pt(e); last = p; onStart(p.x, p.y); }, { passive: true });
      el.addEventListener('touchmove', function(e){
        if (!active) return; if (e.cancelable) e.preventDefault();
        var p = pt(e); onMove(p.x, p.y);
      }, { passive: false });
      el.addEventListener('touchend', function(){ active = false; onEnd && onEnd(); }, { passive: true });
      el.addEventListener('touchcancel', function(){ active = false; onEnd && onEnd(); }, { passive: true });
      el.addEventListener('mousedown', function(e){ active = true; last = { x: e.clientX, y: e.clientY }; onStart(e.clientX, e.clientY); });
      window.addEventListener('mousemove', function(e){ if (active) onMove(e.clientX, e.clientY); });
      window.addEventListener('mouseup', function(){ if (active){ active = false; onEnd && onEnd(); } });
    }
    bindDrag(cv, eraseAt, eraseAt, function(){});
    window.__redrawDust = drawDust;
    drawDust();
  })();

  /* ---------- P8 印章 ---------- */
  function pulseSeal(){
    var seal = $('seal');
    seal.classList.remove('stamped'); void seal.offsetWidth;
    $('sealTxt').textContent = '轻触盖印';
    TL.p8.setHint('轻触印章 · 点亮七年成绩');
  }
  (function(){
    var seal = $('seal'), sealTxt = $('sealTxt');
    var sx = 0, sy = 0, moved = false;
    seal.addEventListener('touchstart', function(e){
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; moved = false;
    }, { passive: true });
    seal.addEventListener('touchmove', function(e){
      var t = e.touches[0]; if (!t) return;
      if (Math.abs(t.clientX - sx) > 14 || Math.abs(t.clientY - sy) > 14) moved = true;
    }, { passive: true });
    seal.addEventListener('click', function(){
      if (moved){ moved = false; return; }
      seal.classList.remove('stamped'); void seal.offsetWidth;
      seal.classList.add('stamped');
      seal.setAttribute('aria-label', '已盖上强国印记印章');
      sealTxt.textContent = '已盖印';
      $('p8').classList.add('sealed');
      TL.p8.lock(false);
      TL.p8.play();
      if (navigator.vibrate) { try { navigator.vibrate(18); } catch (e) {} }
    });
  })();

  /* ---------- P9 数据跳数 ---------- */
  var statToken = 0;
  function animateStats(){
    statToken++;
    var token = statToken;
    var btns = document.querySelectorAll('.endStat');
    Array.prototype.forEach.call(btns, function(btn){
      var b = btn.querySelector('b');
      var target = +b.getAttribute('data-count');
      var pre = b.getAttribute('data-prefix') || '', suf = b.getAttribute('data-suffix') || '';
      var finalText = btn.getAttribute('data-final');
      var start = null, dur = 900;
      function tick(now){
        if (token !== statToken) return;
        if (start === null) start = now;
        var p = Math.min(1, (now - start) / dur);
        var e = 1 - Math.pow(1 - p, 3);
        b.textContent = pre + Math.round(target * e) + suf;
        if (p < 1) requestAnimationFrame(tick);
        else b.textContent = finalText;
      }
      b.textContent = pre + '0' + suf;
      requestAnimationFrame(tick);
    });
  }
  function replayP9(){
    TL.p9.lock(false);
    TL.p9.play();
    animateStats();
  }
  Array.prototype.forEach.call(document.querySelectorAll('.endStat'), function(btn){
    btn.addEventListener('click', function(){
      var t = +btn.getAttribute('data-target');
      if (t) go(t);
    });
  });

  /* ---------- 史实弹窗 ---------- */
  function protectNums(txt){
    return txt.replace(/(\d[\d.]*[年月日里万人余米]*)/g, function(m){ return '<span class="num">' + m + '</span>'; });
  }
  function openPop(id){
    var p = D.POPUPS[id];
    if (!p) return;
    $('cardHead').textContent = p.t;
    $('cardTxt').innerHTML = protectNums(p.b);
    $('modal').classList.add('on');
    if (window.__carPause) window.__carPause();   // 弹层打开：暂停轮播计时
  }
  function closePop(){
    var wasOpen = $('modal').classList.contains('on');
    $('modal').classList.remove('on');
    if (wasOpen && window.__carResume) window.__carResume();   // 关闭后从当前图恢复
  }
  window.openPop = openPop;
  window.closePop = closePop;
  $('modal').addEventListener('click', function(e){ if (e.target === this) closePop(); });
  $('closeBtn').addEventListener('click', closePop);
  (function(){
    var modal = $('modal'), card = $('card'), sy = null;
    modal.addEventListener('touchstart', function(e){
      if (e.touches.length !== 1) return;
      sy = e.touches[0].clientY;
      card.classList.add('dragging'); card.style.transform = '';
    }, { passive: true });
    modal.addEventListener('touchmove', function(e){
      if (sy === null) return;
      var dy = e.touches[0].clientY - sy;
      if (dy > 0) card.style.transform = 'translateY(' + dy + 'px) scale(' + (1 - Math.min(.08, dy / 1400)).toFixed(3) + ')';
    }, { passive: true });
    modal.addEventListener('touchend', function(e){
      if (sy === null) return;
      var dy = e.changedTouches[0].clientY - sy;
      sy = null; card.classList.remove('dragging'); card.style.transform = '';
      if (dy > 90) closePop();
    }, { passive: true });
  })();

  /* ---------- 点图放大查看（高清裁切版，按需加载） ---------- */
  (function(){
    var zoom = $('zoom');
    if (!zoom) return;
    var zimg = zoom.querySelector('img'), zcap = zoom.querySelector('.zoom-cap'), zclose = zoom.querySelector('.zoom-close');
    var sc = 1, tx = 0, ty = 0, open = false, lastTap = 0, openedAt = 0;
    var drag = null, pinch = null;
    function setT(){ zimg.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + sc + ')'; }
    function resetZoom(){ sc = 1; tx = 0; ty = 0; setT(); }
    function dist(t){ return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }
    function openZoom(file, cap){
      if (!file) return;
      open = true;
      openedAt = Date.now();
      var name = file.replace(/\?.*$/, '').split('/').pop();
      zimg.src = 'assets/img/slides/orig/' + name + '?v=20261225e';
      zimg.alt = cap || '';
      zcap.textContent = cap || '';
      zcap.style.display = cap ? '' : 'none';
      resetZoom();
      zoom.classList.add('on');
      zoom.setAttribute('aria-hidden', 'false');
      if (window.__carPause) window.__carPause();   // 看大图时暂停轮播计时
    }
    function closeZoom(){
      if (!open) return;
      open = false;
      zoom.classList.remove('on');
      zoom.setAttribute('aria-hidden', 'true');
      zimg.removeAttribute('src');
      resetZoom();
      if (window.__carResume) window.__carResume();
    }
    zoom.addEventListener('click', function(e){
      /* 打开后 500ms 内不关闭：浏览器会为同一次轻点补发 click，落在刚打开的 #zoom 上会立即关掉 */
      if (Date.now() - openedAt < 500) return;
      if (e.target === zoom || e.target === zclose || e.target.closest('.zoom-close')) closeZoom();
    });
    /* 触屏兜底：不依赖浏览器补发 click（部分 Android/微信点击 #zoom 空白不产生 click，导致关不掉） */
    zoom.addEventListener('touchstart', function(e){
      if (!open) return;
      if (Date.now() - openedAt < 300) return;
      var t = e.target;
      if (t === zimg) return;                       // 点在图片上：留给缩放/双击/拖动逻辑
      var tt = e.touches && e.touches[0];
      if (!tt) return;
      zoom.__tapStart = { x: tt.clientX, y: tt.clientY, t: Date.now() };
    }, { passive: true });
    zoom.addEventListener('touchend', function(e){
      if (!open || !zoom.__tapStart) return;
      var s = zoom.__tapStart; zoom.__tapStart = null;
      var tt = e.changedTouches && e.changedTouches[0];
      if (!tt) return;
      if (Math.abs(tt.clientX - s.x) > 12 || Math.abs(tt.clientY - s.y) > 12) return;
      if (Date.now() - s.t > 500) return;
      var t = e.target;
      if (t === zoom || (t.closest && t.closest('.zoom-close'))) closeZoom();
    }, { passive: true });
    zimg.addEventListener('error', function(){
      if (!open) return;
      zcap.textContent = '（高清图加载中，请稍候或重试）';
      zcap.style.display = '';
    });
    zimg.addEventListener('touchstart', function(e){
      drag = null; pinch = null;
      if (e.touches.length === 2){
        pinch = { d: dist(e.touches), sc: sc, x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
          y: (e.touches[0].clientY + e.touches[1].clientY) / 2 };
      } else if (e.touches.length === 1){
        drag = { x: e.touches[0].clientX, y: e.touches[0].clientY, tx: tx, ty: ty, moved: false };
      }
    }, { passive: true });
    zimg.addEventListener('touchmove', function(e){
      if (e.cancelable) e.preventDefault();
      if (pinch && e.touches.length === 2){
        var d = dist(e.touches);
        if (pinch.d > 0){
          var ns = Math.min(6, Math.max(1, pinch.sc * d / pinch.d));
          var k = ns / sc;
          tx = pinch.x - (pinch.x - tx) * k + (e.touches[0].clientX + e.touches[1].clientX) / 2 - pinch.x;
          ty = pinch.y - (pinch.y - ty) * k + (e.touches[0].clientY + e.touches[1].clientY) / 2 - pinch.y;
          sc = ns;
          setT();
        }
        return;
      }
      if (drag && e.touches.length === 1 && sc > 1){
        var nx = drag.tx + (e.touches[0].clientX - drag.x);
        var ny = drag.ty + (e.touches[0].clientY - drag.y);
        if (Math.abs(e.touches[0].clientX - drag.x) > 8 || Math.abs(e.touches[0].clientY - drag.y) > 8) drag.moved = true;
        tx = nx; ty = ny;
        setT();
      }
    }, { passive: false });
    zimg.addEventListener('touchend', function(e){
      if (e.touches.length === 0){
        if (e.changedTouches[0] && drag && !drag.moved){
          var now = Date.now();
          if (now - lastTap < 300){
            if (sc > 1) resetZoom();
            else { sc = 2.2; tx = 0; ty = -60; setT(); }
            lastTap = 0;
          } else lastTap = now;
        }
        drag = null; pinch = null;
      } else if (e.touches.length === 1){
        pinch = null;
        drag = { x: e.touches[0].clientX, y: e.touches[0].clientY, tx: tx, ty: ty, moved: true };
      }
    }, { passive: true });
    zimg.addEventListener('dblclick', function(){
      if (sc > 1) resetZoom();
      else { sc = 2.2; tx = 0; ty = -60; setT(); }
    });
    zimg.addEventListener('wheel', function(e){
      e.preventDefault();
      sc = Math.min(6, Math.max(1, sc + (e.deltaY < 0 ? 0.18 : -0.18)));
      if (sc === 1){ tx = 0; ty = 0; }
      setT();
    }, { passive: false });
    window.openZoom = openZoom;
    window.closeZoom = closeZoom;
    window.isZoomOpen = function(){ return open; };
  })();

  /* ---------- 页面切换与逐页激活 ---------- */
  var cur = 1;
  function deactivate(n){
    var c = CAR['p' + n]; if (c) c.leave();
    [TL.p3, TL.p4, TL.p5, TL.p7, TL.p8, TL.p9].forEach(function(t){ t.reset(); });
    stopDust(); clearDust();
  }
  function activate(n){
    if (n === 1){
      // 封面动画由 CSS 控制
    } else if (n === 2){
      // 目录静态
    } else if (n === 3){
      $('hintP3').innerHTML = '<span>' + D.TIMELINES.p3.hint + '</span>';
      CAR.p3.enter();
      if (reduceMotion) TL.p3.sync(0); else TL.p3.play();
    } else if (n === 4){
      $('p4').classList.remove('note-on');
      $('lampTip').classList.remove('off');
      $('hintP4').innerHTML = '<span>' + D.TIMELINES.p4.hint + '</span>';
      CAR.p4.enter();
      if (reduceMotion) TL.p4.sync(0); else TL.p4.play();
    } else if (n === 5){
      $('hintP5').innerHTML = '<span>' + D.TIMELINES.p5.hint + '</span>';
      CAR.p5.enter();
      if (reduceMotion) TL.p5.sync(0); else TL.p5.play();
    } else if (n === 6){
      CAR.p6.enter();
      paintProd(0);
      if (prodDescTimer){ clearTimeout(prodDescTimer); prodDescTimer = null; }
      $('prodDesc').textContent = D.PRODUCTS[0].d;
      $('prodDesc').classList.remove('fade');
      if (!reduceMotion) CAR.p6.startLoop();
    } else if (n === 7){
      p7Ready = false;
      TL.p7.lock(true);
      CAR.p7.enter();
      TL.p7.setHint(D.TIMELINES.p7.hint);
      if (window.__redrawDust) window.__redrawDust();
    } else if (n === 8){
      $('seal').classList.remove('stamped');
      $('seal').setAttribute('aria-label', '轻触盖上强国印记印章');
      $('sealTxt').textContent = '轻触盖印';
      $('p8').classList.remove('sealed');
      TL.p8.lock(true);
      CAR.p8.enter();
      TL.p8.setHint('轻触印章 · 点亮七年成绩');
    } else if (n === 9){
      replayP9();
    }
    /* 翻页过渡结束后再启动粒子，把 rAF 让给页面切换动画 */
    setTimeout(function(){ if (cur === n) startDust(); }, 420);
  }
  function go(n){
    if (window.__plLock || n < 1 || n > 9 || n === cur) return;
    window.__sxLastGo = Date.now();   /* 切页时间：600ms 内不响应点图短按/兜底 click，避免进页自动弹图 */
    loadPage(n);
    if (window.closePop) closePop();
    if (window.closeRoute) closeRoute();
    deactivate(cur);
    $('p' + cur).classList.remove('active');
    $('p' + n).classList.add('active');
    cur = n;
    activate(n);
    retryBrokenImgs($('p' + n));
    warmPage(n);
  }
  window.go = go;
  window.showRoute = function(key){
    if (window.__showRoute) window.__showRoute(key);
  };

  /* ---------- 键盘 ---------- */
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape'){
      if (window.isZoomOpen && window.isZoomOpen()){ window.closeZoom(); return; }
      if ($('modal').classList.contains('on')) { closePop(); return; }
      return;
    }
    if (window.isZoomOpen && window.isZoomOpen()) return;
    if ($('modal').classList.contains('on') || $('atlas').classList.contains('on') || (window.isRouteOpen && window.isRouteOpen())) return;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowRight') && cur < 9) go(cur + 1);
    if ((e.key === 'ArrowUp' || e.key === 'ArrowLeft') && cur > 1) go(cur - 1);
  });

  /* ---------- 触摸上下滑翻页 ---------- */
  var g = { active: false, x: 0, y: 0 };
  stage.addEventListener('touchstart', function(e){
    if (window.__plLock || (window.isZoomOpen && window.isZoomOpen()) || e.touches.length !== 1 || $('modal').classList.contains('on') || $('atlas').classList.contains('on') ||
        (window.isRouteOpen && window.isRouteOpen()) || (e.target.closest && e.target.closest('.grab'))){
      g.active = false; return;
    }
    g.active = true; g.x = e.touches[0].clientX; g.y = e.touches[0].clientY;
  }, { passive: true });
  stage.addEventListener('touchmove', function(e){
    if (!g.active || e.touches.length !== 1) return;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  stage.addEventListener('touchend', function(e){
    if (!g.active) return;
    g.active = false;
    if ($('modal').classList.contains('on')) return;
    if (Math.abs(e.changedTouches[0].clientX - g.x) > Math.abs(e.changedTouches[0].clientY - g.y) * 1.3) return;
    handleSwipe(e.changedTouches[0].clientX - g.x, e.changedTouches[0].clientY - g.y);
  }, { passive: true });
  stage.addEventListener('touchcancel', function(){ g.active = false; }, { passive: true });
  function handleSwipe(dx, dy){
    if ((window.isZoomOpen && window.isZoomOpen()) || $('atlas').classList.contains('on') || (window.isRouteOpen && window.isRouteOpen())) return;
    var adx = Math.abs(dx), ady = Math.abs(dy);
    /* 画框内起手：横向滑动交给画框手势器（左右切图）；纵向仍允许翻页 */
    if (window.__sxFrameCbs && adx > ady * 0.75){
      var ap = document.querySelector('.page.active');
      if (ap && window.__sxFrameCbs[ap.id] && window.__sxFrameCbs[ap.id].inFrame(g.x, g.y)) return;
    }
    if (ady < 64 || adx > ady * 0.75) return;
    if (cur === 7 && !p7Ready) return;   // 尘埃擦净后才放行翻页
    if (dy < 0) { if (cur < 9) go(cur + 1); }
    else { if (cur > 1) go(cur - 1); }
  }

  /* ---------- 氛围粒子 ---------- */
  /* 粒子层是虚焦光点，用 250×445 的低分辨率画布再拉伸，减少重绘像素。
     粒子只在页面静止且页面可见时跑；翻页/切后台/打开 3D 沙盘时停掉 rAF，不再让一个 60fps 循环常驻 */
  var dust = $('dust'), dctx = dust.getContext('2d');
  var DW = 250, DH = 445;
  dust.width = DW; dust.height = DH;
  var parts = [], dustRaf = 0, dustLast = 0, dustT = 0;
  function initParts(){
    parts = [];
    for (var i = 0; i < 14; i++){
      parts.push({ x: Math.random() * DW, y: Math.random() * DH, r: 0.55 + Math.random() * 1.05,
        sp: 0.12 + Math.random() * 0.24, ph: Math.random() * 6.283, a: 0.18 + Math.random() * 0.34 });
    }
  }
  function dustFrame(now){
    dustRaf = 0;
    if (reduceMotion || document.hidden || $('atlas').classList.contains('on')) return;
    /* 30fps 足够：粒子是缓慢上浮的虚焦光点 */
    if (now - dustLast < 33){ dustRaf = requestAnimationFrame(dustFrame); return; }
    var dt = Math.min(0.05, (now - dustLast) / 1000); dustLast = now; dustT += dt;
    dctx.clearRect(0, 0, DW, DH);
    for (var i = 0; i < parts.length; i++){
      var p = parts[i];
      p.y -= p.sp * dt * 14; p.x += (Math.sin(dustT * 0.7 + p.ph) * 0.28 + 0.03) * dt * 30;
      if (p.y < -6) { p.y = DH + 6; p.x = Math.random() * DW; }
      if (p.x > DW + 6) p.x = -6;
      var fl = 0.55 + 0.45 * Math.sin(dustT * 2.4 + p.ph);
      dctx.fillStyle = 'rgba(255,' + (190 + Math.round(35 * fl)) + ',130,' + (p.a * fl).toFixed(2) + ')';
      dctx.beginPath(); dctx.arc(p.x, p.y, p.r, 0, 6.283); dctx.fill();
    }
    dustRaf = requestAnimationFrame(dustFrame);
  }
  function startDust(){
    if (reduceMotion || dustRaf || document.hidden || $('atlas').classList.contains('on')) return;
    if (!parts.length) initParts();
    dustLast = performance.now();
    dustRaf = requestAnimationFrame(dustFrame);
  }
  function stopDust(){
    if (dustRaf){ cancelAnimationFrame(dustRaf); dustRaf = 0; }
  }
  /* 切到别的页面/后台时先把画布清空，避免残留一帧旧页面的粒子叠到新页面上 */
  function clearDust(){ if (dctx) dctx.clearRect(0, 0, DW, DH); }
  window.__dustStop = function(){ stopDust(); clearDust(); };
  window.__dustStart = function(){ startDust(); };

  /* ---------- 3D 沙盘入口加载进度（与 index.html 的按需加载脚本配合） ---------- */
  var atlasBtn = $('btnAtlas'), atlasLoad = $('atlasLoad'), atlasBar = $('atlasLoadBar'), atlasTxt = $('atlasLoadTxt'), atlasPct = $('atlasLoadPct');
  window.__atlasProgress = function(done, total, label){
    if (atlasLoad && !atlasLoad.classList.contains('on')) atlasLoad.classList.add('on');
    if (atlasBtn) atlasBtn.classList.add('loading');
    var p = total ? Math.max(0, Math.min(100, Math.round(done / total * 100))) : 0;
    if (atlasBar) atlasBar.style.width = p + '%';
    if (atlasPct) atlasPct.textContent = p + '%';
    if (label && atlasTxt) atlasTxt.textContent = label;
  };
  window.__atlasLoadEnd = function(){
    if (atlasLoad) atlasLoad.classList.remove('on');
    if (atlasBtn) atlasBtn.classList.remove('loading');
  };
  window.__atlasLoadFail = function(){
    window.__atlasLoadEnd();
    var p2 = $('p2'); if (p2) p2.classList.add('loaded');
    if (atlasBtn){ atlasBtn.textContent = '3D 沙盘加载失败 · 点击重试'; }
  };

  /* ---------- 背景音乐 ---------- */
  var bgm = $('bgm'), mBtn = $('musicBtn'), mTip = $('musicTip');
  var musicOn = false, userMuted = false;
  try { userMuted = localStorage.getItem('sxh_bgm_off') === '1'; } catch (e) {}
  function syncMusicBtn(){
    mBtn.classList.toggle('playing', musicOn);
    mBtn.classList.toggle('off', !musicOn && userMuted);
    mBtn.setAttribute('aria-pressed', musicOn ? 'true' : 'false');
  }
  function hideMusicTip(){ mTip.classList.add('hide'); }
  function playMusic(){
    if (musicOn) return;
    try {
      var pr = bgm.play();
      if (pr && pr.then){
        pr.then(function(){ musicOn = true; syncMusicBtn(); hideMusicTip(); })
          .catch(function(){ musicOn = false; syncMusicBtn(); });
      } else { musicOn = !bgm.paused; syncMusicBtn(); }
    } catch (e) { musicOn = false; syncMusicBtn(); }
  }
  syncMusicBtn();
  mBtn.addEventListener('click', function(e){
    e.stopPropagation();
    hideMusicTip();
    if (musicOn){
      bgm.pause(); musicOn = false; userMuted = true;
      try { localStorage.setItem('sxh_bgm_off', '1'); } catch (err) {}
    } else {
      userMuted = false;
      try { localStorage.removeItem('sxh_bgm_off'); } catch (err) {}
      playMusic();
    }
    syncMusicBtn();
  });
  stage.addEventListener('pointerdown', function(e){
    if (e.target === mBtn || (mBtn.contains && mBtn.contains(e.target))) return;
    if (!userMuted && !musicOn) playMusic();
    if (musicOn) hideMusicTip();
  }, { passive: true });
  document.addEventListener('visibilitychange', function(){
    if (document.hidden){ if (musicOn) bgm.pause(); if (window.__carPause) window.__carPause(); stopDust(); }
    else {
      if (musicOn){ var pr = bgm.play(); if (pr && pr.catch) pr.catch(function(){}); }
      if (window.__carResume) window.__carResume();
      if (cur) retryBrokenImgs($('p' + cur));
      if (!$('atlas').classList.contains('on')) startDust();
    }
  });
  setTimeout(hideMusicTip, 7000);

  /* ---------- 首屏预加载与 ?p= 预览 ---------- */
  window.addEventListener('load', function(){
    /* 首屏之后空闲时只预热「当前页」的其余图组，不主动去拉后面 7 个节点的照片：
       手机 4G/弱网下那 30 多张图会同时排队抢带宽，越翻越卡。翻到哪页，哪页再按组取图 */
    var idle = window.requestIdleCallback || function(fn){ return setTimeout(fn, 300); };
    idle(function(){ warmPage(cur); }, { timeout: 1200 });
  });
  (function boot(){
    var q = new URLSearchParams(location.search);
    var n = parseInt(q.get('p') || '1', 10);
    if (n > 1 && n <= 9){
      loadPage(n);
      $('p1').classList.remove('active');
      $('p' + n).classList.add('active');
      cur = n;
    }
    activate(cur);
    if (q.get('pop')) openPop(q.get('pop'));
    if (q.get('route') && TL.p3 && q.get('p')){
      var key = 'p' + cur;
      if (window.__showRoute) window.__showRoute(key);
    }
  })();

  /* 开屏加载层：只为加载而出现，就绪立即淡出进入（不设固定时长）。 */
  (function preloadOut(){
    var pl = document.getElementById('preload');
    if (!pl) return;
    var gallery = Array.prototype.slice.call(pl.querySelectorAll('.pl-card img'));
    var tracked = [];
    var cv = document.getElementById('coverImg');
    if (cv) tracked.push(cv);
    for (var k = 0; k < gallery.length; k++) tracked.push(gallery[k]);
    var total = tracked.length, done = 0, finished = false, shown = false;
    var bar = pl.querySelector('.pl-bar i');
    /* 默认隐藏（CSS opacity:0）。只有当加载真的需要等待（150ms 后仍未就绪）才淡入显示相片堆叠（.shown）；
       进度条随真实就绪推进；全部就绪立即淡出进入；秒开/缓存命中时加载层自始至终不显示。 */
    var showTimer = null, fallbackTimer = null;
    function reveal(){
      if (shown || finished) return;
      shown = true;
      pl.classList.add('shown');
    }
    function release(){
      if (finished) return;
      finished = true;
      if (showTimer) clearTimeout(showTimer);
      if (fallbackTimer) clearTimeout(fallbackTimer);
      document.documentElement.classList.remove('boot');
      document.body.classList.remove('boot');
      pl.classList.remove('shown');
      pl.classList.add('off');
      window.__plLock = false;
      setTimeout(function(){ if (pl.parentNode) pl.parentNode.removeChild(pl); }, 420);
    }
    /* 150ms 内没就绪才展示加载层（此时用户已感到等待）；秒开时直接跳过，不闪现 */
    showTimer = setTimeout(reveal, 150);
    /* 兜底：无论图片成功/失败，最长 6s 一定进入，避免永远停在加载层 */
    fallbackTimer = setTimeout(release, 6000);
    function ready(ok){
      if (finished) return;
      done++;
      var ratio = Math.min(1, done / total);
      if (bar) bar.style.transform = 'scaleX(' + ratio + ')';
      if (done >= total) release();
    }
    window.__plLock = true;
    document.addEventListener('keydown', function(e){
      if (window.__plLock){ e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
    function track(img){
      img.style.display = '';
      if (img.complete){
        if (img.naturalWidth > 0) ready(true);
        else { img.style.display = 'none'; ready(false); }
        return;
      }
      img.addEventListener('load', function(){ ready(true); }, { once: true });
      img.addEventListener('error', function(){ img.style.display = 'none'; ready(false); }, { once: true });
    }
    for (var i = 0; i < total; i++) track(tracked[i]);
    function settleGallery(list){
      for (var j = 0; j < list.length; j++){
        if (list[j].complete && list[j].naturalWidth === 0) list[j].style.display = 'none';
      }
    }
    window.addEventListener('load', function(){ settleGallery(gallery); });
  })();
})();
