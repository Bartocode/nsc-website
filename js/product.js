/* NSC — product page: 3D configurator + buy box */
import { createVest } from './vest.js';

const { PRODUCTS, Bag, euro, reduced } = window.NSC;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const P = PRODUCTS['summit-vest'];

const state = { color: location.hash === '#onyx' ? 'onyx' : 'arctic', size: null, qty: 1 };
const stage = $('.stage');

/* ---------- 3D ---------- */
let vest = null;
const hs = Object.fromEntries($$('.hotspot').map((h) => [h.dataset.h, h]));
createVest(stage, {
  color: state.color, autoRotate: true, interactive: true, startYaw: -.55,
  distance: innerWidth < 961 ? 6.4 : 6.2,
  anchors: [
    { id: 'logo', part: 'torso', th: .5, v: .8 },
    { id: 'zip', part: 'torso', th: 0, v: .42 },
    { id: 'hood', part: 'hood', al: .92, be: Math.PI / 2 },
    { id: 'back', part: 'torso', th: Math.PI + .52, v: .8 }
  ],
  onInteract: () => { $('.stage-hint').style.opacity = 0; },
  onFrame: (list) => list.forEach((a) => {
    const el = hs[a.id]; if (!el) return;
    el.style.transform = `translate(${a.x}px,${a.y}px)`;
    el.classList.toggle('away', !a.visible);
    el.classList.toggle('flip', a.x > stage.clientWidth * .6);
    if (!a.visible) el.classList.remove('open');
  })
}).then((v) => {
  vest = v;
  const cv = stage.querySelector('canvas'); stage.insertBefore(cv, stage.firstChild);
  if (!reduced) gsap.from(cv, { opacity: 0, scale: .92, duration: 1.8, ease: 'expo.out' });
}).catch((e) => {
  console.warn('3D failed', e);
  stage.classList.add('photos'); $('[data-view="3d"]').remove();
});

$$('.hotspot>button').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  const h = b.parentNode, open = !h.classList.contains('open');
  $$('.hotspot').forEach((x) => x.classList.remove('open'));
  h.classList.toggle('open', open);
}));
stage.addEventListener('pointerdown', () => $$('.hotspot').forEach((x) => x.classList.remove('open')));
$$('[data-zoom]').forEach((b) => b.addEventListener('click', () => vest && vest.zoom(+b.dataset.zoom)));
$$('[data-view]').forEach((b) => b.addEventListener('click', () => {
  $$('[data-view]').forEach((x) => x.classList.toggle('on', x === b));
  stage.classList.toggle('photos', b.dataset.view === 'photos');
}));
$('[data-spin]').addEventListener('click', () => vest && vest.nudge(.55));

/* ---------- colour ---------- */
function setColor(c, fromUser) {
  state.color = c;
  $$('.swatch').forEach((s) => s.classList.toggle('on', s.dataset.color === c));
  $('[data-color-label]').textContent = P.colors[c].label;
  const soon = !P.colors[c].available;
  $$('[data-add]').forEach((b) => { const l = b.querySelector('[data-add-label]') || b; l.textContent = soon ? 'Vormerken für Drop 02' : 'In den Warenkorb'; });
  $('[data-price]').textContent = soon ? 'Drop 02 — bald' : euro(P.price);
  stage.style.background = c === 'onyx' ? 'radial-gradient(90% 70% at 50% 55%,#2a2e33 0%,#0b0c0e 70%)' : '';
  if (vest && fromUser) vest.setColor(c);
  meta();
}
$$('.swatch').forEach((s) => s.addEventListener('click', () => setColor(s.dataset.color, true)));

/* ---------- sizes ---------- */
const sizesEl = $('.sizes');
sizesEl.innerHTML = P.sizes.map((s) => `<button class="size" data-size="${s}">${s}</button>`).join('');
$$('.size').forEach((b) => b.addEventListener('click', () => {
  state.size = b.dataset.size;
  $$('.size').forEach((x) => x.classList.toggle('on', x === b));
  $('[data-size-label]').textContent = state.size;
  const m = $('.size-msg'); m.classList.remove('err'); m.textContent = 'Größe ' + state.size + ' — sofort verfügbar';
  if (!reduced) gsap.fromTo(b, { scale: .9 }, { scale: 1, duration: .6, ease: 'elastic.out(1,.5)' });
  meta();
}));
function meta() { $('[data-sticky-meta]').textContent = P.colors[state.color].label + ' · ' + (state.size ? 'Größe ' + state.size : 'Größe wählen'); }

const guide = () => NSC.openModal(`<span class="kicker">Summit Vest</span><h3>Größentabelle</h3><p>Richtwerte in cm, gemessen am Körper. Die finalen Maße folgen mit dem Produktionsmuster.</p>
  <table><tr><th>Größe</th><th>Brust</th><th>Taille</th><th>Körpergröße</th></tr>
  <tr><td>S</td><td>88–94</td><td>76–82</td><td>165–172</td></tr><tr><td>M</td><td>95–101</td><td>83–89</td><td>172–178</td></tr>
  <tr><td>L</td><td>102–108</td><td>90–96</td><td>178–184</td></tr><tr><td>XL</td><td>109–116</td><td>97–104</td><td>184–190</td></tr>
  <tr><td>XXL</td><td>117–124</td><td>105–112</td><td>188–195</td></tr></table>`);
$('[data-guide]').addEventListener('click', guide);
if (location.hash === '#size') setTimeout(guide, 900);

/* ---------- qty + add ---------- */
$$('[data-qd]').forEach((b) => b.addEventListener('click', () => { state.qty = Math.max(1, Math.min(9, state.qty + +b.dataset.qd)); $('[data-qty]').textContent = state.qty; }));
$$('[data-add]').forEach((btn) => btn.addEventListener('click', () => {
  if (!P.colors[state.color].available) {
    NSC.openModal(`<span class="kicker">Drop 02 — Onyx</span><h3>Summit Vest in Schwarz</h3><p>Die schwarze Version kommt mit Drop 02. Trag dich ein, dann bekommst du als Erstes Bescheid.</p>
      <form class="next-form" style="margin-top:26px" onsubmit="event.preventDefault();NSCStore.local.set('nsc-drop02',this.querySelector('input').value);NSC.closeAll();NSC.toast('Vorgemerkt für Drop 02.');"><input type="email" required placeholder="Deine E-Mail"><button class="btn" type="submit">Vormerken</button></form>`);
    return;
  }
  if (!state.size) {
    const m = $('.size-msg'); m.textContent = 'Bitte wähle zuerst eine Größe.'; m.classList.add('err');
    sizesEl.classList.remove('shake'); void sizesEl.offsetWidth; sizesEl.classList.add('shake');
    if (innerWidth < 961) (NSC.lenis ? NSC.lenis.scrollTo('#size', { offset: -120 }) : $('#size').scrollIntoView({ behavior: 'smooth' }));
    return;
  }
  Bag.add('summit-vest', state.color, state.size, state.qty);
  const lbl = $('[data-add-label]'); lbl.textContent = 'Hinzugefügt ✓';
  vest && vest.nudge(.35);
  setTimeout(() => { NSC.openDrawer(); lbl.textContent = 'In den Warenkorb'; }, 650);
}));

/* ---------- accordions ---------- */
$$('.acc>button').forEach((b) => b.addEventListener('click', () => { b.parentNode.classList.toggle('open'); setTimeout(() => ScrollTrigger.refresh(), 650); }));

/* ---------- sticky mobile buy bar ---------- */
const sticky = $('.sticky-buy');
new IntersectionObserver(([e]) => sticky.classList.toggle('show', !e.isIntersecting && e.boundingClientRect.top < 0)).observe($('.qty-row'));

/* ---------- intro + reveals ---------- */
setColor(state.color, false);
NSC.reveals();
if (!reduced) {
  gsap.from('.buy > *', { y: 40, opacity: 0, duration: 1.3, ease: 'expo.out', stagger: .06, delay: .2 });
  $$('.gallery figure').forEach((f) => gsap.from(f, { clipPath: 'inset(15% 0 15% 0)', duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: f, start: 'top 88%' } }));
  gsap.from('.footer-word .mark', { yPercent: 70, opacity: 0, ease: 'expo.out', duration: 1.6, scrollTrigger: { trigger: '.footer-word', start: 'top 95%' } });
}
