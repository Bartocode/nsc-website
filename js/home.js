/* NSC — home page choreography */
import { initHero } from './hero.js';

const { reduced, finePointer } = window.NSC;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const desktop = matchMedia('(min-width: 861px)');

/* ---------- split manifesto into words ---------- */
$$('[data-split]').forEach((el) => {
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((w) => {
          if (!w.trim()) { frag.appendChild(document.createTextNode(w)); return; }
          const s = document.createElement('span'); s.className = 'w'; s.textContent = w; frag.appendChild(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) { if (n.classList.contains('serif')) n.classList.add('w'); else walk(n); }
    });
  };
  walk(el);
});

/* ---------- hero 3D ---------- */
let hero = null;
const heroReady = initHero($('.hero-canvas')).then((h) => (hero = h)).catch((e) => { console.warn('WebGL hero failed', e); $('.hero-canvas').style.background = 'url(assets/back.jpg) center/cover'; });

/* ---------- preloader ---------- */
const loader = $('.loader');
const seen = NSCStore.session.get('nsc-seen');
function runLoader() {
  return new Promise((resolve) => {
    if (reduced) { loader.remove(); resolve(); return; }
    const count = $('[data-count]'), fill = $('.loader-mark .fill');
    const o = { v: 0 };
    const tl = gsap.timeline({ onComplete: resolve });
    tl.to(o, { v: 100, duration: seen ? .7 : 2.2, ease: 'power2.inOut', onUpdate: () => {
      count.textContent = String(Math.round(o.v)).padStart(3, '0');
      fill.style.clipPath = `inset(0 ${100 - o.v}% 0 0)`;
    } });
    tl.add(() => heroReady);  // never block too long: hero resolves quickly
    tl.to('.loader-mark', { scale: 1.08, duration: .5, ease: 'power2.in' }, '+=.1');
    tl.to(loader, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, '-=.15');
    tl.set(loader, { display: 'none' });
    NSCStore.session.set('nsc-seen', 1);
  });
}
gsap.set(loader, { clipPath: 'inset(0 0 0% 0)' });
NSC.lenis && NSC.lenis.stop();
history.scrollRestoration = 'manual'; scrollTo(0, 0);

runLoader().then(() => {
  NSC.lenis && NSC.lenis.start();
  if (reduced) return;
  gsap.from('.hero-wordmark .line-mask>span', { yPercent: 105, duration: 1.6, ease: 'expo.out' });
  gsap.from('[data-hero-in]', { y: 40, opacity: 0, duration: 1.4, ease: 'expo.out', stagger: .1, delay: .25 });
  gsap.from('.hud', { opacity: 0, duration: 1.2, delay: .6 });
});

/* ---------- hero scroll ---------- */
const alt = $('[data-alt]'), temp = $('[data-temp]');
ScrollTrigger.create({
  trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true,
  onUpdate: (s) => {
    hero && hero.setProgress(s.progress);
    alt.textContent = Math.round(2140 + s.progress * 1072).toLocaleString('de-DE');
    temp.textContent = '−' + Math.round(8 + s.progress * 9);
  }
});
ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: () => '+=' + innerHeight * 1.6, onToggle: (s) => hero && hero.setActive(s.isActive) });
if (!reduced) {
  gsap.to('.hero-wordmark', { yPercent: -60, scale: .85, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero-row, .hud', { y: -120, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '20% top', end: '70% top', scrub: true } });
}

/* ---------- reveals ---------- */
NSC.reveals();
if (!reduced) {
  gsap.to('.manifesto-text .w', { opacity: 1, stagger: .08, ease: 'none', scrollTrigger: { trigger: '.manifesto-text', start: 'top 80%', end: 'bottom 45%', scrub: true } });
} else $$('.manifesto-text .w').forEach((w) => (w.style.opacity = 1));

/* ---------- marquee driven by scroll velocity ---------- */
(() => {
  const track = $('.marquee-track'); let x = 0, boost = 0, dir = 1;
  ScrollTrigger.create({ onUpdate: (s) => { boost = Math.min(12, Math.abs(s.getVelocity()) / 220); dir = s.direction; } });
  gsap.ticker.add(() => {
    const half = track.scrollWidth / 2;
    x -= (1.1 + boost) * dir; boost *= .92;
    if (x < -half) x += half; if (x > 0) x -= half;
    track.style.transform = `translate3d(${x}px,0,0)`;
  });
})();

/* ---------- drop: horizontal gallery ---------- */
ScrollTrigger.matchMedia({
  '(min-width: 861px)': () => {
    const track = $('.drop-track');
    const dist = () => track.scrollWidth - innerWidth;
    const tween = gsap.to(track, { x: () => -dist(), ease: 'none',
      scrollTrigger: { trigger: '.drop', pin: '.drop-pin', scrub: 1, end: () => '+=' + dist(), invalidateOnRefresh: true,
        onUpdate: (s) => gsap.set('.drop-progress i', { scaleX: s.progress }) } });
    $$('.panel img').forEach((img) => {
      gsap.fromTo(img, { xPercent: -8 }, { xPercent: 8, ease: 'none', scrollTrigger: { trigger: img.closest('.panel'), containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
    });
    $$('.panel').forEach((p) => {
      gsap.from(p, { clipPath: 'inset(12% 0 12% 0)', ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left right', end: 'left 55%', scrub: true } });
    });
  },
  '(max-width: 860px)': () => {
    $$('.panel').forEach((p) => {
      gsap.from(p, { clipPath: 'inset(18% 8% 18% 8%)', duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: p, start: 'top 85%' } });
      gsap.fromTo(p.querySelector('img'), { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: p, scrub: true } });
    });
  }
});

/* ---------- 360° vest, scroll-scrubbed ---------- */
(() => {
  const holder = $('.spin-canvas'); let vest = null, loading = false;
  const deg = $('[data-deg]');
  const callouts = $$('.callout');
  const ranges = [[.05, .3], [.3, .55], [.55, .8], [.78, 1.01]];
  const load = () => {
    if (loading) return; loading = true;
    import('./vest.js').then(({ createVest }) => createVest(holder, { autoRotate: false, interactive: false, distance: innerWidth < 861 ? 8.2 : 5.6, targetY: innerWidth < 861 ? .5 : .22, startYaw: -.5 }))
      .then((v) => { vest = v; v.setYaw(-.5); gsap.from(holder, { opacity: 0, scale: .9, duration: 1.6, ease: 'expo.out' }); })
      .catch((e) => { console.warn('vest failed', e); holder.innerHTML = '<img src="assets/front.jpg" style="height:100%;margin:auto;object-fit:contain;opacity:.8">'; });
  };
  ScrollTrigger.create({ trigger: '.spin', start: 'top bottom+=60%', once: true, onEnter: load });
  ScrollTrigger.create({
    trigger: '.spin', pin: '.spin-pin', start: 'top top', end: '+=260%', scrub: true,
    onUpdate: (s) => {
      const p = s.progress;
      vest && vest.setYaw(-.5 + p * Math.PI * 2);
      deg.textContent = String(Math.round(p * 360)).padStart(3, '0') + '°';
      callouts.forEach((c, i) => {
        const [a, b] = ranges[i];
        const k = Math.max(0, Math.min(1, Math.min((p - a) / .06, (b - p) / .06)));
        c.style.opacity = k; c.style.transform = `translateY(${(1 - k) * 20}px)`;
      });
    }
  });
  if (!reduced) gsap.fromTo('.spin-bigtext', { xPercent: 10 }, { xPercent: -10, ease: 'none', scrollTrigger: { trigger: '.spin', start: 'top top', end: '+=260%', scrub: true } });
})();

/* ---------- detail cards tilt ---------- */
if (finePointer && !reduced) {
  $$('[data-tilt]').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      gsap.to(card, { rotateY: (x - .5) * 12, rotateX: -(y - .5) * 12, transformPerspective: 900, duration: .6, ease: 'power3.out' });
      card.style.setProperty('--gx', x * 100 + '%'); card.style.setProperty('--gy', y * 100 + '%');
    });
    card.addEventListener('pointerleave', () => gsap.to(card, { rotateY: 0, rotateX: 0, duration: 1, ease: 'elastic.out(1,.5)' }));
  });
}
gsap.from('.dcard', { y: 80, opacity: 0, duration: 1.4, ease: 'expo.out', stagger: .12, scrollTrigger: { trigger: '.details-grid', start: 'top 85%' } });

/* ---------- newsletter (demo, stays in this browser) ---------- */
$('.next-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = e.target.querySelector('input').value;
  NSCStore.local.set('nsc-drop02', v);
  $('.next-ok').textContent = 'Du bist auf der Liste. Wir melden uns zu Drop 02.';
  e.target.reset();
});

/* ---------- footer wordmark ---------- */
if (!reduced) gsap.from('.footer-word .mark', { yPercent: 70, opacity: 0, ease: 'expo.out', duration: 1.6, scrollTrigger: { trigger: '.footer-word', start: 'top 95%' } });

addEventListener('load', () => ScrollTrigger.refresh());
