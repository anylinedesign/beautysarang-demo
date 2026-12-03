/* 서브페이지 스크롤 연출 엔진 (멜론 6.0 캠페인 문법, 라이브러리 없음)
   - enter: IntersectionObserver 로 한 번 .ms-in
   - progress: 스크롤 + rAF 로 구간 진행률(0~1)을 계산해 --ms-p 와 상태 클래스를 바꾼다(되돌아가면 원상태)
   - 마크업은 건드리지 않고 기존 컴포넌트(.page-hero, .definition, .check-list …)에 역할을 붙인다 */
(function () {
  "use strict";
  var d = document;
  var root = d.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window) || d.body.classList.contains("page-home")) return;

  var wide = window.matchMedia("(min-width: 1024px)");
  function all(sel, scope) { return Array.prototype.slice.call((scope || d).querySelectorAll(sel)); }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function index(list) { list.forEach(function (el, i) { el.style.setProperty("--i", i); }); }

  var progress = []; /* {el, fn(p, rect, vh)} */
  var enterIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("ms-in");
      enterIO.unobserve(e.target);
      if (e.target._msEnter) e.target._msEnter();
    });
  }, { rootMargin: "0px 0px -14% 0px", threshold: 0.12 });
  function onEnter(el, fn) { el._msEnter = fn; enterIO.observe(el); }

  /* ---------- ① 히어로 ---------- */
  var hero = d.querySelector(".page-hero");
  if (hero) {
    var lines = all("h1, .lead, .hero-price, .hero-actions, .form-hint", hero);
    lines.forEach(function (el, i) { el.classList.add("ms-line"); el.style.setProperty("--i", i); });
    ["dots", "capsule", "lines"].forEach(function (name) {
      var s = d.createElement("span");
      s.className = "ms-deco ms-deco--" + name;
      s.setAttribute("aria-hidden", "true");
      hero.appendChild(s);
    });
    if (!hero.classList.contains("page-hero--compact")) {
      var arrow = d.createElement("span");
      arrow.className = "ms-arrow";
      arrow.setAttribute("aria-hidden", "true");
      hero.appendChild(arrow);
    }
    progress.push({ el: hero, fn: function (p, rect) {
      hero.style.setProperty("--ms-p", clamp(-rect.top / Math.max(rect.height, 1)).toFixed(3));
    } });
  }

  /* ---------- ② 정의문 sticky 문장 ---------- */
  all("main .definition").forEach(function (def) {
    var sec = def.closest("section");
    var box = def.parentElement;
    if (!sec || !box) return;
    var others = Array.prototype.filter.call(box.children, function (c) {
      return c !== def && !c.classList.contains("visually-hidden");
    });
    if (others.length) return; /* 정의문만 있는 섹션에서만 */
    var words = [];
    var walker = d.createTreeWalker(def, NodeFilter.SHOW_TEXT);
    var nodes = [];
    var n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (tn) {
      var frag = d.createDocumentFragment();
      tn.nodeValue.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(d.createTextNode(part)); return; }
        var s = d.createElement("span");
        s.className = "ms-w";
        if (/뷰티사랑넷/.test(part)) s.classList.add("is-key");
        s.textContent = part;
        words.push(s);
        frag.appendChild(s);
      });
      tn.parentNode.replaceChild(frag, tn);
    });
    sec.classList.add("ms-statement");
    var shown = 0; /* 한 번 칠해진 단어는 되돌리지 않는다 (스크롤 뒤에도 문장이 남도록) */
    progress.push({ el: sec, fn: function (p, rect, vh) {
      if (shown >= words.length || rect.top > vh * 0.45) return;
      var t = clamp(-rect.top / Math.max(rect.height - vh, 1)); /* 고정 구간 진행률 */
      var lit = Math.round(clamp((t - 0.04) / 0.62) * words.length);
      if (rect.bottom < vh) lit = words.length; /* 빠르게 지나쳐도 전부 칠해 둔다 */
      for (; shown < lit; shown++) words[shown].classList.add("is-on");
    }, always: true });
  });

  /* ---------- ③~⑪ 섹션별 역할 ---------- */
  all("main > .section, main > section.section").forEach(function (sec) {
    if (sec.classList.contains("ms-statement")) return;
    sec.classList.add("ms-scene");
    onEnter(sec);
  });

  all(".check-list").forEach(function (ul) {
    ul.classList.add("ms-chips");
    index(all(":scope > li", ul));
  });

  var DELAYS = [100, 300, 200, 500, 400, 600, 150, 350, 250, 450];
  all(".feature-list, .card-grid, .pain-list, .criteria-list, .price-cards ~ .price-notes, .history, .ind-grid").forEach(function (list) {
    if (list.closest(".page-hero")) return;
    list.classList.add("ms-rise");
    all(":scope > *", list).forEach(function (el, i) { el.style.setProperty("--d", DELAYS[i % DELAYS.length] + "ms"); });
    onEnter(list, function () { setTimeout(function () { list.classList.add("ms-done"); }, 1500); });
  });

  all("ol.steps").forEach(function (ol) {
    ol.classList.add("ms-steps");
    var items = all(":scope > li", ol);
    progress.push({ el: ol, fn: function (p, rect, vh) {
      var line = vh * 0.62;
      ol.style.setProperty("--ms-p", clamp((line - rect.top) / Math.max(rect.height, 1)).toFixed(3));
      items.forEach(function (li) { li.classList.toggle("is-on", li.getBoundingClientRect().top + 30 < line); });
    } });
  });

  all(".table-wrap").forEach(function (wrap) {
    wrap.classList.add("ms-table");
    index(all("tbody tr", wrap));
    onEnter(wrap);
  });

  all(".price-cards, .ind-price").forEach(function (box) {
    box.classList.add("ms-price");
    onEnter(box, function () { all(".price data, .ind-price__amount", box).forEach(countUp); });
  });

  all(".faq .container, .related-links, .link-group").forEach(function (list) {
    var items = all(":scope > details, :scope > li, :scope > .faq-item", list);
    if (!items.length) return;
    list.classList.add("ms-list");
    index(items);
    onEnter(list);
  });

  all(".cta-band").forEach(function (band) { onEnter(band); });

  /* 숫자 카운트업: 첫 번째 "12,345" 꼴 숫자를 60단계로 올린다 (최종값은 HTML 그대로) */
  function countUp(el) {
    var walker = d.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    var tn;
    while ((tn = walker.nextNode())) {
      var m = tn.nodeValue.match(/\d{1,3}(,\d{3})+/);
      if (!m) continue;
      var span = d.createElement("span");
      span.className = "ms-num";
      var rest = tn.splitText(m.index);
      rest.nodeValue = rest.nodeValue.slice(m[0].length);
      tn.parentNode.insertBefore(span, rest);
      var to = parseInt(m[0].replace(/,/g, ""), 10);
      var from = Math.round(to * 0.34 / 100) * 100;
      var start = null;
      span.textContent = m[0];
      span.setAttribute("aria-label", m[0]);
      (function tick(now) {
        if (start === null) start = now;
        var k = clamp((now - start) / 1000);
        var eased = 1 - Math.pow(1 - k, 3);
        var v = Math.round((from + (to - from) * eased) / 100) * 100;
        span.textContent = (k >= 1 ? to : v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        if (k < 1) requestAnimationFrame(tick);
      })(performance.now());
      return;
    }
  }

  /* ---------- ⑦ 프로그램 화면 마스크 축소 ---------- */
  all("main section").forEach(function (sec) {
    var figs = all(".screen-figure", sec);
    if (!figs.length) return;
    if (figs.length > 1 || !wide.matches) {
      sec.classList.add("ms-zoom");
      figs.forEach(function (f, i) { f.style.setProperty("--i-d", i * 150 + "ms"); });
      return;
    }
    var fig = figs[0];
    var img = fig.querySelector("img");
    if (!img) return;
    var win = d.createElement("div");
    win.className = "ms-mask__win";
    img.parentNode.insertBefore(win, img);
    win.appendChild(img);
    img.loading = "eager";
    sec.classList.remove("ms-scene");
    sec.classList.add("ms-mask");
    function measure() {
      var vw = root.clientWidth, vh = window.innerHeight;
      var ratio = (img.naturalHeight || +img.getAttribute("height") || 656) / (img.naturalWidth || +img.getAttribute("width") || 1162);
      var w = Math.min(1080, vw * 0.74);
      var h = w * ratio;
      var maxH = vh * 0.6;
      if (h > maxH) { h = maxH; w = h / ratio; }
      sec.style.setProperty("--fw", w + "px");
      sec.style.setProperty("--fh", h + "px");
      sec.style.setProperty("--fx", (vw - w) / 2 + "px");
      sec.style.setProperty("--fy", Math.max(vh * 0.22, (vh - h) / 2 + vh * 0.02) + "px");
    }
    measure();
    img.addEventListener("load", measure);
    window.addEventListener("resize", measure);
    progress.push({ el: sec, fn: function (p, rect, vh) {
      var t = clamp(-rect.top / Math.max(rect.height - vh, 1));
      sec.classList.toggle("ms-fit", t >= 0.3);
      sec.classList.toggle("ms-cap", t >= 0.42);
    } });
  });

  /* ---------- ⑩ 마퀴 ---------- */
  var cta = d.querySelector(".cta-band");
  var names = all(".classic-gnb .gnb__sub a, .classic-gnb a").map(function (a) { return a.textContent.replace(/\s+/g, " ").trim(); })
    .filter(function (t, i, arr) { return t && t.length <= 12 && arr.indexOf(t) === i; }).slice(0, 14);
  if (cta && names.length >= 6) {
    var band = d.createElement("div");
    band.className = "ms-marquee";
    band.setAttribute("aria-hidden", "true");
    [names.slice(0, Math.ceil(names.length / 2)), names.slice(Math.ceil(names.length / 2))].forEach(function (row) {
      var r = d.createElement("div");
      r.className = "ms-marquee__row";
      for (var k = 0; k < 4; k++) row.forEach(function (t) { var s = d.createElement("span"); s.textContent = t; r.appendChild(s); });
      band.appendChild(r);
    });
    cta.parentNode.insertBefore(band, cta);
    new IntersectionObserver(function (es) { es.forEach(function (e) { band.classList.toggle("ms-vis", e.isIntersecting); }); }).observe(band);
  }

  /* ---------- 가동 ---------- */
  root.classList.add("ms-on");
  var ticking = false;
  function run() {
    ticking = false;
    var vh = window.innerHeight;
    progress.forEach(function (item) {
      var rect = item.el.getBoundingClientRect();
      if ((rect.bottom < -vh && !item.always) || rect.top > vh * 2) return;
      item.fn(clamp((vh - rect.top) / (rect.height + vh)), rect, vh);
    });
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(run); } }
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  run();
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      if (hero) {
        hero.classList.add("ms-ready");
        setTimeout(function () { hero.classList.add("ms-settled"); }, 1500);
      }
    });
  });
})();
