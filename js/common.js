/* safe storage: sandboxed frames may block it */
window.NSCStore = (() => {
  const mem = {};
  const st = (t) => ({
    get: (k) => { try { return window[t].getItem(k); } catch (e) { return mem[t + k] ?? null; } },
    set: (k, v) => { try { window[t].setItem(k, v); } catch (e) { mem[t + k] = String(v); } },
    del: (k) => { try { window[t].removeItem(k); } catch (e) { delete mem[t + k]; } }
  });
  return { local: st('localStorage'), session: st('sessionStorage') };
})();
/* NSC — shared UI: smooth scroll, cursor, nav, bag, modals, page wipe */
(function () {
  const root = document.documentElement;
  root.classList.remove('no-js');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) root.classList.add('reduced');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------------- catalog (demo data) ---------------- */
  const PRODUCTS = {
    'summit-vest': {
      name: 'Summit Vest',
      sub: 'Puffer-Weste mit Kunstfell-Kapuze',
      price: 249,
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      colors: {
        arctic: { label: 'Arctic White', hex: '#efeee9', available: true, img: 'assets/front.jpg' },
        onyx: { label: 'Onyx Black', hex: '#131416', available: false, img: 'assets/zipper.jpg' }
      }
    }
  };
  const euro = (n) => '€ ' + n.toLocaleString('de-DE', { minimumFractionDigits: 0 });

  /* ---------------- bag ---------------- */
  const KEY = 'nsc-bag-v1';
  const Bag = {
    items: (() => { try { return JSON.parse(NSCStore.local.get(KEY) || '[]'); } catch (e) { return []; } })(),
    save() { NSCStore.local.set(KEY, JSON.stringify(this.items)); this.render(); },
    count() { return this.items.reduce((a, i) => a + i.qty, 0); },
    total() { return this.items.reduce((a, i) => a + i.qty * i.price, 0); },
    add(id, color, size, qty = 1) {
      const p = PRODUCTS[id];
      const key = id + '|' + color + '|' + size;
      const ex = this.items.find((i) => i.key === key);
      if (ex) ex.qty += qty;
      else this.items.push({ key, id, color, size, qty, price: p.price, name: p.name, colorLabel: p.colors[color].label, img: p.colors[color].img });
      this.save();
    },
    setQty(key, q) {
      const it = this.items.find((i) => i.key === key);
      if (!it) return;
      it.qty = Math.max(0, Math.min(9, q));
      if (!it.qty) this.items = this.items.filter((i) => i.key !== key);
      this.save();
    },
    render() {
      document.querySelectorAll('[data-bag-count]').forEach((el) => {
        el.textContent = this.count();
        if (window.gsap && !reduced) gsap.fromTo(el, { scale: 1.6 }, { scale: 1, duration: .6, ease: 'expo.out' });
      });
      const list = document.querySelector('.drawer-items');
      if (!list) return;
      if (!this.items.length) {
        list.innerHTML = '<div class="drawer-empty"><span class="mark mark-ibex"></span><p>Dein Warenkorb ist noch leer.</p><p style="margin-top:22px"><a class="btn btn-ghost" href="shop.html">Zur Kollektion</a></p></div>';
      } else {
        list.innerHTML = this.items.map((i) => `
          <div class="ditem">
            <img src="${i.img}" alt="">
            <div><h4>${i.name}</h4><p>${i.colorLabel} · Größe ${i.size}</p>
              <div class="qty"><button data-q="-1" data-k="${i.key}" aria-label="weniger">−</button><span>${i.qty}</span><button data-q="1" data-k="${i.key}" aria-label="mehr">+</button></div>
            </div>
            <div style="text-align:right"><b>${euro(i.price * i.qty)}</b><br><button class="rm" data-rm="${i.key}">Entfernen</button></div>
          </div>`).join('');
      }
      const sum = document.querySelector('[data-bag-total]');
      if (sum) sum.textContent = euro(this.total());
      const co = document.querySelector('[data-checkout]');
      if (co) co.disabled = !this.items.length;
    }
  };

  /* ---------------- shared chrome (drawer, modal, toast, cursor) ---------------- */
  document.body.insertAdjacentHTML('beforeend', `
    <div class="scrim"></div>
    <aside class="drawer" aria-label="Warenkorb">
      <div class="drawer-head"><h3>Warenkorb</h3><button class="x" data-close aria-label="Schließen"></button></div>
      <div class="drawer-items"></div>
      <div class="drawer-foot">
        <div class="drawer-sum"><span>Zwischensumme</span><span data-bag-total>€ 0</span></div>
        <small>Versand &amp; Steuern werden an der Kasse berechnet.</small>
        <button class="btn" data-checkout>Zur Kasse <span class="arr"></span></button>
      </div>
    </aside>
    <div class="modal" id="modal" role="dialog" aria-modal="true"><button class="x" data-close aria-label="Schließen"></button><div class="modal-body"></div></div>
    <div class="lightbox"><img alt=""></div>
    <div class="toast"></div>
    <div class="wipe"><span class="mark mark-nsc"></span></div>
    <div class="grain"></div>
    <div class="cursor"><div class="cursor-dot"></div><div class="cursor-ring"><span></span></div></div>`);

  const scrim = document.querySelector('.scrim');
  const drawer = document.querySelector('.drawer');
  const modal = document.getElementById('modal');
  const lightbox = document.querySelector('.lightbox');
  let lenis = null;

  function lock(on) { if (lenis) on ? lenis.stop() : lenis.start(); }
  function openDrawer() { closeAll(); drawer.classList.add('on'); scrim.classList.add('on'); lock(true); }
  function openModal(html) { closeAll(); modal.querySelector('.modal-body').innerHTML = html; modal.classList.add('on'); scrim.classList.add('on'); lock(true); }
  function closeAll() { [drawer, modal, scrim, lightbox].forEach((e) => e.classList.remove('on')); lock(false); }
  function toast(msg) {
    const t = document.querySelector('.toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2600);
  }
  function openLightbox(src) { lightbox.querySelector('img').src = src; lightbox.classList.add('on'); lock(true); }

  scrim.addEventListener('click', closeAll);
  lightbox.addEventListener('click', closeAll);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-close]')) closeAll();
    if (t.closest('[data-open-bag]')) { e.preventDefault(); openDrawer(); }
    const q = t.closest('[data-q]'); if (q) { const it = Bag.items.find((i) => i.key === q.dataset.k); Bag.setQty(q.dataset.k, it.qty + +q.dataset.q); }
    const rm = t.closest('[data-rm]'); if (rm) Bag.setQty(rm.dataset.rm, 0);
    if (t.closest('[data-checkout]')) {
      openModal(`<span class="kicker">Demo-Shop</span><h3>Kasse folgt zum Launch</h3>
        <p>Das ist die Vorschau des NSC-Shops. Größe, Farbe und Warenkorb funktionieren schon. Die echte Bezahlung wird zum Launch von Drop 01 freigeschaltet.</p>
        <p style="margin-top:14px">Im Warenkorb: <b style="color:var(--snow)">${Bag.count()} Artikel · ${euro(Bag.total())}</b></p>
        <p style="margin-top:26px"><button class="btn" data-close>Alles klar</button></p>`);
    }
    const lb = t.closest('[data-lightbox]'); if (lb) openLightbox(lb.dataset.lightbox);
  });

  /* ---------------- nav ---------------- */
  const burger = document.querySelector('.nav-burger');
  if (burger) burger.addEventListener('click', () => root.classList.toggle('menu-open'));
  document.querySelectorAll('.mobile-menu a').forEach((a) => a.addEventListener('click', () => root.classList.remove('menu-open')));

  /* ---------------- smooth scroll ---------------- */
  if (window.Lenis && !reduced) {
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 1, smoothWheel: true });
    if (window.ScrollTrigger) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
    document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const el = document.querySelector(a.getAttribute('href'));
      if (el) { e.preventDefault(); lenis.scrollTo(el, { duration: 1.6 }); }
    }));
  }
  if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ---------------- cursor ---------------- */
  if (finePointer && !reduced) {
    root.classList.add('has-cursor');
    const c = document.querySelector('.cursor');
    const dot = c.querySelector('.cursor-dot'), ring = c.querySelector('.cursor-ring'), label = ring.querySelector('span');
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; dot.style.transform = `translate(${mx}px,${my}px)`; });
    (function loop() { rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16; ring.style.transform = `translate(${rx}px,${ry}px)`; requestAnimationFrame(loop); })();
    document.addEventListener('pointerover', (e) => {
      const l = e.target.closest('[data-cursor]');
      const a = e.target.closest('a,button,input,label');
      c.classList.toggle('is-label', !!l);
      c.classList.toggle('is-link', !l && !!a);
      if (l) label.textContent = l.dataset.cursor;
    });
    document.addEventListener('pointerleave', () => { c.style.opacity = 0; });
    document.addEventListener('pointerenter', () => { c.style.opacity = 1; });
  }

  /* ---------------- magnetic buttons ---------------- */
  if (finePointer && !reduced) {
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.28, y = (e.clientY - r.top - r.height / 2) * 0.38;
        el.style.transform = `translate(${x}px,${y}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------------- generic reveals ---------------- */
  function reveals() {
    if (!window.gsap || reduced) return;
    gsap.utils.toArray('[data-reveal]').forEach((el) => {
      gsap.to(el, { opacity: 1, y: 0, duration: 1.3, ease: 'expo.out', delay: +(el.dataset.reveal || 0),
        scrollTrigger: { trigger: el, start: 'top 88%' } });
    });
    gsap.utils.toArray('.line-mask>span').forEach((el) => {
      gsap.from(el, { yPercent: 110, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el.parentNode, start: 'top 90%' } });
    });
  }

  /* ---------------- page wipe transitions ---------------- */
  const wipe = document.querySelector('.wipe');
  if (window.gsap && !reduced) {
    if (NSCStore.session.get('nsc-wipe')) {
      NSCStore.session.del('nsc-wipe');
      gsap.set(wipe, { scaleY: 1, transformOrigin: 'top' });
      gsap.to(wipe, { scaleY: 0, duration: 1, ease: 'expo.inOut', delay: .15 });
    }
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a || a.target || e.metaKey || e.ctrlKey) return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto')) return;
      e.preventDefault();
      NSCStore.session.set('nsc-wipe', 1);
      gsap.set(wipe, { transformOrigin: 'bottom' });
      gsap.timeline({ onComplete: () => (location.href = href) })
        .to(wipe, { scaleY: 1, duration: .8, ease: 'expo.inOut' })
        .to(wipe.querySelector('.mark'), { opacity: 1, duration: .3 }, '-=.25');
    });
    addEventListener('pageshow', (e) => { if (e.persisted) gsap.set(wipe, { scaleY: 0 }); });
  }

  Bag.render();
  window.NSC = { PRODUCTS, Bag, euro, openDrawer, openModal, closeAll, toast, openLightbox, reveals, reduced, finePointer, get lenis() { return lenis; } };
})();
