/* 3D 校史时空沙盘（深色中国地形沙盘 · 四路足迹 · 1890—2026）
   自写 three r128 渲染：程序化地形 + 省界/江河 + 发光路线 + 事件光柱/扩散环 + 粒子
   交互：播放/暂停、时间轴、事件卡、大事记抽屉、设置抽屉、镜头跟随/旋转/缩放 */
(function(){
  'use strict';
  var $ = function(id){ return document.getElementById(id); };
  if (!window.THREE) return;

  /* ---------------- 基础工具 ---------------- */
  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, k){ return a + (b - a) * k; }
  function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  /* ---------------- 路线 ---------------- */
  var ROUTES = {
    study:  { id:'study',  name:'求学', label:'求学之路', color:0xF5C542, css:'#F5C542', glow:0xFFE9A8 },
    create: { id:'create', name:'创业', label:'创业之路', color:0xE8402F, css:'#FF6A4D', glow:0xFF8A6A },
    west:   { id:'west',   name:'西迁', label:'西迁之路', color:0xFF9A4D, css:'#FF9A4D', glow:0xFFC38A },
    school: { id:'school', name:'薪火', label:'薪火沿革', color:0x6C9ED6, css:'#6C9ED6', glow:0xA8D0FF }
  };
  var ROUTE_ORDER = ['study','create','west','school'];
  var TYPE_COLOR = { '求学':'#F5C542', '创业':'#FF6A4D', '西迁':'#FF9A4D', '沿革':'#6C9ED6', '成就':'#F5C542', '纪念':'#EDE3CE' };
  var TYPE_ICON = { '求学':'✦', '创业':'◆', '西迁':'➤', '沿革':'▣', '成就':'★', '纪念':'❖' };
  var FILTERS = ['全部','求学','创业','西迁','沿革','成就','纪念'];

  /* ---------------- 校史事件（36 幕） ----------------
     y: 时间轴小数年；ds: 列表短日期；dy: 展示日期；lon/lat: 经纬度；place: 地点；r: 所属路线；t: 类型 */
  var EVENTS = [
    { y:1890.60, ds:'1890', dy:'1890年8月9日', lon:119.30, lat:26.08, place:'福建 · 福州', title:'侯德榜出生于福州', r:'study', t:'求学',
      sum:'1890 年 8 月 9 日，侯德榜出生于福建福州一个农家。少年时以“挂车攻读”的毅力苦读，后入福州英华书院。',
      res:'福州农家走出的少年，后来成为世界制碱权威。', sig:'寒门立志，耕读不辍——这是九十二年后一所化工院校精神谱系的第一笔。' },
    { y:1900.40, ds:'少年', dy:'少年时代', lon:119.36, lat:26.02, place:'福建 · 福州', title:'挂车攻读的少年', r:'study', t:'求学',
      sum:'少年侯德榜常在水车上车水，双肘撑横木、脚踩水轮，一边车水一边读《古文观止》，乡里传为佳话。',
      res:'“挂车攻读”成为校史馆里最动人的少年剪影。', sig:'勤勉自强的种子，日后长成“科学报国”的参天大树。' },
    { y:1903.40, ds:'1903', dy:'1903年', lon:119.32, lat:26.05, place:'福建 · 福州', title:'入福州英华书院', r:'study', t:'求学',
      sum:'1903 年，侯德榜进入福州英华书院求学，系统接受新式教育，打下了扎实的英文与数理基础。',
      res:'英华书院的新式课堂，为他打开了一扇望向世界的窗。', sig:'' },
    { y:1911.50, ds:'1911', dy:'1911年', lon:116.40, lat:39.90, place:'北京 · 清华学堂', title:'清华十科满分', r:'study', t:'成就',
      sum:'1911 年，侯德榜考入清华留美预备学堂，十门功课全部满分，成为轰动一时的“十科全满分的清华学子”。',
      res:'十门功课全部满分，获准公费留美。', sig:'“清华传奇·满分奇迹”——严谨与专注，成为他一生的治学底色。' },
    { y:1913.50, ds:'1913', dy:'1913年', lon:121.47, lat:31.23, place:'上海 · 吴淞口', title:'远渡重洋赴美留学', r:'study', t:'求学',
      sum:'1913 年，侯德榜怀揣科学报国之志自上海启程赴美，先后就读麻省理工学院、哥伦比亚大学，获博士学位。',
      res:'《铁盐鞣革法》论文发表于美国制革化学师协会会刊。', sig:'从清华园到查尔斯河畔，他带着“科学报国”的初心远行。' },
    { y:1921.50, ds:'1921', dy:'1921年', lon:117.68, lat:39.00, place:'河北 · 塘沽', title:'学成归国 · 任永利碱厂总技师', r:'study', t:'创业',
      sum:'1921 年，侯德榜应范旭东之聘回国，出任塘沽永利碱厂总技师，立志打破洋碱垄断。',
      res:'归国破壁，投身中国制碱工业技术攻关。', sig:'把学问带回祖国，把论文写在厂房里。' },
    { y:1926.50, ds:'1926', dy:'1926年', lon:117.66, lat:39.02, place:'河北 · 塘沽', title:'“红三角”纯碱获费城金奖', r:'create', t:'成就',
      sum:'1926 年，“红三角”牌纯碱在美国费城万国博览会上荣获金质奖章，中国纯碱走向世界。',
      res:'红三角夺金，打破洋碱长期垄断。', sig:'一枚金质奖章，为民族工业争回了尊严。' },
    { y:1933.50, ds:'1933', dy:'1933年', lon:117.64, lat:38.98, place:'河北 · 塘沽', title:'《纯碱制造》出版', r:'create', t:'成就',
      sum:'1933 年，侯德榜出版英文专著《纯碱制造》，向世界公开索尔维法制碱的秘密，震动国际化工界。',
      res:'世界首部系统公开制碱技术的专著。', sig:'科学无国界，他把中国人的名字写进世界化工教科书。' },
    { y:1934.15, ds:'1934', dy:'1934年2月24日', lon:118.76, lat:32.21, place:'江苏 · 南京卸甲甸', title:'获批创办永利铔厂（远东第一大厂）', r:'create', t:'创业',
      sum:'1934 年 2 月 24 日，国民政府实业部批准范旭东在南京卸甲甸承办硫酸铔厂，范旭东任总经理，侯德榜任厂长兼总工程师，时称“远东第一大厂”。',
      res:'生产硫酸、硝酸、硫酸铵，奠定中国重化学工业基础。', sig:'酸碱并进，工业筑基——一所厂办校的强国故事由此开篇。' },
    { y:1934.60, ds:'1934', dy:'1934年', lon:118.78, lat:32.22, place:'江苏 · 南京卸甲甸', title:'开办艺徒班 · 学校发端', r:'school', t:'沿革',
      sum:'1934 年，永利铔厂开办艺徒班、开展工人教育，培养自己的技术工人，南京科技职业学院由此发源。',
      res:'厂办校起点：艺徒班与工人教育。', sig:'厂中有校，校在厂中——学校与民族化工同生共长。' },
    { y:1936.50, ds:'1936', dy:'1936年', lon:118.80, lat:32.20, place:'江苏 · 南京卸甲甸', title:'设立工人讲堂', r:'school', t:'沿革',
      sum:'1936 年，永利铔厂设立工人讲堂，系统开展技工培训，厂办教育初具规模。',
      res:'工人讲堂制度化，技工培训走上正轨。', sig:'' },
    { y:1937.60, ds:'1937', dy:'1937年', lon:118.74, lat:32.19, place:'江苏 · 南京', title:'硝烟骤起 · 人员设备西迁入川', r:'west', t:'西迁',
      sum:'全面抗战爆发后，永利铔厂拒绝与日军合作，被迫拆运部分关键设备与资料，组织人员溯江西迁入川。',
      res:'抗战期间拒绝与日寇合作，保护民族工业火种。', sig:'“科技报国·烽火创新”——山河破碎，工学弦歌不绝。' },
    { y:1938.08, ds:'1938', dy:'1938年', lon:103.77, lat:29.42, place:'四川 · 犍为五通桥（今乐山）', title:'永利川厂落户犍为五通桥', r:'west', t:'西迁',
      sum:'1938 年初，永利川厂定址四川犍为五通桥（今乐山市五通桥区）老龙坝，在极其艰苦的条件下坚持生产与科研。',
      res:'川南小镇建起战时化工基地。', sig:'从扬子江到岷江，化工的火种在巴蜀大地重新燃起。' },
    { y:1941.20, ds:'1941', dy:'1941年', lon:103.80, lat:29.45, place:'四川 · 犍为五通桥（今乐山）', title:'发明“侯氏碱法”', r:'west', t:'成就',
      sum:'1941 年，侯德榜在永利川厂发明联合制碱法（侯氏碱法），提高原盐利用率，被国际誉为战时科技奇迹。',
      res:'侯氏碱法被写入多国化工教科书。', sig:'最艰难的岁月，孕育出世界级的科学创造。' },
    { y:1943.50, ds:'1943', dy:'1943年', lon:118.75, lat:32.20, place:'江苏 · 南京卸甲甸', title:'增设育英部', r:'school', t:'沿革',
      sum:'1943 年，增设国民学校与华工补习学校育英部，扩大职工及子弟教育，办学形式更加多样。',
      res:'职工教育、子弟教育并举，厂办校内涵延伸。', sig:'' },
    { y:1948.28, ds:'1948', dy:'1948年4月11日', lon:118.77, lat:32.20, place:'江苏 · 南京', title:'追回被掠设备 · 恢复生产', r:'school', t:'沿革',
      sum:'1947 年 7 月，侯德榜亲赴日本据理力争；1948 年 4 月 11 日，被日军劫走的硝酸设备运抵南京铔厂，随后恢复硝酸生产。',
      res:'全套硝酸设备索回，硝酸装置恢复生产。', sig:'“奠基未来·黎明之光”——从废墟上托起新中国化工的黎明。' },
    { y:1949.50, ds:'1949', dy:'1949年', lon:118.79, lat:32.18, place:'江苏 · 南京', title:'接受委托培训 · 育才迎新', r:'school', t:'沿革',
      sum:'1949 年，学校接受四川永利川厂员工委托培训，并组织职工迎接新中国、恢复生产。',
      res:'委培阶段：为新中国化工建设储备技术力量。', sig:'一所厂办校，与新中国的工业脉搏同频跳动。' },
    { y:1953.50, ds:'1953', dy:'1953年7月1日', lon:116.42, lat:39.92, place:'北京', title:'获新中国第一号发明专利', r:'study', t:'成就',
      sum:'1953 年 7 月 1 日，侯氏制碱法获新中国第一号发明专利证书。',
      res:'新中国第一号发明证书（发字第一号）。', sig:'“我的一切发明都属于祖国。”' },
    { y:1954.50, ds:'1954', dy:'1954年', lon:118.76, lat:32.23, place:'江苏 · 南京', title:'永利宁厂业余学校', r:'school', t:'沿革',
      sum:'1954 年，公私合营永利宁厂业余学校成立，系统开展职工业余文化技术教育。',
      res:'职工业余教育走向常态化、正规化。', sig:'' },
    { y:1955.50, ds:'1955', dy:'1955年', lon:116.38, lat:39.94, place:'北京', title:'当选中国科学院学部委员', r:'study', t:'成就',
      sum:'1955 年，侯德榜当选中国科学院学部委员（院士），参与国家化学工业与科技事业重大决策。',
      res:'从制碱专家到国家化工蓝图的奠基者。', sig:'科学家的担当，是把个人才学汇入国家需要。' },
    { y:1956.18, ds:'1956', dy:'1956年3月7日', lon:116.44, lat:39.88, place:'北京', title:'任化学工业部副部长', r:'study', t:'成就',
      sum:'1956 年 3 月 7 日，周恩来总理签署任命书，任命侯德榜为化学工业部副部长。',
      res:'同时倡议组建北京化工学院，推动化工高等教育布局。', sig:'从实验室到部委，他为新中国化工事业擘画蓝图。' },
    { y:1956.70, ds:'1956', dy:'1956年', lon:118.78, lat:32.24, place:'江苏 · 南京', title:'南化公司工人技术学校', r:'school', t:'沿革',
      sum:'1956 年，南化公司工人技术学校成立，技工教育走向正规化，成为学校发展的重要阶段。',
      res:'正规化技工教育体系确立。', sig:'' },
    { y:1958.50, ds:'1958', dy:'1958年', lon:118.80, lat:32.22, place:'江苏 · 南京', title:'永利化工专科学校成立', r:'school', t:'沿革',
      sum:'1958 年，永利化工专科学校成立，学校正式举办高等化工教育，办学层次实现历史性跨越。',
      res:'正式举办高等化工教育。', sig:'校徽上的“1958”，记录下这所学校迈向高等教育的起点。' },
    { y:1959.50, ds:'1959', dy:'1959年', lon:118.75, lat:32.25, place:'江苏 · 南京', title:'成立南化化工学院', r:'school', t:'沿革',
      sum:'1959 年，在南化公司磷肥厂教育科、永利宁厂教育科及所属工厂学校基础上成立南化化工学院，列入国家批准的高等学校名单。',
      res:'列入国家批准的高等学校名单。', sig:'' },
    { y:1961.50, ds:'1961', dy:'1961年', lon:118.77, lat:32.21, place:'江苏 · 南京', title:'成立南化公司技工学校', r:'school', t:'沿革',
      sum:'1961 年，南化公司技工学校成立，在国民经济调整中坚持办学、涵养师资。',
      res:'技工教育在调整中延续。', sig:'' },
    { y:1965.50, ds:'1965', dy:'1965年', lon:118.82, lat:32.19, place:'江苏 · 南京', title:'化工部南京动力分校', r:'school', t:'沿革',
      sum:'1965 年，学校并入南京动力学校，改为化工部南京动力分校，隶属化学工业部。',
      res:'部属院校时期开启。', sig:'' },
    { y:1966.50, ds:'1966', dy:'1966年', lon:118.79, lat:32.21, place:'江苏 · 南京', title:'更名化工部南京化工学校', r:'school', t:'沿革',
      sum:'1966 年，学校定名化工部南京化工学校，成为化工部直属的化工中等专业学校。',
      res:'化工部直属南京化工学校。', sig:'' },
    { y:1969.50, ds:'1969', dy:'1969年', lon:118.76, lat:32.24, place:'江苏 · 南京', title:'南京化肥厂化工学校', r:'school', t:'沿革',
      sum:'1969 年，学校进入企业办学阶段，更名为南京化肥厂化工学校，在艰难岁月中坚持教学。',
      res:'企业办学，弦歌不辍。', sig:'' },
    { y:1974.20, ds:'1974', dy:'1973—1974年', lon:118.78, lat:32.23, place:'江苏 · 南京', title:'恢复南化公司办学', r:'school', t:'沿革',
      sum:'1973 年 12 月，学校恢复招生并更名南化公司技工学校；1974 年 7 月定名南化公司化工学校，办学秩序逐步恢复。',
      res:'恢复南化公司化工学校。', sig:'' },
    { y:1974.65, ds:'1974', dy:'1974年8月26日', lon:116.40, lat:39.90, place:'北京', title:'侯德榜先生逝世', r:'study', t:'纪念',
      sum:'1974 年 8 月 26 日，侯德榜因白血病和脑溢血在北京逝世。临终前交代将最珍贵的藏书献给国家，并交纳党费 8 万元。',
      res:'斯人已逝，风骨长存：藏书献国，党费八万。', sig:'“我的一切发明都属于祖国。”——这句话，成为学校最宝贵的精神遗产。' },
    { y:1978.50, ds:'1978', dy:'1978年', lon:118.81, lat:32.20, place:'江苏 · 南京', title:'成立南京化工学院南化分院', r:'school', t:'沿革',
      sum:'1978 年初，江苏省在化工学校基础上成立南京化工学院南化分院，开启本科层次办学的探索。',
      res:'本科层次办学探索起步。', sig:'' },
    { y:1983.50, ds:'1983', dy:'1983年', lon:118.77, lat:32.22, place:'江苏 · 南京', title:'更名南京化工学校', r:'school', t:'沿革',
      sum:'1983 年，经省石油化学工业厅批准，学校更名为南京化工学校。1988 年化工部教育司评估获评“优秀”。',
      res:'恢复“南京化工学校”校名，评估获评“优秀”。', sig:'' },
    { y:2001.50, ds:'2001', dy:'2001年', lon:118.79, lat:32.23, place:'江苏 · 南京', title:'升格南京化工职业技术学院', r:'school', t:'沿革',
      sum:'2001 年，学校升格为南京化工职业技术学院，进入高等职业教育发展新阶段。',
      res:'升格为高等职业技术学院。', sig:'从中专到高职，办学层次再次跃升。' },
    { y:2015.13, ds:'2015', dy:'2015年2月16日', lon:118.75, lat:32.22, place:'江苏 · 南京', title:'更名南京科技职业学院', r:'school', t:'沿革',
      sum:'2015 年 2 月 16 日，经江苏省人民政府批准，学校更名为南京科技职业学院，服务绿色发展，办学空间与格局不断拓展。',
      res:'更名为南京科技职业学院，国家示范性（骨干）高职院校。', sig:'校名数易，化工血脉与“科学报国”初心始终未改。' },
    { y:2025.95, ds:'2025', dy:'2025年', lon:118.73, lat:32.20, place:'江苏 · 南京', title:'连续七年综合考核第一等次', r:'school', t:'成就',
      sum:'2019 年至 2025 年，学校连续七年荣获江苏省普通高校综合考核第一等次，多项指标位列全国高职前列。',
      res:'连续七年综合考核第一等次。', sig:'“精益求精、追求卓越”——南京科院精神在新时代开花结果。' },
    { y:2026.60, ds:'2026', dy:'2026年', lon:118.76, lat:32.22, place:'江苏 · 南京', title:'弦歌不辍 · 奋进职业本科', r:'school', t:'纪念',
      sum:'2026 年，南京科技职业学院走过九十二年办学历程。学校秉承“仁爱、求真、笃行、拓新”的校训，朝着特色鲜明的职业本科办学目标迈进。',
      res:'赓续化工血脉，服务绿色发展。', sig:'弦歌不辍，强国印记常新。下一段征程，由今天的我们续写。' }
  ];
  for (var ei = 0; ei < EVENTS.length; ei++) EVENTS[ei].i = ei;
  for (var ri = 0; ri < ROUTE_ORDER.length; ri++){
    var _rid = ROUTE_ORDER[ri];
    ROUTES[_rid].first = 1e9; ROUTES[_rid].last = -1;
    for (var ej = 0; ej < EVENTS.length; ej++) if (EVENTS[ej].r === _rid){
      if (EVENTS[ej].i < ROUTES[_rid].first) ROUTES[_rid].first = EVENTS[ej].i;
      if (EVENTS[ej].i > ROUTES[_rid].last) ROUTES[_rid].last = EVENTS[ej].i;
    }
  }
  var T0 = EVENTS[0].y, T1 = EVENTS[EVENTS.length - 1].y;

  /* 江河示意折线（lon,lat） */
  var RIVERS = [
    [[90.6,33.4],[96.5,33.2],[99.0,29.6],[100.8,26.8],[103.6,28.4],[106.4,29.6],[109.6,30.4],[112.8,30.4],[114.4,30.6],[116.2,29.8],[117.9,30.9],[119.6,31.9],[121.4,31.5]],
    [[96.4,34.9],[100.6,35.3],[102.6,36.2],[104.6,37.3],[106.6,38.7],[108.6,40.7],[110.6,40.2],[111.5,37.9],[110.6,35.2],[112.6,34.7],[114.7,35.3],[116.6,36.6],[118.7,37.5]],
    [[103.8,25.4],[106.8,25.0],[110.2,24.8],[112.6,23.6],[113.4,22.6]]
  ];

  /* ---------------- 状态 ---------------- */
  var state = {
    open:false, inited:false, fallback:false, started:false,
    t:T0, cur:0, playing:false, speed:2.5, cardOpen:false, silent:false,
    scrubbing:false, filter:'全部'
  };
  /* 开始巡礼（silent:false）与静默浏览（silent:true）都按幕自动连续播放，每幕停留时长不同；
     opts.autoPause 仅在设置面板手动勾选时生效（逐幕停驻、需手动点播放） */
  var opts = {
    follow:true, autoPause:false, glow:true, glowStrength:0.85, particle:0.6, terrain:1.0, brightness:1.0,
    layers:{ study:true, create:true, west:true, school:true, names:true, rivers:true, borders:true, preview:false }
  };
  var defaultOpts = JSON.parse(JSON.stringify(opts));

  /* ---------------- UI：HUD / 事件卡 / 时间轴 / 大事记 ---------------- */
  function fmtDate(t){
    return Math.floor(t + 1e-6) + '年';
  }
  function routeProgress(rid){
    var list = ROUTE_EVS[rid];
    if (!list || !list.length || state.cur < list[0]) return 0;
    var y0 = EVENTS[list[0]].y, y1 = EVENTS[list[list.length - 1]].y;
    if (state.t <= y0) return EVENT_FRAC[list[0]] || 0;
    if (state.t >= y1) return EVENT_FRAC[list[list.length - 1]] || 0;
    for (var i = 0; i < list.length - 1; i++){
      var a = EVENTS[list[i]], b = EVENTS[list[i + 1]];
      if (state.t <= b.y){
        var k = clamp((state.t - a.y) / (b.y - a.y || 1), 0, 1);
        return lerp(EVENT_FRAC[list[i]], EVENT_FRAC[list[i + 1]], k);
      }
    }
    return 1;
  }
  function updateHUD(){
    var ev = EVENTS[state.cur];
    var R = ROUTES[ev.r];
    $('sbHudStep').textContent = '第 ' + (state.cur + 1) + ' / ' + EVENTS.length + ' 幕';
    var rt = $('sbHudRoute');
    rt.innerHTML = '<i style="--c:' + TYPE_COLOR[ev.t] + '"></i>' + R.label + ' · ' + ev.t;
    $('sbHudPlace').textContent = ev.place;
    updateHUDTime();
    /* 四路状态 */
    var box = $('sbHudRoutes');
    if (!box.dataset.built){
      var h = '';
      for (var k = 0; k < ROUTE_ORDER.length; k++){
        var id = ROUTE_ORDER[k], r = ROUTES[id];
        h += '<span class="sb-army" data-r="' + id + '" style="--c:' + r.css + '">' + r.name + ' <em style="font-style:normal">未启程</em></span>';
      }
      box.innerHTML = h; box.dataset.built = '1';
    }
    var items = box.children;
    for (var j = 0; j < items.length; j++){
      var id2 = items[j].getAttribute('data-r'), r2 = ROUTES[id2], em = items[j].querySelector('em');
      items[j].classList.remove('moving', 'done');
      var txt;
      if (ev.r === id2 && state.cur >= r2.first){ txt = '行军中'; items[j].classList.add('moving'); }
      else if (state.cur < r2.first){ txt = '未启程'; }
      else if (state.cur >= r2.last){ txt = '已走过'; items[j].classList.add('done'); }
      else { txt = '已启程'; }
      em.textContent = txt;
    }
  }
  var _lastHudDate = '';
  function updateHUDTime(){
    var s = fmtDate(state.t);
    if (s !== _lastHudDate){ _lastHudDate = s; $('sbHudDate').textContent = s; }
  }
  function updateCard(ev){
    if (!ev) ev = EVENTS[state.cur];
    var R = ROUTES[ev.r];
    var tp = $('sbCardType');
    tp.textContent = ev.t;
    tp.style.color = TYPE_COLOR[ev.t];
    tp.style.borderColor = TYPE_COLOR[ev.t];
    tp.style.background = 'transparent';
    var rp = $('sbCardRoute');
    rp.textContent = R.label;
    rp.style.setProperty('--c', R.css);
    $('sbCardTitle').textContent = ev.title;
    $('sbCardDate').textContent = ev.dy;
    $('sbCardPlace').textContent = ev.place;
    $('sbCardSum').textContent = ev.sum;
    $('sbCardNext').style.display = (state.cur >= EVENTS.length - 1) ? 'none' : '';
    var res = $('sbCardRes'), sig = $('sbCardSig');
    if (ev.res){ res.classList.remove('hide'); $('sbCardResTxt').textContent = ev.res; } else res.classList.add('hide');
    if (ev.sig){ sig.classList.remove('hide'); sig.textContent = ev.sig; } else sig.classList.add('hide');
  }
  function showCard(show){
    state.cardOpen = show;
    $('sbCard').classList.toggle('show', show);
    /* 静默浏览收起事件卡后，在卡片位置保留「下一事件」按钮，手机端无需等自动播放 */
    var ch = $('sbChapter');
    if (ch) ch.classList.toggle('on', state.open && state.started && !show && state.cur < EVENTS.length - 1);
  }
  var _lastFrac = -1;
  function renderTimeline(){
    var frac = clamp((state.t - T0) / (T1 - T0), 0, 1);
    var pct = Math.round(frac * 1000) / 10;   // 0.1% 精度，避免每帧写 DOM
    if (pct === _lastFrac) return;
    _lastFrac = pct;
    $('sbFill').style.width = pct + '%';
    $('sbThumb').style.left = pct + '%';
  }
  function buildTicks(){
    var box = $('sbTicks'); box.innerHTML = '';
    for (var i = 0; i < EVENTS.length; i++){
      var ev = EVENTS[i], d = document.createElement('i');
      d.className = 'sb-tick' + (i === 0 || i === EVENTS.length - 1 || ev.i % 5 === 0 ? ' major' : '');
      d.style.left = (clamp((ev.y - T0) / (T1 - T0), 0, 1) * 100) + '%';
      d.style.setProperty('--c', TYPE_COLOR[ev.t]);
      d.title = ev.dy + ' ' + ev.title;
      d.setAttribute('data-i', i);
      box.appendChild(d);
    }
  }
  function setCur(idx, mode){
    idx = clamp(idx, 0, EVENTS.length - 1);
    state.cur = idx;
    var ev = EVENTS[idx];
    var changed = true;
    updateHUD(); updateCard(ev); updateListSel(); drawChart();
    fxEvent(idx);
    if (mode !== 'silent' && mode !== 'nofly') flyToEvent(ev);
    if (mode === 'pause') setPlaying(false);
    else if (mode === 'auto' && opts.autoPause){ setPlaying(false); }
    if (mode !== 'same') showCard(true);
    void changed;
  }
  function jumpTo(idx, pause){
    idx = clamp(idx, 0, EVENTS.length - 1);
    state.silentT = 0;
    state.t = EVENTS[idx].y;
    state.cur = idx;
    updateHUD(); updateCard(EVENTS[idx]); updateListSel(); drawChart(); renderTimeline();
    fxEvent(idx); flyToEvent(EVENTS[idx]);
    showCard(true);
    if (pause !== false) setPlaying(false);
  }
  function nextEvent(){
    var n = state.cur + 1;
    if (n >= EVENTS.length){ setPlaying(false); return; }
    jumpTo(n, true);
  }
  function prevEvent(){
    var n = state.cur - 1;
    if (n < 0) n = 0;
    jumpTo(n, true);
  }
  function setPlaying(p){
    state.playing = !!p;
    var b = $('sbPlay');
    b.textContent = state.playing ? '❚❚' : '▶';
    b.classList.toggle('attn', !state.playing && state.started && state.cur < EVENTS.length - 1);
    if (state.playing){
      /* 若已在终点，回到开头重播 */
      if (state.t >= T1 - 0.001){ state.t = T0; state.cur = 0; state.silentT = 0; updateHUD(); updateCard(EVENTS[0]); updateListSel(); drawChart(); fxEvent(0); flyToEvent(EVENTS[0]); showCard(!state.silent); }
      state.started = true;
    }
    var ch = $('sbChapter');
    if (ch) ch.classList.toggle('on', state.open && state.started && !state.cardOpen && state.cur < EVENTS.length - 1);
  }
  function filterList(f){
    state.filter = f;
    var btns = $('sbFilters').children;
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].dataset.f === f);
    var lis = $('sbList').children;
    for (var j = 0; j < lis.length; j++){
      var ev = EVENTS[+lis[j].dataset.i];
      lis[j].classList.toggle('hidden', !(f === '全部' || ev.t === f));
    }
  }
  function updateListSel(){
    var lis = $('sbList').children, curLi = null;
    for (var i = 0; i < lis.length; i++){
      var idx = +lis[i].dataset.i;
      lis[i].classList.toggle('current', idx === state.cur);
      lis[i].classList.toggle('future', idx > state.cur);
      if (idx === state.cur) curLi = lis[i];
    }
    if (curLi && $('sbChron').classList.contains('open') && curLi.scrollIntoView){
      try { curLi.scrollIntoView({ block:'nearest' }); } catch (e) {}
    }
  }
  function buildList(){
    var ul = $('sbList'); ul.innerHTML = '';
    for (var i = 0; i < EVENTS.length; i++){
      var ev = EVENTS[i];
      var li = document.createElement('li');
      li.dataset.i = i;
      li.innerHTML = '<span class="ev-date">' + esc(ev.ds) + '</span>' +
        '<span class="ev-icon" style="--c:' + TYPE_COLOR[ev.t] + '">' + TYPE_ICON[ev.t] + '</span>' +
        '<span class="ev-name">' + esc(ev.title) + '</span>' +
        '<i class="ev-army" style="--c:' + ROUTES[ev.r].css + '"></i>';
      (function(idx){ li.addEventListener('click', function(){
        closeDrawers(); jumpTo(idx, true);
      }); })(i);
      ul.appendChild(li);
    }
    var fb = $('sbFilters'); fb.innerHTML = '';
    for (var k = 0; k < FILTERS.length; k++){
      (function(f){
        var b = document.createElement('button'); b.type = 'button'; b.textContent = f; b.dataset.f = f;
        if (f === '全部') b.classList.add('on');
        b.addEventListener('click', function(){ filterList(f); });
        fb.appendChild(b);
      })(FILTERS[k]);
    }
  }
  /* 办学历程台阶图 */
  var STEPS = [
    { y:1934, lv:0.8, n:'厂办校' }, { y:1958, lv:1.8, n:'专科' }, { y:2001, lv:2.8, n:'高职' },
    { y:2015, lv:3.5, n:'更名' }, { y:2026, lv:4.2, n:'新程' }
  ];
  function drawChart(){
    var cv = $('sbChart'); if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    var L = 22, R = W - 26, T = 22, B = H - 30;
    function X(y){ return L + (y - 1930) / (2030 - 1930) * (R - L); }
    function Y(v){ return B - (v / 5) * (B - T); }
    ctx.strokeStyle = 'rgba(216,198,152,.18)'; ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++){ var yy = Y(g * 1.05); ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(R, yy); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(216,198,152,.32)'; ctx.beginPath(); ctx.moveTo(L, B); ctx.lineTo(R, B); ctx.stroke();
    /* 台阶折线（截至当前年份） */
    var prog = STEPS[0].lv;
    for (var i = 1; i < STEPS.length; i++){
      if (state.t >= STEPS[i].y) prog = STEPS[i].lv;
      else if (state.t > STEPS[i - 1].y){
        prog = STEPS[i - 1].lv + (STEPS[i].lv - STEPS[i - 1].lv) * clamp((state.t - STEPS[i - 1].y) / (STEPS[i].y - STEPS[i - 1].y), 0, 1);
        break;
      }
    }
    var grad = ctx.createLinearGradient(0, T, 0, B);
    grad.addColorStop(0, 'rgba(232,64,47,.34)'); grad.addColorStop(1, 'rgba(232,64,47,0)');
    ctx.beginPath(); ctx.moveTo(X(1934), B);
    for (var j = 0; j < STEPS.length; j++){
      var s0 = j === 0 ? 0 : STEPS[j - 1].lv, s1 = STEPS[j].lv;
      if (state.t >= STEPS[j].y){ ctx.lineTo(X(STEPS[j].y), Y(s0)); ctx.lineTo(X(STEPS[j].y), Y(s1)); }
      else { break; }
    }
    ctx.lineTo(X(Math.min(state.t, STEPS[STEPS.length - 1].y)), Y(prog));
    ctx.lineTo(X(Math.min(state.t, STEPS[STEPS.length - 1].y)), B); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
    /* 折线 */
    ctx.beginPath();
    for (var k = 0; k < STEPS.length; k++){
      var sx = X(STEPS[k].y), prev = k === 0 ? 0 : STEPS[k - 1].lv;
      if (k === 0){ ctx.moveTo(X(1934), Y(STEPS[0].lv)); }
      else if (state.t >= STEPS[k].y){ ctx.lineTo(sx, Y(prev)); ctx.lineTo(sx, Y(STEPS[k].lv)); }
      else break;
    }
    if (state.t > STEPS[STEPS.length - 2].y && state.t < STEPS[STEPS.length - 1].y){ ctx.lineTo(X(state.t), Y(prog)); }
    ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
    /* 节点与标签 */
    ctx.font = '600 15px "Songti SC","SimSun",serif'; ctx.textAlign = 'center';
    for (var m = 0; m < STEPS.length; m++){
      var st = STEPS[m], reached = state.t >= st.y;
      ctx.beginPath(); ctx.arc(X(st.y), Y(st.lv), reached ? 4.5 : 3, 0, 6.283);
      ctx.fillStyle = reached ? '#ff8a6d' : 'rgba(147,161,176,.7)'; ctx.fill();
      if (reached){ ctx.strokeStyle = 'rgba(245,197,66,.7)'; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.fillStyle = reached ? 'rgba(233,225,208,.95)' : 'rgba(147,161,176,.65)';
      ctx.fillText(st.n, X(st.y), Y(st.lv) - 10);
      ctx.font = '13px "PingFang SC","Microsoft YaHei",sans-serif'; ctx.fillStyle = 'rgba(147,161,176,.85)';
      ctx.fillText(String(st.y), X(st.y), B + 18);
      ctx.font = '600 15px "Songti SC","SimSun",serif';
    }
  }

  /* ---------------- 抽屉 / 遮罩 ---------------- */
  function closeDrawers(){
    $('sbChron').classList.remove('open');
    $('sbCfg').classList.remove('open');
    $('sbMask').classList.remove('on');
  }
  function openDrawer(el){
    closeDrawers();
    el.classList.add('open');
    $('sbMask').classList.add('on');
    if (el.id === 'sbChron'){ updateListSel(); drawChart(); }
  }

  /* ---------------- 三维场景 ---------------- */
  var VW = 750, VH = 1334;
  var SC = 3.3, LON0 = 104.5, LAT0 = 35, HGT = 26;
  var renderer, scene, camera, terrainMesh, lineGroup, borderGroup, riverGroup, routeGroup;
  var glowTex, routeObjs = {}, evSprites = [], evHalo, evRing, evBeam, particleGeo, particleMat, particleBase = [];
  var labelItems = [], provLabelVis = {}, placeLabels = {};
  var fx = { cur:-1, ringT:2, ringColor:0xF5C542, beamFade:0 };
  var cam = { tx:0, ty:0, tz:14, theta:0, phi:0.80, dist:386 };
  var camGoal = { tx:0, ty:0, tz:14, theta:0, phi:0.80, dist:386 };
  var DEFAULT_DIST = 386, FOCUS_DIST = 368;
  var DEF_VIEW = { tx:0, ty:0, tz:14, theta:0, phi:0.80, dist:DEFAULT_DIST };

  function px(lon){ return (lon - LON0) * SC; }
  function pz(lat){ return (LAT0 - lat) * SC; }
  function gauss(lon, lat, cx, cy, rx, ry){
    var a = (lon - cx) / rx, b = (lat - cy) / ry;
    return Math.exp(-(a * a + b * b));
  }
  function seg(lon, lat, x1, y1, x2, y2, r){
    var k = 0.82;
    var ax = x1 * k, ay = y1, bx = x2 * k, by = y2, qx = lon * k, qy = lat;
    var dx = bx - ax, dy = by - ay, d2 = dx * dx + dy * dy || 1e-6;
    var t = clamp(((qx - ax) * dx + (qy - ay) * dy) / d2, 0, 1);
    var ex = qx - (ax + t * dx), ey = qy - (ay + t * dy);
    var d = Math.sqrt(ex * ex + ey * ey);
    return Math.exp(-(d * d) / (r * r));
  }

  /* 国土掩膜采样（0—1，边缘柔化） */
  var _mb = null, _MM = window.CHINA_GEO_MASK || null;
  function _bit(ix, iy){
    if (ix < 0 || iy < 0 || ix >= _MM.w || iy >= _MM.h) return 0;
    var idx = iy * _MM.w + ix;
    return (_mb[idx >> 3] >> (idx & 7)) & 1;
  }
  function landAt(lon, lat){
    if (!_MM) return 1;
    if (!_mb){
      var bin = atob(_MM.b); _mb = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) _mb[i] = bin.charCodeAt(i);
    }
    var fx = (lon - _MM.lon0) / _MM.dlon, fy = (lat - _MM.lat0) / _MM.dlat;
    if (fx < -1 || fy < -1 || fx > _MM.w || fy > _MM.h) return 0;
    var x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    var v = (_bit(x0, y0) * (1 - tx) + _bit(x0 + 1, y0) * tx) * (1 - ty) + (_bit(x0, y0 + 1) * (1 - tx) + _bit(x0 + 1, y0 + 1) * tx) * ty;
    /* 3×3 柔化，形成自然坡脚 */
    var s = 0;
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) s += (_bit(x0 + dx, y0 + dy) * (1 - tx) + _bit(x0 + 1 + dx, y0 + dy) * tx) * (1 - ty) + (_bit(x0 + dx, y0 + 1 + dy) * (1 - tx) + _bit(x0 + 1 + dx, y0 + 1 + dy) * tx) * ty;
    return clamp(v * 0.4 + (s / 9) * 0.6, 0, 1);
  }

  /* 程序化中国地形高程（0—1.05），西高东低，叠加高原、山脉、盆地 */
  function terrainE(lon, lat){
    if (lon < 66 || lon > 143 || lat < 10 || lat > 60) return 0;
    var edge = clamp((lon - 68) / 5, 0, 1) * clamp((141 - lon) / 5, 0, 1) * clamp((lat - 12) / 5, 0, 1) * clamp((58 - lat) / 5, 0, 1);
    var base = clamp((112 - lon) / 32, 0, 1);
    var e = Math.pow(base, 1.5) * 0.42;
    e += gauss(lon, lat, 88, 32.5, 11, 5.5) * 0.40;          // 青藏高原
    e += seg(lon, lat, 80, 30.8, 94, 28.6, 1.6) * 0.22;      // 喜马拉雅
    e += seg(lon, lat, 77, 36.0, 95, 36.2, 1.6) * 0.16;      // 昆仑
    e += seg(lon, lat, 76, 42.0, 94, 43.0, 1.8) * 0.20;      // 天山
    e += seg(lon, lat, 85, 48.5, 92, 46.6, 1.4) * 0.08;      // 阿尔泰
    e += seg(lon, lat, 94, 39.0, 103, 37.0, 1.4) * 0.12;     // 祁连
    e += seg(lon, lat, 103, 33.6, 111, 33.9, 1.3) * 0.15;    // 秦岭
    e += seg(lon, lat, 111, 41.0, 119, 40.4, 1.2) * 0.08;    // 燕山
    e += seg(lon, lat, 99, 28.0, 102, 33.0, 1.1) * 0.24;     // 横断山
    e += seg(lon, lat, 119, 42.0, 124, 52.0, 1.8) * 0.10;    // 大兴安岭
    e += gauss(lon, lat, 128, 42.5, 2.6, 2.6) * 0.12;        // 长白山
    e += gauss(lon, lat, 128, 46.5, 2.8, 2.6) * 0.08;
    e += gauss(lon, lat, 120.9, 23.8, 0.6, 1.5) * 0.30;      // 台湾山脉
    e += gauss(lon, lat, 109.7, 19.2, 1.0, 1.0) * 0.10;      // 海南
    e += gauss(lon, lat, 116.6, 26.4, 3.8, 2.6) * 0.10;      // 东南丘陵
    e += gauss(lon, lat, 112.0, 25.2, 3.0, 2.0) * 0.07;
    e += gauss(lon, lat, 101.5, 25.0, 3.2, 2.4) * 0.18;      // 云贵高原
    e += gauss(lon, lat, 108.5, 36.5, 4.0, 3.0) * 0.06;      // 黄土高原
    e += gauss(lon, lat, 115.5, 31.3, 2.4, 1.4) * 0.07;      // 大别山
    e -= gauss(lon, lat, 83.0, 39.6, 6.0, 2.1) * 0.36;       // 塔里木盆地
    e -= gauss(lon, lat, 87.0, 45.2, 4.0, 1.9) * 0.16;       // 准噶尔盆地
    e -= gauss(lon, lat, 105.5, 30.4, 3.2, 2.0) * 0.28;      // 四川盆地
    e -= gauss(lon, lat, 95.0, 37.3, 3.0, 1.5) * 0.18;       // 柴达木盆地
    e -= gauss(lon, lat, 124.5, 45.5, 4.0, 4.0) * 0.12;      // 东北平原
    e += (Math.sin(lon * 0.8 + lat * 0.5) * Math.sin(lat * 0.7 - lon * 0.3) + 0.5 * Math.sin(lon * 1.5 + lat * 1.1)) * 0.016;
    var m = landAt(lon, lat);
    /* 陆地上给一个保底高程：华北平原、长江中下游平原等低地 e 接近 0，
       以前会被当成海面涂成深蓝（看起来“空白只剩名字”），这里保证陆地始终高于海平面 */
    return clamp(Math.max(e, 0.055) * edge * m, 0, 1.05);
  }
  function terrainY(lon, lat, extra){
    return terrainE(lon, lat) * HGT * opts.terrain + (extra || 0);
  }
  /* 高程 → 顶点色 */
  var PAL = [
    [0.00, [0x07,0x0e,0x18]], [0.04, [0x18,0x26,0x20]], [0.22, [0x24,0x33,0x24]], [0.46, [0x31,0x3c,0x27]],
    [0.68, [0x4a,0x45,0x32]], [0.86, [0x6f,0x6a,0x5a]], [1.06, [0x9a,0xa6,0xb4]]
  ];
  function palette(e){
    for (var i = 1; i < PAL.length; i++){
      if (e <= PAL[i][0]){
        var a = PAL[i - 1], b = PAL[i], k = (e - a[0]) / (b[0] - a[0] || 1);
        return [lerp(a[1][0], b[1][0], k) / 255, lerp(a[1][1], b[1][1], k) / 255, lerp(a[1][2], b[1][2], k) / 255];
      }
    }
    return [0.73, 0.77, 0.81];
  }
  function terrColor(lon, lat, e, out, o){
    if (e < 0.02){
      out[o] = 0.024; out[o + 1] = 0.047; out[o + 2] = 0.082;
      return;
    }
    var c = palette(e);
    var r = c[0], g = c[1], b = c[2];
    var pl = gauss(lon, lat, 88, 32.5, 11, 5.5);
    if (pl > 0.4 && e > 0.45){
      var k = clamp((pl - 0.4) * 1.0, 0, 0.5);
      r = lerp(r, 0x15 / 255, k); g = lerp(g, 0x30 / 255, k); b = lerp(b, 0x38 / 255, k);
    }
    var bs = Math.max(gauss(lon, lat, 83, 39.6, 6, 2.1), gauss(lon, lat, 105.5, 30.4, 3.2, 2.0));
    if (bs > 0.35 && e < 0.32){
      var k2 = clamp((bs - 0.35) * 0.8, 0, 0.5);
      r = lerp(r, 0x4a / 255, k2); g = lerp(g, 0x3d / 255, k2); b = lerp(b, 0x28 / 255, k2);
    }
    /* 轻微明暗变化，避免大片纯色 */
    var n = 0.95 + 0.09 * (0.5 + 0.5 * Math.sin(lon * 1.4 + lat * 1.15));
    out[o] = r * n; out[o + 1] = g * n; out[o + 2] = b * n;
  }

  function makeGlowTex(){
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var x = c.getContext('2d');
    var gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.22, 'rgba(255,255,255,.72)');
    gr.addColorStop(0.52, 'rgba(255,255,255,.2)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(c);
    return t;
  }

  function buildTerrain(){
    var segX = 170, segZ = 138, WX = 380, WZ = 310;
    var geo = new THREE.PlaneGeometry(WX, WZ, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var col = new Float32Array(pos.count * 3);
    for (var i = 0; i < pos.count; i++){
      var x = pos.getX(i), z = pos.getZ(i);
      var lon = LON0 + x / SC, lat = LAT0 - z / SC;
      var e = terrainE(lon, lat);
      pos.setY(i, e * HGT);
      terrColor(lon, lat, e, col, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    /* 地形是哑光面，Lambert 逐顶点光照比 Standard(PBR) 便宜很多，观感基本一致 */
    var mat = new THREE.MeshLambertMaterial({ vertexColors:true });
    terrainMesh = new THREE.Mesh(geo, mat);
    terrainMesh.position.y = -0.05;
    scene.add(terrainMesh);
  }

  function buildBorders(){
    borderGroup = new THREE.Group();
    var geoList = window.CHINA_GEO || [];
    var mat = new THREE.LineBasicMaterial({ color:0xd8c698, transparent:true, opacity:0.33, depthWrite:false });
    /* 所有省界/岛屿轮廓合并为一个 LineSegments，避免小岛变多后 draw call 暴涨 */
    var segs = [];
    function pushV(lon, lat){
      segs.push(px(lon), terrainE(lon, lat) * HGT + 0.22, pz(lat));
    }
    for (var p = 0; p < geoList.length; p++){
      var rings = geoList[p].r || [];
      for (var r = 0; r < rings.length; r++){
        var ring = rings[r], n = ring.length;
        if (n < 3) continue;
        for (var i = 0; i < n; i++){
          var a = ring[i], b = ring[(i + 1) % n];
          pushV(a[0], a[1]); pushV(b[0], b[1]);
        }
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segs), 3));
    borderGroup.add(new THREE.LineSegments(g, mat));
    lineGroup.add(borderGroup);
  }

  function buildRivers(){
    riverGroup = new THREE.Group();
    for (var r = 0; r < RIVERS.length; r++){
      var src = RIVERS[r];
      var pts = [];
      for (var i = 0; i < src.length; i++){
        var lon = src[i][0], lat = src[i][1];
        pts.push(new THREE.Vector3(px(lon), terrainE(lon, lat) * HGT + 0.35, pz(lat)));
      }
      var curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35);
      var sp = curve.getPoints(RIVERS[r].length > 8 ? 150 : 60);
      var arr = new Float32Array(sp.length * 3);
      for (var j = 0; j < sp.length; j++){
        var q = sp[j];
        var lo = LON0 + q.x / SC, la = LAT0 - q.z / SC;
        arr[j * 3] = q.x; arr[j * 3 + 1] = terrainE(lo, la) * HGT + 0.36; arr[j * 3 + 2] = q.z;
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      riverGroup.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color:0x6cb8e8, transparent:true, opacity:0.5, blending:THREE.AdditiveBlending, depthWrite:false })));
      riverGroup.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color:0x8fd0ff, transparent:true, opacity:0.16, blending:THREE.AdditiveBlending, depthWrite:false })));
    }
    lineGroup.add(riverGroup);
  }

  /* ---------------- 路线 ---------------- */
  var ROUTE_PTS = {
    study: [[119.30,26.08],[119.34,26.05],[118.6,29.2],[117.0,34.6],[116.40,39.90],[118.8,36.0],[121.47,31.23],[123.2,33.2],[124.0,36.2],[121.4,38.6],[117.68,39.00],[116.42,39.92]],
    create: [[117.66,39.00],[117.5,36.4],[118.3,33.9],[118.76,32.21]],
    west: [[118.76,32.21],[116.5,31.1],[114.30,30.58],[112.0,30.4],[109.4,30.5],[106.55,29.56],[104.9,29.5],[103.77,29.42]],
    school: [[118.72,32.24],[118.80,32.26],[118.86,32.22],[118.84,32.18],[118.78,32.19],[118.72,32.20],[118.76,32.23]]
  };
  var ROUTE_N = { study:220, create:120, west:200, school:90 };
  /* 每一幕事件在所属路线折线上的进度（0—1），使路线光带与事件地点严格同步 */
  var ROUTE_EVS = {}, EVENT_FRAC = {};

  function buildRoutes(){
    routeGroup = new THREE.Group();
    lineGroup.add(routeGroup);
    for (var k = 0; k < ROUTE_ORDER.length; k++){
      var id = ROUTE_ORDER[k], R = ROUTES[id], src = ROUTE_PTS[id];
      var pts = [];
      for (var i = 0; i < src.length; i++){
        var lon = src[i][0], lat = src[i][1];
        pts.push(new THREE.Vector3(px(lon), terrainE(lon, lat) * HGT + 1.15, pz(lat)));
      }
      var curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.4);
      var N = ROUTE_N[id];
      var sp = curve.getPoints(N);
      var arr = new Float32Array(sp.length * 3), baseArr = new Float32Array(sp.length * 3);
      for (var j = 0; j < sp.length; j++){
        var q = sp[j], lo = LON0 + q.x / SC, la = LAT0 - q.z / SC;
        var yy = terrainE(lo, la) * HGT + 1.15;
        arr[j * 3] = q.x; arr[j * 3 + 1] = yy; arr[j * 3 + 2] = q.z;
        baseArr[j * 3] = q.x; baseArr[j * 3 + 1] = yy; baseArr[j * 3 + 2] = q.z;
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      var g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.BufferAttribute(arr.slice(), 3));
      var matCore = new THREE.LineBasicMaterial({ color:R.color, transparent:true, opacity:0.95, depthWrite:false });
      var matPrev = new THREE.LineBasicMaterial({ color:R.color, transparent:true, opacity:0.22, depthWrite:false });
      var core = new THREE.Line(g, matCore);
      var prev = new THREE.Line(g2, matPrev);
      core.frustumCulled = false; prev.frustumCulled = false;
      routeGroup.add(prev); routeGroup.add(core);
      /* 沿线光点 */
      var pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.BufferAttribute(arr.slice(), 3));
      var pmat = new THREE.PointsMaterial({ map:glowTex, color:R.color, size:2.0, sizeAttenuation:true, transparent:true, opacity:0.5,
        blending:THREE.AdditiveBlending, depthWrite:false, alphaTest:0.01 });
      var glowPts = new THREE.Points(pg, pmat);
      glowPts.frustumCulled = false;
      routeGroup.add(glowPts);
      /* 路线头部光点 */
      var head = new THREE.Sprite(new THREE.SpriteMaterial({ map:glowTex, color:R.glow, transparent:true, opacity:0.95, blending:THREE.AdditiveBlending, depthWrite:false }));
      head.scale.set(8, 8, 1); head.visible = false;
      scene.add(head);
      routeObjs[id] = { core:core, preview:prev, glow:glowPts, head:head, n:sp.length, base:baseArr };
    }
  }
  function buildRouteSync(){
    ROUTE_EVS = {}; EVENT_FRAC = {};
    for (var k = 0; k < ROUTE_ORDER.length; k++){
      var id = ROUTE_ORDER[k], ro = routeObjs[id];
      if (!ro) continue;
      var n = ro.n, base = ro.base, list = [];
      for (var i = 0; i < EVENTS.length; i++) if (EVENTS[i].r === id) list.push(i);
      ROUTE_EVS[id] = list;
      var minJ = 0;
      for (var m = 0; m < list.length; m++){
        var ev = EVENTS[list[m]], ex = px(ev.lon), ez = pz(ev.lat);
        var best = minJ, bd = Infinity;
        for (var j = minJ; j < n; j++){
          var dx = base[j * 3] - ex, dz = base[j * 3 + 2] - ez, d = dx * dx + dz * dz;
          if (d < bd){ bd = d; best = j; }
        }
        minJ = best;
        EVENT_FRAC[list[m]] = n > 1 ? best / (n - 1) : 0;
      }
      if (list.length) EVENT_FRAC[list[list.length - 1]] = 1;
    }
  }
  function updateRoutes(){
    var glowK = opts.glow ? opts.glowStrength : 0;
    for (var k = 0; k < ROUTE_ORDER.length; k++){
      var id = ROUTE_ORDER[k], ro = routeObjs[id];
      if (!ro) continue;
      var on = !!opts.layers[id];
      var prog = routeProgress(id);
      var show = on && prog > 0.002;
      ro.core.visible = show;
      ro.glow.visible = show && glowK > 0.02;
      ro.preview.visible = on && !!opts.layers.preview && prog < 0.998;
      if (show){
        var cnt = Math.max(2, Math.min(ro.n, Math.round((ro.n - 1) * prog) + 1));
        ro.core.geometry.setDrawRange(0, cnt);
        ro.glow.geometry.setDrawRange(0, Math.max(1, Math.round((ro.n - 1) * prog)));
        ro.glow.material.opacity = 0.5 * glowK;
        ro.core.material.opacity = opts.glow ? 0.95 : 0.7;
      }
      var hIdx = Math.min(ro.n - 1, Math.floor((ro.n - 1) * prog));
      ro.head.visible = show && prog < 0.996 && opts.glow;
      if (ro.head.visible){
        ro.head.position.set(ro.base[hIdx * 3], ro.base[hIdx * 3 + 1] * opts.terrain, ro.base[hIdx * 3 + 2]);
        ro.head.material.opacity = glowK;
      }
    }
  }

  /* ---------------- 事件光点 / 光柱 / 扩散环 ---------------- */
  function buildEvents(){
    for (var v = 0; v < EVENTS.length; v++){
      var ev = EVENTS[v];
      ev._x = px(ev.lon); ev._z = pz(ev.lat); ev._e = terrainE(ev.lon, ev.lat);
      var col = parseInt(TYPE_COLOR[ev.t].slice(1), 16);
      var mat = new THREE.SpriteMaterial({ map:glowTex, color:col, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false });
      var sp = new THREE.Sprite(mat);
      sp.scale.set(2.6, 2.6, 1);
      sp.position.set(ev._x, ev._e * HGT * opts.terrain + 1.3, ev._z);
      scene.add(sp);
      evSprites.push({ sp:sp, mat:mat, base:2.6 });
    }
    evHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map:glowTex, color:0xffd27a, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }));
    evHalo.scale.set(11, 11, 1); scene.add(evHalo);
    var rg = new THREE.RingGeometry(1.0, 1.16, 64);
    evRing = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color:0xf5c542, transparent:true, opacity:0, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, depthWrite:false }));
    evRing.rotation.x = -Math.PI / 2; evRing.visible = false; scene.add(evRing);
    var bg = new THREE.CylinderGeometry(0.1, 0.6, 14, 12, 1, true);
    bg.translate(0, 7, 0);
    evBeam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color:0xffc878, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide }));
    evBeam.visible = false; scene.add(evBeam);
  }
  function placeFx(){
    var ev = EVENTS[state.cur];
    var yb = ev._e * HGT * opts.terrain;
    evHalo.position.set(ev._x, yb + 1.7, ev._z);
    evRing.position.set(ev._x, yb + 0.45, ev._z);
    evBeam.position.set(ev._x, yb, ev._z);
    evBeam.scale.y = 0.75 + 0.45 * opts.terrain;
    evRing.material.color.setHex(parseInt(TYPE_COLOR[ev.t].slice(1), 16));
    for (var i = 0; i < evSprites.length; i++){
      var e2 = EVENTS[i];
      evSprites[i].sp.position.y = e2._e * HGT * opts.terrain + 1.3;
    }
  }
  function fxEvent(idx){
    fx.cur = idx; fx.ringT = 0; fx.beamFade = 1;
    placeFx();
  }

  /* ---------------- 标注（省名 / 地名） ---------------- */
  function buildLabels(){
    var box = $('sbLabels');
    var geos = window.CHINA_GEO || [];
    for (var i = 0; i < geos.length; i++){
      var g = geos[i];
      var el = document.createElement('div');
      el.className = 'sb-lbl' + (g.n === '北京' || g.n === '上海' ? ' big' : '');
      el.textContent = g.n;
      box.appendChild(el);
      /* 港澳相邻且面积小，标签做少量错位避免重叠 */
      var lox = g.n === '香港' ? 16 : (g.n === '澳门' ? -18 : 0);
      var loy = g.n === '香港' ? -10 : (g.n === '澳门' ? 6 : 0);
      labelItems.push({ el:el, x:px(g.c[0]), z:pz(g.c[1]), e:terrainE(g.c[0], g.c[1]), kind:'prov', name:g.n, ox:lox, oy:loy });
    }
    var seen = {};
    for (var k = 0; k < EVENTS.length; k++){
      var ev = EVENTS[k];
      var nm = ev.place.split('·').pop().trim().replace('南京卸甲甸', '南京').replace('犍为五通桥（今乐山）', '五通桥').replace('乐山五通桥', '乐山').replace('吴淞口', '上海');
      if (seen[nm]) { seen[nm].first = Math.min(seen[nm].first, k); continue; }
      var p = { name:nm, lon:ev.lon, lat:ev.lat, first:k };
      seen[nm] = p;
      var el2 = document.createElement('div');
      el2.className = 'sb-lbl place';
      el2.style.setProperty('--c', TYPE_COLOR[ev.t]);
      el2.innerHTML = '<i></i>' + esc(nm);
      box.appendChild(el2);
      p.el = el2;
      p.item = { el:el2, x:px(ev.lon), z:pz(ev.lat), e:terrainE(ev.lon, ev.lat), kind:'place', place:nm };
      labelItems.push(p.item);
      placeLabels[nm] = p;
    }
  }
  var _v3 = null;
  function updateLabels(){
    if (!_v3) _v3 = new THREE.Vector3();
    var namesOn = !!opts.layers.names;
    var curPlace = EVENTS[state.cur].place.split('·').pop().trim().replace('南京卸甲甸', '南京').replace('犍为五通桥（今乐山）', '五通桥').replace('乐山五通桥', '乐山').replace('吴淞口', '上海');
    var provOn = namesOn && cam.dist > 250;
    for (var i = 0; i < labelItems.length; i++){
      var it = labelItems[i], el = it.el, show = true;
      if (it.kind === 'prov'){ show = provOn; }
      else {
        var isCur = it.place === curPlace;
        show = namesOn && isCur;
        if (it._cur !== isCur){ it._cur = isCur; el.classList.toggle('cur', isCur); }
      }
      if (show){
        _v3.set(it.x, it.e * HGT * opts.terrain + (it.kind === 'place' ? 2.2 : 0.6), it.z);
        _v3.project(camera);
        if (_v3.z > 1 || _v3.x < -1.1 || _v3.x > 1.1 || _v3.y < -1.1 || _v3.y > 1.1){ show = false; }
        else {
          var sx = ((_v3.x * 0.5 + 0.5) * VW + (it.ox || 0)).toFixed(1);
          var sy = ((-_v3.y * 0.5 + 0.5) * VH + (it.oy || 0)).toFixed(1);
          /* 相机静止时位置不变，避免每帧重复写 35+ 个标签的 style 触发样式计算 */
          if (it._sx !== sx || it._sy !== sy){
            it._sx = sx; it._sy = sy;
            el.style.transform = 'translate(' + sx + 'px,' + sy + 'px) translate(-50%,-100%)';
          }
        }
      }
      if (it._off !== !show){ it._off = !show; el.classList.toggle('off', !show); }
    }
  }

  /* ---------------- 粒子（星尘 / 星点） ---------------- */
  var starMat = null, particlePoints = null;
  function buildParticles(){
    var N = 170, pos = new Float32Array(N * 3);
    particleBase = new Float32Array(N * 2);
    for (var i = 0; i < N; i++){
      pos[i * 3] = (Math.random() * 2 - 1) * 125;
      pos[i * 3 + 1] = 3 + Math.random() * 42;
      pos[i * 3 + 2] = (Math.random() * 2 - 1) * 76;
      particleBase[i * 2] = 1.2 + Math.random() * 3.2;     // 下落速度
      particleBase[i * 2 + 1] = (Math.random() * 2 - 1) * 1.6; // 横向漂移
    }
    particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    particleMat = new THREE.PointsMaterial({ map:glowTex, color:0xc8d8ea, size:1.15, sizeAttenuation:true, transparent:true,
      opacity:0.32, blending:THREE.AdditiveBlending, depthWrite:false });
    particlePoints = new THREE.Points(particleGeo, particleMat);
    particlePoints.frustumCulled = false; scene.add(particlePoints);
    /* 高空星点 */
    var M = 40, spos = new Float32Array(M * 3);
    for (var j = 0; j < M; j++){
      spos[j * 3] = (Math.random() * 2 - 1) * 150;
      spos[j * 3 + 1] = 52 + Math.random() * 60;
      spos[j * 3 + 2] = -90 - Math.random() * 70;
    }
    var sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(spos, 3));
    starMat = new THREE.PointsMaterial({ map:glowTex, color:0x9fb7d8, size:2.0, sizeAttenuation:true, transparent:true,
      opacity:0.5, blending:THREE.AdditiveBlending, depthWrite:false });
    var sp = new THREE.Points(sg, starMat);
    sp.frustumCulled = false; scene.add(sp);
  }
  function updateParticles(dt, now){
    if (!particleMat) return;
    var on = opts.particle > 0.02 && opts.glow;
    particleMat.opacity = 0.36 * opts.particle;
    if (starMat) starMat.opacity = 0.5 * (opts.glow ? 1 : 0.4);
    if (particlePoints) particlePoints.visible = on;
    if (!on) return;
    var arr = particleGeo.attributes.position.array, N = arr.length / 3;
    for (var i = 0; i < N; i++){
      arr[i * 3 + 1] -= particleBase[i * 2] * dt;
      arr[i * 3] += particleBase[i * 2 + 1] * dt + Math.sin(now * 0.4 + i) * 0.01;
      if (arr[i * 3 + 1] < 1.5){ arr[i * 3 + 1] = 44; arr[i * 3] = (Math.random() * 2 - 1) * 125; }
      if (arr[i * 3] > 127) arr[i * 3] = -127;
      if (arr[i * 3] < -127) arr[i * 3] = 127;
    }
    particleGeo.attributes.position.needsUpdate = true;
  }

  /* ---------------- 镜头 ---------------- */
  function setGoal(o, instant){
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) camGoal[k] = o[k];
    if (instant) for (var k2 in camGoal) cam[k2] = camGoal[k2];
  }
  function applyCam(){
    var sp = Math.sin(cam.phi), cp = Math.cos(cam.phi);
    camera.position.set(cam.tx + cam.dist * sp * Math.sin(cam.theta), cam.ty + cam.dist * cp, cam.tz + cam.dist * sp * Math.cos(cam.theta));
    camera.lookAt(cam.tx, cam.ty, cam.tz);
  }
  function flyToEvent(ev){
    if (!opts.follow || !ev || !ev._x && ev._x !== 0) return;
    var phi = camGoal.phi < 0.42 ? 0.92 : clamp(camGoal.phi, 0.6, 1.2);
    setGoal({
      tx:clamp(ev._x, -28, 28),
      ty:ev._e * HGT * opts.terrain * 0.3,
      tz:clamp(ev._z + 11, -38, 44),
      dist:FOCUS_DIST, phi:phi
    });
  }
  function viewGlobal(){
    opts.follow = false; syncOptUI();
    setGoal(DEF_VIEW);
  }
  function viewTop(){
    opts.follow = false; syncOptUI();
    setGoal({ tx:0, ty:0, tz:12, theta:0, phi:0.12, dist:300 });
  }
  function resetView(){
    opts.follow = true; syncOptUI();
    setGoal(DEF_VIEW);
  }

  /* ---------------- 场景初始化 ---------------- */
  function init3D(){
    camera = new THREE.PerspectiveCamera(48, VW / VH, 0.5, 3000);
    camera.position.set(0, 300, 380);
    /* 移动端优化：关闭 MSAA、像素比封顶 1.5（画布 750 宽缩到手机屏约 390 CSS 宽，1.5 倍已接近物理分辨率） */
    renderer = new THREE.WebGLRenderer({ canvas:$('sbCanvas'), antialias:false, alpha:true, powerPreference:'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(VW, VH, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02 * opts.brightness;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070d16);
    scene.fog = new THREE.FogExp2(0x070d16, 0.0009);
    scene.add(new THREE.HemisphereLight(0xd8d2c0, 0x05080c, 0.22));
    var d1 = new THREE.DirectionalLight(0xffe6c4, 0.95); d1.position.set(-170, 130, -40); scene.add(d1);
    var d2 = new THREE.DirectionalLight(0x6f9ad0, 0.17); d2.position.set(160, 100, 150); scene.add(d2);
    glowTex = makeGlowTex();
    lineGroup = new THREE.Group(); scene.add(lineGroup);
    buildTerrain();
    buildBorders();
    buildRivers();
    buildRoutes();
    buildRouteSync();
    buildEvents();
    buildLabels();
    buildParticles();
    bindPointer();
    placeFx();
    applyCam();
    lastNow = 0;
    requestAnimationFrame(loop);
  }

  /* ---------------- 指针交互 ---------------- */
  function stageScale(){
    var st = $('stage');
    if (!st) return 1;
    var r = st.getBoundingClientRect();
    return (r.width / 750) || 1;
  }
  function bindPointer(){
    var cv = $('sbCanvas');
    var pointers = {}, dragging = false, pinch = null;
    cv.addEventListener('pointerdown', function(e){
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      pointers[e.pointerId] = { x:e.clientX, y:e.clientY };
      var ids = Object.keys(pointers);
      if (ids.length === 1){ dragging = true; pinch = null; }
      else if (ids.length === 2){
        dragging = false;
        var a = pointers[ids[0]], b = pointers[ids[1]];
        pinch = { d:Math.hypot(a.x - b.x, a.y - b.y), dist:camGoal.dist };
      }
    });
    cv.addEventListener('pointermove', function(e){
      var p = pointers[e.pointerId]; if (!p) return;
      var dx = (e.clientX - p.x) / stageScale(), dy = (e.clientY - p.y) / stageScale();
      p.x = e.clientX; p.y = e.clientY;
      var ids = Object.keys(pointers);
      if (ids.length === 2 && pinch){
        var a = pointers[ids[0]], b = pointers[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch.d > 0 && d > 0){
          camGoal.dist = clamp(pinch.dist * pinch.d / d, 170, 640);
          cam.dist = camGoal.dist;
        }
        return;
      }
      if (dragging){
        camGoal.theta -= dx * 0.005;
        cam.theta = camGoal.theta;
        camGoal.phi = clamp(camGoal.phi - dy * 0.004, 0.12, 1.36);
        cam.phi = lerp(cam.phi, camGoal.phi, 0.5);
      }
    });
    function endP(e){
      delete pointers[e.pointerId];
      var ids = Object.keys(pointers);
      pinch = null;
      if (ids.length === 0) dragging = false;
    }
    cv.addEventListener('pointerup', endP);
    cv.addEventListener('pointercancel', endP);
    cv.addEventListener('wheel', function(e){
      e.preventDefault();
      camGoal.dist = clamp(camGoal.dist * Math.exp(e.deltaY * 0.0012), 170, 640);
      cam.dist = camGoal.dist;
    }, { passive:false });
    cv.addEventListener('dblclick', function(){ resetView(); });
  }

  /* ---------------- 每帧逻辑 ---------------- */
  function tickTimeline(dt){
    if (!state.playing || !state.started || state.scrubbing) return;
    if (!opts.autoPause){
      /* 连续播放：按幕推进，开始巡礼每幕约 4.5 秒（显示史实卡），静默浏览每幕约 3 秒（隐藏史实卡） */
      var lastI = EVENTS.length - 1;
      var withCard = !state.silent;
      if (state.cur >= lastI){
        state.t = T1;
        updateHUD(); updateCard(EVENTS[lastI]); updateListSel(); drawChart(); fxEvent(lastI); showCard(withCard); setPlaying(false);
        renderTimeline(); return;
      }
      var nxt = EVENTS[state.cur + 1];
      /* 静默浏览：默认年速下每幕约 3 秒，并用「下一事件」按钮随时手动推进 */
      var dwell0 = (state.silent ? 3.0 : 4.5) * 2.5 / (state.speed || 2.5);
      var dur = clamp(dwell0, 0.8, 16);
      state.silentT = (state.silentT || 0) + dt;
      var kk = clamp(state.silentT / dur, 0, 1);
      state.t = lerp(EVENTS[state.cur].y, nxt.y, kk);
      /* 时间轴每帧都要走，但年份文字没必要每帧写 DOM，四舍五入到整数年再更新 */
      var yy = Math.round(state.t);
      if (yy !== state._lastYY){ state._lastYY = yy; updateHUDTime(); }
      if (kk >= 1){
        state.cur++;
        state.silentT = 0;
        state.t = nxt.y;
        updateHUD(); updateCard(nxt); updateListSel(); drawChart();
        fxEvent(state.cur); flyToEvent(nxt); showCard(withCard);
        if (state.cur >= lastI){ state.t = T1; renderTimeline(); setPlaying(false); return; }
      }
      renderTimeline();
      return;
    }
    state.t += state.speed * dt;
    if (state.t > T1) state.t = T1;
    var guard = 0;
    while (state.cur + 1 < EVENTS.length && state.t >= EVENTS[state.cur + 1].y - 1e-6 && guard++ < 3){
      var ni = state.cur + 1;
      if (opts.autoPause) state.t = EVENTS[ni].y;
      state.cur = ni;
      var ev = EVENTS[ni];
      updateHUD(); updateCard(ev); updateListSel(); drawChart();
      fxEvent(ni); flyToEvent(ev); showCard(true);
      if (opts.autoPause){ setPlaying(false); break; }
    }
    if (state.t >= T1 - 1e-6){
      state.t = T1;
      if (state.playing){ updateHUD(); updateCard(EVENTS[state.cur]); updateListSel(); drawChart(); fxEvent(state.cur); showCard(true); setPlaying(false); }
    }
    renderTimeline();
  }
  function updateFx(dt, now){
    var glowK = opts.glow ? opts.glowStrength : 0;
    for (var i = 0; i < evSprites.length; i++){
      var es = evSprites[i], m = es.mat;
      var target = i === state.cur ? 0.95 : (i < state.cur ? 0.4 : 0);
      if (!opts.glow) target *= 0.7;
      m.opacity = lerp(m.opacity, target, Math.min(1, dt * 5));
      var ts = i === state.cur ? 3.4 + 0.55 * Math.sin(now * 3) : 2.4;
      var s = lerp(es.sp.scale.x, Math.max(0.2, ts), Math.min(1, dt * 6));
      es.sp.scale.set(s, s, 1);
      es.sp.visible = m.opacity > 0.012;
    }
    if (evHalo){
      var hk = glowK * (0.74 + 0.26 * Math.sin(now * 2.6)) * 0.8;
      evHalo.material.opacity = lerp(evHalo.material.opacity, hk, Math.min(1, dt * 4));
      var hs = 7.6 + 1.2 * Math.sin(now * 2.2);
      evHalo.scale.set(hs, hs, 1);
      evHalo.visible = evHalo.material.opacity > 0.012;
    }
    if (evRing){
      fx.ringT += dt * 0.95;
      if (fx.ringT < 1 && glowK > 0.02){
        evRing.visible = true;
        var rs = 1.0 + fx.ringT * 9.5;
        evRing.scale.set(rs, rs, 1);
        evRing.material.opacity = (1 - fx.ringT) * 0.85 * glowK;
      } else evRing.visible = false;
    }
    if (evBeam){
      var bt = (state.playing ? 0.2 : 0.5) * glowK;
      fx.beamFade = lerp(fx.beamFade, bt, Math.min(1, dt * 2.2));
      evBeam.material.opacity = fx.beamFade * (0.75 + 0.25 * Math.sin(now * 4));
      evBeam.visible = evBeam.material.opacity > 0.012;
    }
  }
  var lastNow = 0;
  /* 自适应分辨率：连续 80 帧平均超过 30ms 就自动降一档像素比，弱机也能保持流畅；
     同时把帧率封顶在 30fps（沙盘镜头缓慢移动，30fps 足够，发热与掉电都能明显下降） */
  var _pr = Math.min(window.devicePixelRatio || 1, 1.5), _acc = 0, _cnt = 0, _lastDraw = 0;
  function loop(now){
    requestAnimationFrame(loop);
    if (!state.open || state.fallback) { lastNow = 0; _lastDraw = 0; _acc = 0; _cnt = 0; return; }
    if (now - _lastDraw < 31) return;
    var raw = _lastDraw ? now - _lastDraw : 16;
    var dt = raw / 1000;
    if (!(dt > 0) || dt > 0.08) dt = 0.016;
    _lastDraw = now;
    lastNow = now;
    var sec = now / 1000;
    tickTimeline(dt);
    updateFx(dt, sec);
    if (terrainMesh){
      var k = 1 - Math.pow(0.02, dt);
      cam.tx = lerp(cam.tx, camGoal.tx, k); cam.ty = lerp(cam.ty, camGoal.ty, k); cam.tz = lerp(cam.tz, camGoal.tz, k);
      cam.theta = lerp(cam.theta, camGoal.theta, k); cam.phi = lerp(cam.phi, camGoal.phi, k); cam.dist = lerp(cam.dist, camGoal.dist, k);
      applyCam();
      updateRoutes();
      updateLabels();
      updateParticles(dt, sec);
      renderer.render(scene, camera);
      if (raw > 0 && raw < 250){
        _acc += raw; _cnt++;
        if (_cnt >= 40){
          var avg = _acc / _cnt; _acc = 0; _cnt = 0;
          /* 30fps 封顶后正常帧间隔约 33ms，超过 44ms 说明真的渲染不过来 */
          if (avg > 44 && _pr > 0.76){
            _pr = Math.max(0.75, _pr - 0.25);
            renderer.setPixelRatio(_pr);
            renderer.setSize(VW, VH, false);
          }
        }
      }
    }
  }

  /* ---------------- 设置面板联动 ---------------- */
  function syncOptUI(){
    var ins = document.querySelectorAll('[data-opt]');
    for (var i = 0; i < ins.length; i++){
      var el = ins[i], k = el.getAttribute('data-opt');
      if (el.type === 'checkbox') el.checked = !!opts[k];
      else el.value = opts[k];
    }
    var ls = document.querySelectorAll('[data-layer]');
    for (var j = 0; j < ls.length; j++){
      var le = ls[j], lk = le.getAttribute('data-layer');
      le.checked = !!opts.layers[lk];
    }
  }
  function onOptChange(name){
    if (name === 'terrain'){
      if (terrainMesh) terrainMesh.scale.y = opts.terrain;
      if (lineGroup) lineGroup.scale.y = opts.terrain;
      if (evSprites.length) placeFx();
    }
    if (name === 'brightness' && renderer){
      renderer.toneMappingExposure = 1.02 * opts.brightness;
    }
  }
  function bindUI(){
    var play = $('sbPlay');
    play.addEventListener('click', function(){
      if (!state.started){ startTour(true); return; }
      if (state.t >= T1 - 0.001){ state.t = T0; state.cur = 0; state.silentT = 0; updateHUD(); updateCard(EVENTS[0]); updateListSel(); drawChart(); fxEvent(0); flyToEvent(EVENTS[0]); showCard(!state.silent); }
      setPlaying(!state.playing);
    });
    $('sbPrev').addEventListener('click', function(){ if (!state.started) startTour(true); prevEvent(); });
    $('sbNext').addEventListener('click', function(){ if (!state.started) startTour(true); nextEvent(); });
    $('sbCardNext').addEventListener('click', function(){ nextEvent(); });
    $('sbCardClose').addEventListener('click', function(){ showCard(false); });
    $('sbChapter').addEventListener('click', function(){ nextEvent(); });
    $('sbChronBtn').addEventListener('click', function(){ if ($('sbChron').classList.contains('open')) closeDrawers(); else openDrawer($('sbChron')); });
    $('sbCfgBtn').addEventListener('click', function(){ if ($('sbCfg').classList.contains('open')) closeDrawers(); else openDrawer($('sbCfg')); });
    $('sbChronClose').addEventListener('click', closeDrawers);
    $('sbCfgClose').addEventListener('click', closeDrawers);
    $('sbMask').addEventListener('click', closeDrawers);
    $('atlasClose').addEventListener('click', closeAtlas);
    $('sbStart').addEventListener('click', function(){ startTour(true); });
    $('sbSilent').addEventListener('click', function(){ startTour(false); });
    $('sbModeBtn').addEventListener('click', reopenIntro);
    $('sbViewGlobal').addEventListener('click', viewGlobal);
    $('sbViewTop').addEventListener('click', viewTop);
    $('sbViewReset').addEventListener('click', resetView);
    /* 时间轴拖动 */
    var track = $('sbTrack');
    function trackTime(clientX){
      var r = track.getBoundingClientRect();
      var f = clamp((clientX - r.left) / (r.width || 1), 0, 1);
      return T0 + f * (T1 - T0);
    }
    function scrubTo(t){
      state.silentT = 0;
      state.t = clamp(t, T0, T1);
      var idx = 0;
      for (var i = 0; i < EVENTS.length; i++){ if (EVENTS[i].y <= state.t + 1e-4) idx = i; else break; }
      if (idx !== state.cur){
        state.cur = idx;
        updateHUD(); updateCard(EVENTS[idx]); updateListSel(); drawChart(); fxEvent(idx);
        if (opts.follow) flyToEvent(EVENTS[idx]);
      } else updateHUDTime();
      renderTimeline();
    }
    track.addEventListener('pointerdown', function(e){
      if (e.target && e.target.classList && e.target.classList.contains('sb-tick')) return;
      e.preventDefault();
      state.scrubbing = true; setPlaying(false);
      try { track.setPointerCapture(e.pointerId); } catch (err) {}
      scrubTo(trackTime(e.clientX));
    });
    track.addEventListener('pointermove', function(e){ if (state.scrubbing) scrubTo(trackTime(e.clientX)); });
    function endScrub(){ state.scrubbing = false; }
    track.addEventListener('pointerup', function(e){ if (state.scrubbing){ scrubTo(trackTime(e.clientX)); endScrub(); } });
    track.addEventListener('pointercancel', endScrub);
    $('sbTicks').addEventListener('click', function(e){
      var i = e.target && e.target.getAttribute && e.target.getAttribute('data-i');
      if (i != null && i !== ''){ jumpTo(+i, true); }
    });
    /* 速度 */
    var sp = $('sbSpeed');
    sp.addEventListener('input', function(){ state.speed = parseFloat(sp.value) || 2.5; $('sbSpeedVal').textContent = state.speed.toFixed(1); });
    /* 设置项 */
    var ins = document.querySelectorAll('[data-opt]');
    for (var i = 0; i < ins.length; i++){
      (function(el){
        var k = el.getAttribute('data-opt');
        if (el.type === 'checkbox'){
          el.addEventListener('change', function(){ opts[k] = el.checked; onOptChange(k); });
        } else {
          el.addEventListener('input', function(){ opts[k] = parseFloat(el.value); onOptChange(k); });
        }
      })(ins[i]);
    }
    var ls = document.querySelectorAll('[data-layer]');
    for (var j = 0; j < ls.length; j++){
      (function(el){
        var k = el.getAttribute('data-layer');
        el.addEventListener('change', function(){ opts.layers[k] = el.checked; });
      })(ls[j]);
    }
    syncOptUI();
    document.addEventListener('keydown', function(e){
      if (!state.open) return;
      if (e.key === 'Escape'){
        if ($('sbChron').classList.contains('open') || $('sbCfg').classList.contains('open')) closeDrawers();
        else closeAtlas();
      }
      if (e.key === ' ' && state.started && e.target === document.body){
        e.preventDefault(); setPlaying(!state.playing);
      }
    });
  }

  /* ---------------- 开场 / 开关 ---------------- */
  function startTour(pauseAtEvents){
    var resuming = state.started;
    $('sbIntro').classList.add('hide');
    state.silent = !pauseAtEvents;
    syncOptUI();
    state.silentT = 0;
    if (!resuming){
      state.started = true;
      state.t = EVENTS[0].y; state.cur = 0;
      updateHUD(); updateCard(EVENTS[0]); updateListSel(); drawChart(); renderTimeline();
      fxEvent(0);
      if (opts.follow) flyToEvent(EVENTS[0]);
    } else {
      state.t = EVENTS[state.cur].y;
      updateHUDTime();
    }
    /* 开始巡礼：展示事件卡并自动连播（设置里勾了「事件自动暂停」则停在首幕）；静默浏览：不显示事件卡，自动连播 */
    if (pauseAtEvents){ showCard(true); setPlaying(!opts.autoPause); }
    else { showCard(false); setPlaying(true); }
  }
  function reopenIntro(){
    if (!state.started) return;
    setPlaying(false);
    closeDrawers();
    $('sbIntroNote').textContent = '已保留当前进度 · 重新选择：开始巡礼（展示史实卡）/ 静默浏览（隐藏史实卡，每约 3 秒推进一幕）';
    $('sbIntro').classList.remove('hide');
  }

  var uiBound = false;
  function setIntroBusy(b){
    $('sbIntro').setAttribute('aria-busy', b ? 'true' : 'false');
  }
  function openAtlas(){
    state.open = true;
    $('atlas').classList.add('on');
    $('atlas').setAttribute('aria-hidden', 'false');
    $('stage').classList.add('sb-open');
    if (window.__carPause) window.__carPause();
    if (window.__dustStop) window.__dustStop();
    if (!uiBound){
      uiBound = true;
      buildList(); buildTicks(); bindUI();
      updateHUD(); updateCard(EVENTS[0]); updateListSel(); drawChart(); renderTimeline();
      $('sbHudDate').textContent = '1890年';
    } else if (state.started){
      /* 再次进入：按当前浏览方式恢复事件卡（退出时卡片状态已被清掉） */
      showCard(!state.silent);
    }
    if (!state.inited){
      state.inited = true;
      /* 首次进入：先亮出全屏“正在构建”提示，把主线程让出来一帧，再同步建地形/省界/路线，
         用户看到的是明确的加载提示而不是卡死 */
      $('sbLoading').classList.add('on');
      setIntroBusy(true);
      var boot = function(){
        try {
          init3D();
        } catch (err){
          state.fallback = true;
          $('sbFallback').classList.add('on');
          $('sbLoading').classList.remove('on');
          $('sbIntro').classList.add('hide');
          closeDrawers();
          setIntroBusy(false);
          return;
        }
        state.started = false;
        $('sbLoading').classList.remove('on');
        setIntroBusy(false);
        $('sbIntro').classList.remove('hide');
      };
      if (window.requestAnimationFrame) requestAnimationFrame(function(){ setTimeout(boot, 40); });
      else setTimeout(boot, 60);
      lastNow = 0; _lastDraw = 0;
      return;
    }
    lastNow = 0; _lastDraw = 0;
  }
  function closeAtlas(){
    state.open = false;
    setPlaying(false);
    closeDrawers();
    $('sbCard').classList.remove('show');
    state.cardOpen = false;
    var ch = $('sbChapter'); if (ch) ch.classList.remove('on');
    $('atlas').classList.remove('on');
    $('atlas').setAttribute('aria-hidden', 'true');
    $('stage').classList.remove('sb-open');
    if (window.__carResume) window.__carResume();
    if (window.__dustStart) window.__dustStart();
  }
  window.__atlasOpen = openAtlas;
  window.openAtlas = openAtlas;
  window.closeAtlas = closeAtlas;
})();
