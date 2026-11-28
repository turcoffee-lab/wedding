/* Длинный кадр. Скрипты сайта. */
document.documentElement.classList.add('js');

/* ===== НАСТРОЙКИ ФОРМЫ ===== */
var FORM_ENDPOINT = '';              // 'send.php' на хостинге с PHP. Пусто = Web3Forms (если указан ключ ниже) или почтовая программа
var FORM_EMAIL = 'servag@mail.ru'; // ЗАМЕНИТЬ: реальная почта
var WEB3FORMS_KEY = 'd4fbbbb5-5b68-4e27-8248-d929d9444bdc';              // Access Key из письма Web3Forms. Достаточно вставить ключ, FORM_ENDPOINT трогать не нужно
var FORM_SUBJECT = 'Заявка с сайта «Длинный кадр»: свадебная съёмка'; // ЗАМЕНИТЬ: тема письма (название сайта)

(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ===== Время суток: часы в шапке и цвет под шапкой ===== */
  var barEl = $('#bar'), clock = $('#clock');
  var bands = $$('[data-time]');
  var anchors = []; // {y: середина блока на странице, t: минуты}
  var glowEl = null, glowY = null; // свет за курсором: элемент и последняя позиция мыши
  var moments = $$('.band').filter(function (b) { return $('.moment', b); }); // блоки дня для навигации
  var stops = [], maxScroll = 1, ticks = [], navEl = null, navTime = null, lastCur = -2;

  function toMin(s) { var p = s.split(':'); return (+p[0]) * 60 + (+p[1]); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function measure() {
    var top = window.scrollY;
    anchors = bands.map(function (b) {
      var r = b.getBoundingClientRect();
      return { el: b, y: r.top + top + r.height / 2, top: r.top + top, bottom: r.bottom + top, t: toMin(b.getAttribute('data-time')) };
    });
    /* Куда прокручивать к каждому блоку дня и где на линии под шапкой стоит его засечка */
    maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    stops = moments.map(function (b) {
      return Math.max(0, Math.min(maxScroll, b.getBoundingClientRect().top + top + 16));
    });
    placeTicks();
  }

  function placeTicks() {
    ticks.forEach(function (t, i) { t.style.left = (stops[i] / maxScroll * 100).toFixed(2) + '%'; });
  }

  function update() {
    if (!anchors.length) return;
    var y = window.scrollY + window.innerHeight * 0.5;
    var t;
    if (y <= anchors[0].y) { t = anchors[0].t; }
    else if (y >= anchors[anchors.length - 1].y) { t = anchors[anchors.length - 1].t; }
    else {
      for (var i = 0; i < anchors.length - 1; i++) {
        var a = anchors[i], b = anchors[i + 1];
        if (y >= a.y && y <= b.y) { t = a.t + (b.t - a.t) * (y - a.y) / (b.y - a.y); break; }
      }
    }
    t = Math.round(t) % 1440;
    if (navTime === null) clock.textContent = pad(Math.floor(t / 60)) + ':' + pad(t % 60);

    /* Какой блок сейчас под шапкой: от него зависят цвет шапки и её фон */
    var yb = window.scrollY + 32, cur = anchors[0].el;
    for (var j = 0; j < anchors.length; j++) { if (anchors[j].top <= yb) cur = anchors[j].el; }
    var tone = cur.getAttribute('data-tone') || 'light';
    if (barEl.getAttribute('data-tone') !== tone) barEl.setAttribute('data-tone', tone);
    var bg = getComputedStyle(cur).getPropertyValue('--bg').trim();
    if (bg) document.documentElement.style.setProperty('--cur-bg', bg);

    /* Тонкая линия под шапкой: сколько дня уже прошло */
    var total = document.documentElement.scrollHeight - window.innerHeight;
    barEl.style.setProperty('--p', total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)).toFixed(4) : 0);
    pickGlow();

    /* Засечки: пройденные светлее, текущая выделена */
    if (ticks.length) {
      var ys = window.scrollY + 40, c = -1;
      for (var k = 0; k < ticks.length; k++) {
        var past = stops[k] <= ys;
        if (past) c = k;
        ticks[k].classList.toggle('is-past', past);
      }
      if (c !== lastCur) {
        ticks.forEach(function (tk, n) {
          tk.classList.toggle('is-cur', n === c);
          if (n === c) tk.setAttribute('aria-current', 'location'); else tk.removeAttribute('aria-current');
        });
        lastCur = c;
      }
    }
  }

  /* Цвет света берём у блока, над которым сейчас курсор */
  function pickGlow() {
    if (!glowEl || glowY === null) return;
    var y = glowY + window.scrollY, band = anchors[0].el;
    for (var i = 0; i < anchors.length; i++) { if (anchors[i].top <= y) band = anchors[i].el; }
    var c = getComputedStyle(band).getPropertyValue('--glow').trim();
    if (c && glowEl.getAttribute('data-c') !== c) { glowEl.setAttribute('data-c', c); glowEl.style.setProperty('--glow', c); }
    /* На светлых блоках свет «умножается» на фон (тёмный текст остаётся тёмным), на тёмных — «осветляет» */
    var mode = band.getAttribute('data-tone') === 'dark' ? 'screen' : 'multiply';
    if (glowEl.style.mixBlendMode !== mode) glowEl.style.mixBlendMode = mode;
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; update(); });
  }
  measure(); update();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { measure(); update(); });
  window.addEventListener('load', function () { measure(); update(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); update(); });

  /* ===== Видео ===== */
  var modal = $('#modal'), frame = $('#frame'), closeBtn = $('.modal__close');
  var lastFocus = null;

  function videoSrc(v) {
    v = (v || '').trim();
    if (/^https?:\/\//i.test(v)) return { type: 'iframe', src: v };
    if (/\.(mp4|webm)$/i.test(v)) return { type: 'video', src: v };
    if (/^\d+$/.test(v)) return { type: 'iframe', src: 'https://player.vimeo.com/video/' + v + '?autoplay=1' };
    return { type: 'iframe', src: 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(v) + '?autoplay=1&rel=0' };
  }

  function openVideo(v, opener) {
    var s = videoSrc(v);
    lastFocus = opener || document.activeElement;
    frame.innerHTML = '';
    var el;
    if (s.type === 'video') {
      el = document.createElement('video');
      el.controls = true; el.autoplay = true; el.setAttribute('playsinline', '');
      el.src = s.src;
    } else {
      el = document.createElement('iframe');
      el.src = s.src;
      el.title = 'Свадебный фильм';
      el.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
      el.allowFullscreen = true;
    }
    frame.appendChild(el);
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  }

  function closeVideo() {
    if (modal.hidden) return;
    modal.hidden = true;
    frame.innerHTML = '';
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  $$('.screen[data-video]').forEach(function (b) {
    b.addEventListener('click', function () { openVideo(b.getAttribute('data-video'), b); });
  });
  closeBtn.addEventListener('click', closeVideo);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeVideo(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeVideo();
  });

  /* ===== Видео в блоках дня: открывается на месте, одновременно играет только одно ===== */
  var clips = $$('.clip');

  function stopClip(c) {
    var m = $('iframe,video', c);
    if (m) c.removeChild(m);
    c.classList.remove('is-playing');
  }

  function playClip(c) {
    clips.forEach(function (o) { if (o !== c) stopClip(o); });
    var s = videoSrc(c.getAttribute('data-video'));
    var el;
    if (s.type === 'video') {
      el = document.createElement('video');
      el.controls = true; el.autoplay = true; el.setAttribute('playsinline', '');
      el.src = s.src;
    } else {
      el = document.createElement('iframe');
      el.src = s.src + (/[?&]autoplay=/.test(s.src) ? '' : (s.src.indexOf('?') < 0 ? '?' : '&') + 'autoplay=1');
      el.title = $('.clip__btn', c).getAttribute('aria-label').replace('Смотреть фрагмент: ', 'Фрагмент: ');
      el.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
      el.allowFullscreen = true;
    }
    c.appendChild(el);
    c.classList.add('is-playing');
    if (el.focus) el.focus();
  }

  clips.forEach(function (c) {
    if (!(c.getAttribute('data-video') || '').trim()) { c.hidden = true; return; }
    $('.clip__btn', c).addEventListener('click', function () { playClip(c); });
  });

  /* Плавное появление при прокрутке */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (list) {
      list.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { threshold: 0.15 });
    clips.forEach(function (c) { io.observe(c); });
  } else {
    clips.forEach(function (c) { c.classList.add('is-in'); });
  }

  /* ===== Мышь и палец: мягкие эффекты (отключаются при «уменьшении движения» в системе) ===== */
  var hasMouse = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  var LIFT = 56; /* на телефоне пятно света держим выше кончика пальца, чтобы палец его не закрывал */

  if (!calm) {
    /* Кадры фильма: тёплый блик идёт за курсором или пальцем; с мышью постер ещё слегка сдвигается против курсора */
    $$('.screen, .clip__btn').forEach(function (el) {
      var k = { mx: 0, my: 0, cx: 0, cy: 0, tx: 0, ty: 0, px: 0, py: 0, on: false };

      function frame() {
        k.px += (k.tx - k.px) * 0.09; k.py += (k.ty - k.py) * 0.09;
        k.cx += (k.mx - k.cx) * 0.16; k.cy += (k.my - k.cy) * 0.16;
        el.style.setProperty('--px', k.px.toFixed(2));
        el.style.setProperty('--py', k.py.toFixed(2));
        el.style.setProperty('--mx', k.cx.toFixed(1));
        el.style.setProperty('--my', k.cy.toFixed(1));
        var moving = Math.abs(k.tx - k.px) > 0.02 || Math.abs(k.ty - k.py) > 0.02 ||
                     Math.abs(k.mx - k.cx) > 0.5 || Math.abs(k.my - k.cy) > 0.5;
        if (moving) requestAnimationFrame(frame); else k.on = false;
      }
      function kick() { if (!k.on) { k.on = true; requestAnimationFrame(frame); } }

      el.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        var r = el.getBoundingClientRect();
        k.mx = k.cx = e.clientX - r.left; k.my = k.cy = e.clientY - r.top;
      });
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = e.clientX - r.left, y = e.clientY - r.top;
        if (e.pointerType === 'mouse') {
          k.mx = x; k.my = y;
          k.tx = (0.5 - x / r.width) * 16;
          k.ty = (0.5 - y / r.height) * 9;
        } else {
          k.mx = x; k.my = y - LIFT;
        }
        kick();
      });
      el.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse') return;
        var r = el.getBoundingClientRect();
        k.mx = k.cx = e.clientX - r.left; k.my = k.cy = e.clientY - r.top - LIFT;
        el.style.setProperty('--mx', k.cx.toFixed(1)); el.style.setProperty('--my', k.cy.toFixed(1));
        el.classList.add('is-lit');
      });
      function unlit() { el.classList.remove('is-lit'); }
      el.addEventListener('pointerup', unlit);
      el.addEventListener('pointercancel', unlit);
      el.addEventListener('pointerleave', function () { k.tx = 0; k.ty = 0; kick(); });
    });

    /* Свет по всей странице: мягкое пятно идёт за курсором или пальцем, цвет меняется с временем суток */
    glowEl = document.createElement('div');
    glowEl.className = 'glow';
    glowEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(glowEl);
    var g = { x: 0, y: 0, tx: 0, ty: 0, on: false };
    function glowFrame() {
      g.x += (g.tx - g.x) * 0.12; g.y += (g.ty - g.y) * 0.12;
      glowEl.style.transform = 'translate3d(' + g.x.toFixed(1) + 'px,' + g.y.toFixed(1) + 'px,0)';
      if (Math.abs(g.tx - g.x) > 0.3 || Math.abs(g.ty - g.y) > 0.3) requestAnimationFrame(glowFrame); else g.on = false;
    }
    function glowAt(x, y) {
      if (!glowEl.classList.contains('is-on')) { g.x = g.tx = x; g.y = g.ty = y; glowEl.classList.add('is-on'); }
      g.tx = x; g.ty = y; glowY = y;
      pickGlow();
      if (!g.on) { g.on = true; requestAnimationFrame(glowFrame); }
    }
    function glowOff() { glowEl.classList.remove('is-on'); }

    document.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse') glowAt(e.clientX, e.clientY);
    });
    document.documentElement.addEventListener('mouseleave', glowOff);

    /* Палец: свет идёт за пальцем, пока он на экране, в том числе при прокрутке; потом плавно гаснет */
    function glowTouch(e) {
      var t = e.touches && e.touches[0];
      if (t) glowAt(t.clientX, t.clientY - LIFT);
    }
    document.addEventListener('touchstart', glowTouch, { passive: true });
    document.addEventListener('touchmove', glowTouch, { passive: true });
    document.addEventListener('touchend', function (e) { if (!e.touches.length) glowOff(); }, { passive: true });
    document.addEventListener('touchcancel', glowOff, { passive: true });
  }

  /* Кнопки чуть тянутся к курсору (только с мышью) */
  if (hasMouse && !calm) {
    $$('.bar__cta, .btn').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || b.disabled) return;
        var r = b.getBoundingClientRect();
        var x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
        b.style.translate = (x * 0.14).toFixed(1) + 'px ' + (y * 0.28).toFixed(1) + 'px';
      });
      b.addEventListener('pointerleave', function () { b.style.translate = ''; });
    });
  }

  /* ===== Навигация по дню: засечки на линии под шапкой ===== */
  if (moments.length) {
    var meta = [], tip, tipTime, tipName, head, down = false, lastTouch = 0;

    navEl = document.createElement('nav');
    navEl.className = 'daynav';
    navEl.setAttribute('aria-label', 'Съёмочный день');
    head = document.createElement('span'); head.className = 'daynav__head'; head.setAttribute('aria-hidden', 'true');
    tip = document.createElement('span'); tip.className = 'daynav__tip'; tip.setAttribute('aria-hidden', 'true');
    tipTime = document.createElement('b'); tipName = document.createElement('span'); tipName.className = 't';
    tip.appendChild(tipTime); tip.appendChild(tipName);
    navEl.appendChild(head);

    moments.forEach(function (b, i) {
      var tm = $('time', b), h = $('h3', b);
      var time = tm ? tm.textContent.trim() : b.getAttribute('data-time');
      var title = h ? h.textContent.trim() : '';
      meta.push({ time: time, title: title });
      if (!b.id) b.id = 't' + time.replace(':', '');
      var a = document.createElement('a');
      a.className = 'daynav__t';
      a.href = '#' + b.id;
      a.setAttribute('aria-label', time + ' ' + title);
      a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); go(i); });
      a.addEventListener('focus', function () { if (a.matches(':focus-visible')) { barEl.classList.add('is-nav'); showTip(i, false); } });
      a.addEventListener('blur', hideTip);
      navEl.appendChild(a);
      ticks.push(a);
    });
    navEl.appendChild(tip);
    barEl.appendChild(navEl);

    function go(i) {
      window.scrollTo({ top: stops[i], behavior: calm ? 'auto' : 'smooth' });
    }

    function nearest(clientX) {
      var r = navEl.getBoundingClientRect(), x = clientX - r.left, best = 0, bd = 1e9;
      stops.forEach(function (y, i) {
        var d = Math.abs(y / maxScroll * r.width - x);
        if (d < bd) { bd = d; best = i; }
      });
      return best;
    }

    function showTip(i, touch) {
      var d = meta[i];
      tipTime.textContent = d.time;
      tipName.textContent = d.title;
      tip.classList.toggle('is-touch', !!touch);
      var vw = navEl.clientWidth, w = tip.offsetWidth;
      var x = stops[i] / maxScroll * vw;
      tip.style.left = Math.max(w / 2 + 8, Math.min(vw - w / 2 - 8, x)) + 'px';
      void tip.offsetWidth; /* первое появление без «выезда» сбоку */
      tip.classList.add('is-on');
      ticks.forEach(function (t, k) { t.classList.toggle('is-hot', k === i); });
      if (touch) { navTime = d.time; clock.textContent = d.time; }
    }

    function hideTip() {
      tip.classList.remove('is-on');
      ticks.forEach(function (t) { t.classList.remove('is-hot'); });
      barEl.classList.remove('is-nav');
      if (navTime !== null) { navTime = null; update(); }
    }

    /* Мышь: наведи, увидишь куда попадёшь, кликни */
    navEl.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'mouse') return;
      barEl.classList.add('is-nav'); showTip(nearest(e.clientX), false);
    });
    navEl.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse') showTip(nearest(e.clientX), false);
      else if (down) showTip(nearest(e.clientX), true);
    });
    navEl.addEventListener('pointerleave', function () { if (!down) hideTip(); });
    navEl.addEventListener('click', function (e) {
      if (Date.now() - lastTouch < 700) return;
      go(nearest(e.clientX));
    });

    /* Палец: коснись, веди вдоль линии (время в шапке меняется), отпусти — переход */
    navEl.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;
      down = true;
      try { navEl.setPointerCapture(e.pointerId); } catch (err) {}
      barEl.classList.add('is-nav');
      showTip(nearest(e.clientX), true);
    });
    navEl.addEventListener('pointerup', function (e) {
      if (!down) return;
      down = false;
      var i = nearest(e.clientX);
      lastTouch = Date.now();
      hideTip();
      go(i);
    });
    navEl.addEventListener('pointercancel', function () { down = false; hideTip(); });

    placeTicks();
    update();
  }

  /* ===== Форма ===== */
  var form = $('#form'), statusEl = $('#status');

  function say(text, bad) {
    statusEl.textContent = text;
    statusEl.classList.toggle('is-err', !!bad);
  }

  function validContact(v) {
    v = v.trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return true;
    if (/^@[A-Za-z0-9_]{5,32}$/.test(v)) return true;
    var d = v.replace(/\D/g, '');
    return /^[+\d\s()\-.]+$/.test(v) && d.length >= 6 && d.length <= 15;
  }

  function mark(name, bad) {
    var f = form.elements[name];
    if (f && f.closest) f.closest('.field').classList.toggle('is-bad', !!bad);
  }

  form.addEventListener('input', function (e) {
    if (e.target.closest && e.target.closest('.field')) e.target.closest('.field').classList.remove('is-bad');
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = {
      name: form.elements.name.value.trim(),
      contact: form.elements.contact.value.trim(),
      type: 'Свадьба',
      date: form.elements.date.value,
      message: form.elements.message.value.trim()
    };

    mark('name', false); mark('contact', false);
    if (!data.name) { mark('name', true); say('Укажите имя.', true); form.elements.name.focus(); return; }
    if (!validContact(data.contact)) { mark('contact', true); say('Укажите телефон, email или Telegram вида @name.', true); form.elements.contact.focus(); return; }
    if (!form.elements.consent.checked) { say('Подтвердите согласие на обработку персональных данных.', true); form.elements.consent.focus(); return; }

    /* Ловушка для роботов: ничего не отправляем */
    if (form.elements.website.value) { say('Спасибо! Мы свяжемся с вами в ближайшее время.'); form.reset(); return; }

    /* Дата в привычном виде: 2027-06-12 -> 12.06.2027 */
    var dateRu = data.date ? data.date.split('-').reverse().join('.') : '';

    /* Дата передаётся внутри сообщения, чтобы работало и с send.php, и с Web3Forms */
    var msg = (dateRu ? 'Дата свадьбы: ' + dateRu + '\n' : '') + data.message;

    /* Куда отправлять: свой send.php, либо Web3Forms (достаточно указать ключ), либо почтовая программа */
    var endpoint = FORM_ENDPOINT || (WEB3FORMS_KEY ? 'https://api.web3forms.com/submit' : '');
    var isW3F = endpoint.indexOf('web3forms.com') > -1;
    if (isW3F && !WEB3FORMS_KEY) endpoint = '';

    if (!endpoint) {
      say('Открываем почтовую программу…');
      var body = 'Имя: ' + data.name + '\nКонтакт: ' + data.contact + '\n' + msg;
      window.location.href = 'mailto:' + FORM_EMAIL + '?subject=' + encodeURIComponent('Заявка: свадебная съёмка') + '&body=' + encodeURIComponent(body);
      return;
    }

    var payload;
    if (isW3F) {
      /* Web3Forms: в письме будут тема, имя, контакт, дата и комментарий; если контакт — email, на него можно ответить кнопкой «Ответить» */
      payload = {
        access_key: WEB3FORMS_KEY,
        subject: FORM_SUBJECT,
        from_name: 'Сайт «Длинный кадр»',
        'Имя': data.name,
        'Контакт': data.contact,
        'Дата свадьбы': dateRu || 'не указана',
        message: data.message || '(без комментария)'
      };
      if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.contact)) payload.replyto = data.contact;
    } else {
      payload = { name: data.name, contact: data.contact, type: data.type, message: msg };
    }

    var btn = $('button[type="submit"]', form);
    btn.disabled = true;
    say('Отправляем…');

    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 12000);
    var fail = 'Не удалось отправить. Позвоните или напишите нам: ' + FORM_EMAIL;

    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok && j.ok !== false && j.success !== false) {
          say('Спасибо! Мы свяжемся с вами в ближайшее время.');
          form.reset();
        } else if (isW3F) {
          /* Сообщения Web3Forms на английском, поэтому показываем свои */
          say(r.status === 429 ? 'Слишком много заявок. Позвоните или напишите нам: ' + FORM_EMAIL : fail, true);
        } else if (r.status === 422 || r.status === 429) {
          say(j.error || j.message || fail, true);
        } else {
          say(fail, true);
        }
      });
    }).catch(function () {
      say(fail, true);
    }).then(function () {
      clearTimeout(timer);
      btn.disabled = false;
    });
  });
})();
