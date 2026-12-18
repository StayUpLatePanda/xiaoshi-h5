/* 路线图层：P3 序厅寻根 / P4 求学之路 / P5 归国破壁 */
(function(){
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var ROUTES = {
    p3: {
      title: '校史发端 · 四站寻根',
      sub: '1934 — 1958 ｜ 从厂办艺徒班到高等化工教育',
      stops: [
        { date: '1934', name: '永利铔厂厂办校', desc: '范旭东在南京卸甲甸创办永利铔厂，开办艺徒班与工人教育，学校由此发端。' },
        { date: '1936', name: '工人讲堂', desc: '永利铔厂设立工人讲堂，开展技工培训。' },
        { date: '1943', name: '育英部', desc: '增设卸甲甸国民学校与华工补习学校育英部，扩大职工及子弟教育。' },
        { date: '1958', name: '永利化工专科学校', desc: '正式举办高等化工教育，学校办学迈入新阶段。' }
      ],
      note: '示意：按《校史总说明》校名沿革时间轴顺序整理'
    },
    p4: {
      title: '求学之路 · 四站',
      sub: '1890 — 1913 ｜ 从福州农家到清华满分',
      stops: [
        { date: '1890', name: '福州', desc: '侯德榜出生于福建福州一个农家。' },
        { date: '少年', name: '英华书院', desc: '以“挂车攻读”的毅力苦读，后入福州英华书院。' },
        { date: '1911', name: '清华留美预备学堂', desc: '考入清华留美预备学堂，十门功课全部满分。' },
        { date: '1913', name: '赴美留学', desc: '怀揣科学报国之志远渡重洋，赴美留学。' }
      ],
      note: '示意：依据侯德榜生平第一、二、三篇章整理'
    },
    p5: {
      title: '归国破壁 · 五站',
      sub: '1913 — 1941 ｜ 从留学归国到侯氏碱法',
      stops: [
        { date: '1913', name: '赴美', desc: '先后就读麻省理工学院、哥伦比亚大学，获博士学位。' },
        { date: '1921', name: '归国', desc: '应范旭东之聘回国，任永利碱厂总技师。' },
        { date: '1926', name: '夺金', desc: '“红三角”牌纯碱获美国费城万国博览会金质奖章，打破洋碱垄断。' },
        { date: '1934', name: '铔厂', desc: '范旭东在南京卸甲甸创办永利铔厂，侯德榜任厂长兼总工程师，时称“远东第一大厂”。' },
        { date: '1941', name: '侯氏碱法', desc: '抗战西迁四川，在永利川厂发明“侯氏碱法”，被誉为战时科技奇迹。' }
      ],
      note: '示意：依据侯德榜生平第三至六篇章整理'
    }
  };

  var layer, panel, elTitle, elSub, elStops, elStem, elNote, timers = [], curKey = null, open = false;

  function svgEl(tag, attrs, text){
    var el = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) el.setAttribute(k, attrs[k]);
    if (text != null) el.textContent = text;
    return el;
  }

  function ensure(){
    if (layer) return;
    layer = document.getElementById('routeLayer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'routeLayer';
      layer.className = 'rmap';
      layer.setAttribute('aria-hidden', 'true');
      layer.innerHTML =
        '<div class="rmap-back"></div>' +
        '<div class="rmap-panel">' +
          '<div class="rmap-head">' +
            '<div class="rmap-title"></div>' +
            '<div class="rmap-sub"></div>' +
            '<button class="rmap-close" type="button" aria-label="关闭路线">×</button>' +
          '</div>' +
          '<div class="rmap-body">' +
            '<div class="rmap-stem"><i></i></div>' +
            '<div class="rmap-stops"></div>' +
          '</div>' +
          '<div class="rmap-foot">' +
            '<span class="rmap-note"></span>' +
            '<button class="rmap-replay" type="button">▶ 重播路线</button>' +
          '</div>' +
        '</div>';
      document.getElementById('stage').appendChild(layer);
    }
    panel = layer.querySelector('.rmap-panel');
    elTitle = layer.querySelector('.rmap-title');
    elSub = layer.querySelector('.rmap-sub');
    elStops = layer.querySelector('.rmap-stops');
    elStem = layer.querySelector('.rmap-stem i');
    elNote = layer.querySelector('.rmap-note');
    layer.querySelector('.rmap-back').addEventListener('click', closeRoute);
    layer.querySelector('.rmap-close').addEventListener('click', closeRoute);
    layer.querySelector('.rmap-replay').addEventListener('click', function(){ play(); });
  }

  function clearTimers(){
    for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
    timers = [];
  }

  function render(key){
    var def = ROUTES[key];
    elTitle.textContent = def.title;
    elSub.textContent = def.sub;
    elNote.textContent = def.note;
    var html = '';
    for (var i = 0; i < def.stops.length; i++){
      var s = def.stops[i];
      html += '<div class="rmap-stop">' +
        '<div class="rmap-no">' + (i + 1) + '</div>' +
        '<div class="rmap-main">' +
          '<div class="rmap-row"><span class="rmap-date">' + s.date + '</span><span class="rmap-name">' + s.name + '</span></div>' +
          '<div class="rmap-desc">' + s.desc + '</div>' +
        '</div>' +
      '</div>';
    }
    elStops.innerHTML = html;
    elStOpsAdjust(def.stops.length);
    requestAnimationFrame(function(){
      var rows = elStops.querySelectorAll('.rmap-stop');
      var stem = layer.querySelector('.rmap-stem');
      if (rows.length && stem && rows[rows.length - 1].offsetTop){
        var bodyPad = 30;
        stem.style.height = Math.max(80, rows[rows.length - 1].offsetTop + 26 - bodyPad - 28) + 'px';
      }
    });
  }

  function elStOpsAdjust(n){
    elStOpsAdjust.n = n;
    panel.classList.toggle('few', n <= 4);
  }

  function play(){
    clearTimers();
    var rows = elStops.querySelectorAll('.rmap-stop');
    for (var i = 0; i < rows.length; i++) rows[i].classList.remove('on');
    elStem.style.transition = 'none';
    elStem.style.transform = 'scaleY(0)';
    void elStem.offsetWidth;
    elStem.style.transition = 'transform .5s ease';
    for (var j = 0; j < rows.length; j++){
      (function(idx){
        timers.push(setTimeout(function(){
          rows[idx].classList.add('on');
          elStem.style.transform = 'scaleY(' + ((idx + 0.55) / rows.length).toFixed(3) + ')';
          if (idx === rows.length - 1) timers.push(setTimeout(function(){ elStem.style.transform = 'scaleY(1)'; }, 420));
        }, 140 + idx * 420));
      })(j);
    }
  }

  function showRoute(key){
    if (!ROUTES[key]) return;
    ensure();
    curKey = key;
    open = true;
    render(key);
    layer.classList.add('on');
    layer.setAttribute('aria-hidden', 'false');
    if (window.closePop) window.closePop();
    if (window.__carPause) window.__carPause();   // 路线图打开：暂停轮播计时
    play();
  }

  function closeRoute(){
    if (!layer || !open) return;
    open = false;
    clearTimers();
    layer.classList.remove('on');
    layer.setAttribute('aria-hidden', 'true');
    if (window.__carResume) window.__carResume();   // 关闭后从当前图恢复
  }

  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape' && open) closeRoute();
  });

  window.showRoute = showRoute;
  window.__showRoute = showRoute;
  window.closeRoute = closeRoute;
  window.isRouteOpen = function(){ return open; };
})();
