// 메인 페이지 첫 화면 슬라이드와 핵심과제 목록
// 슬라이드: 화살표·점·옆으로 밀기로 넘기고, 3.5초마다 저절로 넘어가요.
// 마우스를 올리거나 안에 초점이 있으면 멈추고, 기기에서 움직임 줄이기를 켰으면 저절로 넘기지 않아요.
(function () {
  var root = document.querySelector('.hero-slider');
  if (root) {
    var slides = [].slice.call(root.querySelectorAll('.slide'));
    var dots = [].slice.call(root.querySelectorAll('.slide-dots button'));
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var cur = 0, timer = null;
    var show = function (n) {
      cur = (n + slides.length) % slides.length;
      slides.forEach(function (s, i) { s.classList.toggle('is-on', i === cur); s.inert = i !== cur; });
      dots.forEach(function (d, i) { d.setAttribute('aria-current', i === cur ? 'true' : 'false'); });
    };
    var stop = function () { clearInterval(timer); timer = null; };
    var play = function () { stop(); if (!still) timer = setInterval(function () { show(cur + 1); }, 3500); };
    var go = function (n) { show(n); play(); };
    root.querySelector('.slide-arrow.prev').addEventListener('click', function () { go(cur - 1); });
    root.querySelector('.slide-arrow.next').addEventListener('click', function () { go(cur + 1); });
    dots.forEach(function (d, i) { d.addEventListener('click', function () { go(i); }); });
    root.addEventListener('mouseenter', stop);
    root.addEventListener('mouseleave', play);
    root.addEventListener('focusin', stop);
    root.addEventListener('focusout', play);
    var x0 = null;
    root.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1));
    });
    show(0);
    play();
  }

  // 핵심과제: 왼쪽 목록을 누르면 오른쪽 설명이 바뀌어요
  var tabs = [].slice.call(document.querySelectorAll('.cp-tab'));
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      tabs.forEach(function (x) {
        var on = x === t;
        x.setAttribute('aria-selected', on ? 'true' : 'false');
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      });
    });
  });
})();
