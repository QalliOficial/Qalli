/* QALLI - tienda (frontend). Vanilla JS, rutas por hash. Todos los datos vienen de la API (PostgreSQL). */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CSRF = $('meta[name=csrf-token]').content;
const P = {
 home:'<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
 heart:'<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
 user:'<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
 cart:'<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
 search:'<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
 back:'<polyline points="15 18 9 12 15 6"/>', right:'<polyline points="9 18 15 12 9 6"/>',
 share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
 trash:'<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m5 0V4a2 2 0 0 1 2-2h0a2 2 0 0 1 2 2v2"/>',
 truck:'<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
 shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>',
 plus:'<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', minus:'<line x1="5" y1="12" x2="19" y2="12"/>',
 check:'<polyline points="20 6 9 17 4 12"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
 pin:'<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
 card:'<rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
 ticket:'<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
 help:'<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
 box:'<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
 xc:'<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
 star:'<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
 out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
 cam:'<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
 wallet:'<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>'
};
const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24">${P[n]}</svg>`;

// ---------- estado ----------
const S = { user: null, settings: {}, categories: [], banners: [], cart: [], favs: new Set(), buyNow: null, after: null, timer: null };
try { S.cart = JSON.parse(localStorage.getItem('qalli_cart') || '[]'); } catch { S.cart = []; }
const money = n => `${S.settings.currency || 'S/'} ${Number(n).toFixed(2)}`;
const cartCount = () => S.cart.reduce((a, i) => a + i.quantity, 0);

async function api(path, opts = {}) {
  const o = { method: opts.method || 'GET', headers: { 'X-CSRFToken': CSRF }, credentials: 'same-origin' };
  if (opts.body instanceof FormData) o.body = opts.body;
  else if (opts.body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(opts.body); }
  let r;
  try { r = await fetch(path, o); } catch { throw new Error('Sin conexión con el servidor. Intenta de nuevo.'); }
  let d = {}; try { d = await r.json(); } catch {}
  if (!r.ok) { const e = new Error(d.error || 'Ocurrió un error.'); e.status = r.status; e.data = d; throw e; }
  return d;
}
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400); }
function confirmBox(title, text, ok = 'Aceptar') {
  return new Promise(res => {
    const m = $('#modal'); m.hidden = false;
    m.innerHTML = `<div class="box"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="acts"><button class="btn g" data-v="0">Cancelar</button><button class="btn k" data-v="1">${esc(ok)}</button></div></div>`;
    m.onclick = e => { const b = e.target.closest('[data-v]'); if (b || e.target === m) { m.hidden = true; m.innerHTML = ''; res(b && b.dataset.v === '1'); } };
  });
}
const spinner = '<div class="spin"></div>';

// ---------- carrito (local + sincronizado al servidor si hay sesión) ----------
let syncT;
function saveCart() {
  localStorage.setItem('qalli_cart', JSON.stringify(S.cart));
  if (S.user) { clearTimeout(syncT); syncT = setTimeout(() => api('/api/cart', { method: 'PUT', body: { items: S.cart } }).catch(() => {}), 400); }
}
function addToCart(pid, vid, qty = 1) {
  const it = S.cart.find(i => i.product_id === pid && (i.variant_id || null) === (vid || null));
  if (it) { it.quantity = Math.min(99, it.quantity + qty); it.selected = true; } else S.cart.push({ product_id: pid, variant_id: vid || null, quantity: qty, selected: true });
  saveCart();
}
async function mergeServerCart() {
  try {
    const { items } = await api('/api/cart');
    for (const s of items) {
      const l = S.cart.find(i => i.product_id === s.product_id && (i.variant_id || null) === (s.variant_id || null));
      if (l) l.quantity = Math.min(99, Math.max(l.quantity, s.quantity)); else S.cart.push(s);
    }
    localStorage.setItem('qalli_cart', JSON.stringify(S.cart));
    await api('/api/cart', { method: 'PUT', body: { items: S.cart } });
  } catch {}
}
async function loadFavs() { try { const d = await api('/api/favorites'); S.favs = new Set(d.ids); } catch {} }
async function afterLogin(user) {
  S.user = user; await mergeServerCart(); await loadFavs();
  const go = S.after || '#/cuenta'; S.after = null; location.hash = go; render();
}

// ---------- componentes ----------
const logoHtml = () => S.settings.logo_url ? `<img src="${esc(S.settings.logo_url)}" alt="${esc(S.settings.store_name)}">` : esc(S.settings.store_name || 'QALLI');
const cartBtn = (cls = '') => `<button class="ib" data-go="#/carrito" aria-label="Carrito">${ic('cart')}${cartCount() ? `<span class="badge ${cls}">${cartCount()}</span>` : ''}</button>`;
function hdWhite(title, right = '') { return `<div class="hd white"><div class="bar"><button class="ib" data-back aria-label="Regresar">${ic('back')}</button><h1>${esc(title)}</h1>${right || '<span class="ib"></span>'}</div></div>`; }
function hdYellow(title, right = '', tall = false) { return `<div class="hd ${tall ? 'tall' : ''}"><div class="bar"><button class="ib" data-back aria-label="Regresar">${ic('back')}</button><h1>${esc(title)}</h1>${right || '<span class="ib"></span>'}</div></div>`; }
function card(p, opts = {}) {
  const heart = opts.heart ? `<button class="heart ${S.favs.has(p.id) ? 'on' : ''}" data-fav="${p.id}" aria-label="Favorito">${ic('heart')}</button>` : '';
  return `<article class="card" data-go="#/producto/${p.id}"><div class="im">${p.image ? `<img loading="lazy" src="${esc(p.image)}" alt="${esc(p.name)}">` : ''}${p.discount ? `<span class="tag">-${p.discount}%</span>` : ''}${heart}${p.stock <= 0 ? '<div class="soldout">Agotado</div>' : ''}</div>
  <div class="nm">${esc(p.name)}</div><div class="pr"><div><span class="price">${money(p.price)}</span>${p.old_price ? `<span class="old">${money(p.old_price)}</span>` : ''}</div>
  ${opts.cartIcon ? `<button class="mini" data-quick="${p.id}" aria-label="Agregar al carrito">${ic('cart')}</button>` : ''}</div></article>`;
}
function navBar(active) {
  const it = [['home', 'Inicio', '#/'], ['grid', 'Categorías', '#/categorias'], ['heart', 'Favoritos', '#/favoritos'], ['cart', 'Carrito', '#/carrito'], ['user', 'Mi cuenta', '#/cuenta']];
  return `<nav class="nav">${it.map(([i, l, h]) => `<button class="${active === h ? 'on' : ''}" data-go="${h}">${ic(i, active === h && i === 'heart' ? 'fill' : '')}<span>${l}</span>${i === 'cart' && cartCount() ? `<span class="badge">${cartCount()}</span>` : ''}</button>`).join('')}</nav>`;
}
const empty = (icon, text, btn = '') => `<div class="empty">${ic(icon)}<p>${text}</p>${btn}</div>`;
const fmtDate = iso => new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' });

// ---------- pantallas ----------
const R = {};
R.home = async () => {
  const [deals, feat] = await Promise.all([api('/api/products?deals=1'), api('/api/products?featured=1')]);
  let list = deals.items; if (!list.length) list = feat.items; if (!list.length) list = (await api('/api/products')).items;
  const main = S.banners.filter(b => b.kind === 'main'), sec = S.banners.filter(b => b.kind === 'secondary');
  const bn = main.map(b => `<a class="bn" href="${esc(b.link)}"><div class="t"><h2>${esc(b.title)}</h2>${b.badge ? `<div class="hasta">${esc(b.subtitle || '')} <span class="chip">${esc(b.badge)}</span></div>` : `<div class="hasta">${esc(b.subtitle || '')}</div>`}<span class="go">${esc(b.button_text || 'Comprar ahora')} ${ic('right')}</span></div><div class="pic">${b.image_url ? `<img src="${esc(b.image_url)}" alt="">` : ''}</div></a>`).join('');
  const circles = S.categories.filter(c => c.name !== 'Más categorías').slice(0, 4).map(c => `<div class="circ" data-go="#/categoria/${c.id}"><div class="c">${c.image_url ? `<img src="${esc(c.image_url)}" alt="">` : `<b>${esc(c.name[0])}</b>`}</div><span>${esc(c.name.split(' ')[0])}</span></div>`).join('');
  return { nav: '#/', html: `<div class="screen"><div class="hd home"><div class="bar"><div class="logo">${logoHtml()}</div>${cartBtn()}</div>
   <form class="search" data-search>${ic('search')}<input name="q" placeholder="Buscar productos..." autocomplete="off" aria-label="Buscar"></form>
   ${main.length ? `<div class="banners" id="bns">${bn}</div><div class="dots" id="bdots">${main.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}</div>
   <div class="circles">${circles}</div>
   ${sec.length ? `<div class="sbanners">${sec.map(b => `<a href="${esc(b.link)}"><b>${esc(b.title)}</b>${b.image_url ? `<img src="${esc(b.image_url)}" alt="">` : ''}</a>`).join('')}</div>` : ''}
   <div class="sec"><h3>Ofertas del día</h3><a href="#/ofertas">Ver todo ${ic('right')}</a></div>
   ${list.length ? `<div class="grid">${list.map(p => card(p, { cartIcon: true })).join('')}</div>` : empty('box', 'Aún no hay productos publicados.')}
  </div>${navBar('#/')}`, after() {
    const el = $('#bns'); if (!el || main.length < 2) { if (el) {} return; }
    const dots = [...$('#bdots').children]; let i = 0;
    el.addEventListener('scroll', () => { const k = Math.round(el.scrollLeft / el.clientWidth); dots.forEach((d, j) => d.classList.toggle('on', j === k)); i = k; });
    S.timer = setInterval(() => { i = (i + 1) % main.length; el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' }); }, 5000);
  } };
};
R.categorias = async () => {
  const tiles = S.categories.map(c => c.name === 'Más categorías'
    ? `<div class="cat" style="background:${esc(c.bg_color)}" data-go="#/buscar"><div class="dots3">•••</div><b>${esc(c.name)}</b></div>`
    : `<div class="cat" style="background:${esc(c.bg_color)}" data-go="#/categoria/${c.id}">${c.image_url ? `<img loading="lazy" src="${esc(c.image_url)}" alt="">` : '<div class="dots3"></div>'}<b>${esc(c.name)}</b></div>`).join('');
  return { nav: '#/categorias', html: `<div class="screen">${hdWhite('Categorías', `<button class="ib" data-go="#/buscar" aria-label="Buscar">${ic('search')}</button>`)}<div class="cats">${tiles || empty('grid', 'Sin categorías.')}</div></div>${navBar('#/categorias')}` };
};
function listing(params) {
  return async () => {
    const st = { q: params.q || '', cat: params.cat || '', sort: params.sort || 'new', deals: params.deals || '', page: 1, items: [], pages: 1 };
    const title = params.title || (st.cat ? (S.categories.find(c => String(c.id) === String(st.cat)) || {}).name : st.deals ? 'Ofertas' : st.q ? `"${st.q}"` : 'Buscar');
    return { nav: '#/categorias', html: `<div class="screen">${hdWhite(title)}
     <div class="hd white" style="border:0;padding-top:4px"><form class="search" style="background:var(--g);margin-top:0" data-search>${ic('search')}<input name="q" value="${esc(st.q)}" placeholder="Buscar productos..." aria-label="Buscar"></form></div>
     <div class="filters"><select id="fcat" aria-label="Categoría"><option value="">Todas las categorías</option>${S.categories.map(c => `<option value="${c.id}" ${String(c.id) === String(st.cat) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <select id="fsort" aria-label="Ordenar"><option value="new">Más nuevos</option><option value="price_asc">Precio: menor a mayor</option><option value="price_desc">Precio: mayor a menor</option><option value="discount">Mayor descuento</option><option value="popular">Más vendidos</option></select>
      <button class="pill ${st.deals ? 'on' : ''}" id="fdeals">En oferta</button></div>
     <div id="res" style="margin-top:14px"></div></div>${navBar('#/categorias')}`, after() {
      $('#fsort').value = st.sort;
      const load = async (reset) => {
        if (reset) { st.page = 1; st.items = []; $('#res').innerHTML = spinner; }
        const qs = new URLSearchParams({ page: st.page, sort: st.sort }); if (st.q) qs.set('q', st.q); if (st.cat) qs.set('category', st.cat); if (st.deals) qs.set('deals', '1');
        const d = await api('/api/products?' + qs); st.items.push(...d.items); st.pages = d.pages;
        $('#res').innerHTML = st.items.length ? `<div class="grid">${st.items.map(p => card(p, { heart: true, cartIcon: true })).join('')}</div>${st.page < st.pages ? '<button class="more" id="more">Ver más</button>' : ''}` : empty('search', 'No encontramos productos con esos filtros.');
        const m = $('#more'); if (m) m.onclick = () => { st.page++; load(false); };
      };
      $('#fcat').onchange = e => { st.cat = e.target.value; load(true); };
      $('#fsort').onchange = e => { st.sort = e.target.value; load(true); };
      $('#fdeals').onclick = e => { st.deals = st.deals ? '' : '1'; e.target.classList.toggle('on', !!st.deals); load(true); };
      load(true).catch(e => toast(e.message));
    } };
  };
}
R.producto = async (id) => {
  const p = await api('/api/products/' + id);
  const colors = [...new Map(p.variants.filter(v => v.color).map(v => [v.color, v])).values()];
  const sizes = [...new Set(p.variants.filter(v => v.size).map(v => v.size))];
  const sel = { color: colors[0] ? colors[0].color : null, size: null };
  const pick = () => p.variants.find(v => (v.color || null) === sel.color && (v.size || null) === sel.size) || null;
  const html = `<div class="screen" style="padding-bottom:30px"><div class="pd"><div class="gal"><div class="sl" id="sl">${p.images.length ? p.images.map(u => `<img src="${esc(u)}" alt="${esc(p.name)}">`).join('') : '<div style="flex:0 0 100%;aspect-ratio:1/.95"></div>'}</div>
    <div class="top"><button class="fb" data-back aria-label="Regresar">${ic('back')}</button><div class="r"><button class="fb ${S.favs.has(p.id) ? 'on' : ''}" data-fav="${p.id}" aria-label="Favorito">${ic('heart')}</button><button class="fb" id="share" aria-label="Compartir">${ic('share')}</button><button class="fb" data-go="#/carrito" aria-label="Carrito">${ic('cart')}${cartCount() ? `<span class="badge">${cartCount()}</span>` : ''}</button></div></div>
    ${p.images.length > 1 ? `<span class="cnt" id="cnt">1/${p.images.length}</span>` : ''}</div>
   <div class="info"><div class="pline"><span class="price">${money(p.price)}</span>${p.old_price ? `<span class="old">${money(p.old_price)}</span><span class="off">-${p.discount}%</span>` : ''}</div>
    <h2>${esc(p.name)}</h2><div class="rate">${ic('star')}<b style="color:var(--ink)">${p.rating.toFixed(1)}</b><span>(${p.sold >= 1000 ? (p.sold / 1000).toFixed(1) + 'k' : p.sold} vendidos)</span></div>
    <div class="perks"><span>${ic('truck')}${p.free_shipping ? 'Envío gratis' : 'Envío a domicilio'}</span><span>${ic('shield')}Devolución fácil</span></div>
    ${colors.length ? `<div class="lbl">Color: <span id="clab">${esc(sel.color)}</span></div><div class="opts" id="colors">${colors.map(v => `<button class="sw ${v.color === sel.color ? 'on' : ''}" data-color="${esc(v.color)}" title="${esc(v.color)}">${v.image_url ? `<img src="${esc(v.image_url)}" alt="">` : `<i style="background:${esc(v.color_hex || '#ccc')}"></i>`}</button>`).join('')}</div>` : ''}
    ${sizes.length ? `<div class="lbl">Talla / variante: <span id="slab">elige una</span></div><div class="opts" id="sizes">${sizes.map(s => `<button class="sz" data-size="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}
    <div class="stockn" id="stockn"></div>
    <button class="btn y" id="addc">${ic('cart')} Agregar al carrito</button><button class="btn k" id="buy">Comprar ahora</button>
    ${p.description ? `<div class="desc">${esc(p.description)}</div>` : ''}</div></div></div>`;
  return { nav: '#/categorias', html, after() {
    const sl = $('#sl'); if (sl && $('#cnt')) sl.onscroll = () => { $('#cnt').textContent = `${Math.round(sl.scrollLeft / sl.clientWidth) + 1}/${p.images.length}`; };
    $('#share').onclick = async () => { const url = location.href; try { if (navigator.share) await navigator.share({ title: p.name, url }); else { await navigator.clipboard.writeText(url); toast('Enlace copiado'); } } catch {} };
    const refresh = () => {
      const v = pick(); let stock = p.stock;
      if (p.variants.length) {
        document.querySelectorAll('[data-size]').forEach(b => { const vv = p.variants.find(x => (x.color || null) === sel.color && x.size === b.dataset.size); b.classList.toggle('on', b.dataset.size === sel.size); b.classList.toggle('out', !vv || vv.stock <= 0); });
        document.querySelectorAll('[data-color]').forEach(b => { b.classList.toggle('on', b.dataset.color === sel.color); b.classList.toggle('out', !p.variants.some(x => x.color === b.dataset.color && x.stock > 0)); });
        stock = v ? v.stock : null;
      }
      $('#stockn').textContent = stock === null ? '' : stock > 0 ? (stock <= 5 ? `¡Solo quedan ${stock}!` : `${stock} disponibles`) : 'Agotado';
      if (v && v.image_url) { const i = p.images.indexOf(v.image_url); if (i >= 0 && sl) sl.scrollTo({ left: i * sl.clientWidth, behavior: 'smooth' }); }
    };
    const need = () => {
      if (p.variants.length) { const v = pick(); if (sizes.length && !sel.size) { toast('Elige una talla o variante'); return null; } if (!v) { toast('Esa combinación no está disponible'); return null; } if (v.stock <= 0) { toast('Agotado'); return null; } return v.id; }
      if (p.stock <= 0) { toast('Agotado'); return null; } return 0;
    };
    document.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { sel.color = b.dataset.color; $('#clab').textContent = sel.color; refresh(); });
    document.querySelectorAll('[data-size]').forEach(b => b.onclick = () => { sel.size = b.dataset.size; $('#slab').textContent = sel.size; refresh(); });
    $('#addc').onclick = () => { const v = need(); if (v === null) return; addToCart(p.id, v || null); toast('Agregado al carrito'); const cb = $('.fb[data-go="#/carrito"]'); let bd = cb.querySelector('.badge'); if (!bd) { bd = document.createElement('span'); bd.className = 'badge'; cb.appendChild(bd); } bd.textContent = cartCount(); };
    $('#buy').onclick = () => { const v = need(); if (v === null) return; S.buyNow = [{ product_id: p.id, variant_id: v || null, quantity: 1, selected: true }]; location.hash = '#/checkout'; };
    refresh();
  } };
};
R.carrito = async () => {
  const head = hdYellow('Mi carrito', `<button class="ib" id="clr" aria-label="Eliminar seleccionados">${ic('trash')}</button>`, true);
  if (!S.cart.length) return { nav: '#/carrito', html: `<div class="screen">${head}<div class="sheet">${empty('cart', 'Tu carrito está vacío.', '<a class="btn y" style="max-width:240px;margin:18px auto 0;text-decoration:none" href="#/">Ir a comprar</a>')}</div></div>${navBar('#/carrito')}`, after() { $('#clr').onclick = () => toast('No hay productos en el carrito'); } };
  const sel = S.cart.filter(i => i.selected);
  const [all, tot] = await Promise.all([api('/api/cart/quote', { method: 'POST', body: { items: S.cart } }), sel.length ? api('/api/cart/quote', { method: 'POST', body: { items: sel } }) : Promise.resolve({ subtotal: 0, shipping: 0, total: 0, problems: [] })]);
  const key = (p, v) => `${p}:${v || 0}`; const byKey = new Map(all.lines.map(l => [key(l.product_id, l.variant_id), l]));
  const rows = S.cart.map(it => { const l = byKey.get(key(it.product_id, it.variant_id)); if (!l) return ''; return `<div class="ci"><button class="chk ${it.selected ? 'on' : ''}" data-sel="${key(it.product_id, it.variant_id)}" aria-label="Seleccionar">${ic('check')}</button>
   <div class="im" data-go="#/producto/${l.product_id}">${l.image ? `<img src="${esc(l.image)}" alt="">` : ''}</div><div class="bd"><div class="nm">${esc(l.name)}</div>${l.variant ? `<div class="vr">${esc(l.variant)}</div>` : ''}
   <div class="ft"><span class="price">${money(l.unit_price)}</span><div class="qty"><button data-q="${key(it.product_id, it.variant_id)}" data-d="-1" aria-label="Menos">${ic('minus')}</button><b>${it.quantity}</b><button data-q="${key(it.product_id, it.variant_id)}" data-d="1" aria-label="Más">${ic('plus')}</button></div></div></div></div>`; }).join('');
  const probs = all.problems.map(p => `<div class="warn">${esc(p.error)} <button style="text-decoration:underline;font-weight:700" data-rm="${key(p.product_id, p.variant_id)}">Quitar</button></div>`).join('');
  return { nav: '#/carrito', html: `<div class="screen">${head}<div class="sheet">${probs}${rows}
   <div class="sum"><h4>Resumen de compra</h4><div class="row"><span>Subtotal</span><span>${money(tot.subtotal)}</span></div><div class="row"><span>Envío</span>${tot.shipping === 0 && sel.length ? '<span class="free">Gratis</span>' : `<span>${money(tot.shipping)}</span>`}</div><div class="row tot"><span>Total</span><span>${money(tot.total)}</span></div></div>
   <button class="btn y" id="go" ${sel.length && !tot.problems.length ? '' : 'disabled'}>Continuar compra</button></div></div>${navBar('#/carrito')}`, after() {
    $('#go').onclick = () => { S.buyNow = null; if (!S.user) { S.after = '#/checkout'; location.hash = '#/bienvenida'; } else location.hash = '#/checkout'; };
    $('#clr').onclick = async () => { if (!sel.length) return toast('Selecciona productos para eliminarlos'); if (await confirmBox('Eliminar', `¿Quitar ${sel.length} producto(s) del carrito?`, 'Eliminar')) { S.cart = S.cart.filter(i => !i.selected); saveCart(); render(true); } };
  } };
};
R.bienvenida = async () => ({ nav: null, html: `<div class="welcome"><div class="top">
  <svg class="bag" style="left:6%;top:18%;width:110px" viewBox="0 0 100 110"><path d="M12 30h76l6 74H6z" fill="#111"/><path d="M32 30c0-22 36-22 36 0" fill="none" stroke="#111" stroke-width="7"/></svg>
  <svg class="bag" style="right:6%;top:6%;width:100px;transform:rotate(8deg)" viewBox="0 0 100 110"><path d="M12 30h76l6 74H6z" fill="#111"/><path d="M32 30c0-22 36-22 36 0" fill="none" stroke="#111" stroke-width="7"/></svg>
  <svg viewBox="0 0 120 120" style="width:min(48vw,200px)"><circle cx="58" cy="56" r="40" fill="none" stroke="#111" stroke-width="22"/><path d="M62 72l34 34 6-26-24-18z" fill="#111" transform="translate(-4 0)"/></svg></div>
  <div class="panel"><h2>Bienvenido a ${esc(S.settings.store_name || 'QALLI')}</h2><p>${esc(S.settings.promo_text || 'Tu tienda favorita, siempre contigo')}</p>
  <button class="btn y" data-go="#/login">Iniciar sesión</button><button class="btn o" data-go="#/registro">Crear cuenta</button><a class="link" href="#/" data-guest>Continuar como invitado</a></div></div>` });
function authForm(kind) {
  const reg = kind === 'registro';
  return async () => ({ nav: null, html: `<div class="screen" style="padding-bottom:30px">${hdWhite(reg ? 'Crear cuenta' : 'Iniciar sesión')}<form class="form" id="af" autocomplete="on">
   ${reg ? '<label>Nombre completo</label><input name="full_name" required maxlength="120" autocomplete="name">' : ''}
   <label>Nombre de usuario</label><input name="username" required maxlength="30" autocapitalize="none" autocomplete="username" ${reg ? 'placeholder="letras, números, _ y ."' : ''}>
   ${reg ? '<label>Teléfono</label><input name="phone" required inputmode="tel" maxlength="16" autocomplete="tel" placeholder="987654321">' : ''}
   <label>Contraseña</label><input name="password" type="password" required minlength="${reg ? 8 : 1}" autocomplete="${reg ? 'new-password' : 'current-password'}">
   ${reg ? '<label>Confirmar contraseña</label><input name="confirm_password" type="password" required minlength="8" autocomplete="new-password">' : ''}
   <div class="err" id="er"></div><button class="btn y" type="submit">${reg ? 'Crear cuenta' : 'Iniciar sesión'}</button>
   <a class="link" href="#/${reg ? 'login' : 'registro'}">${reg ? 'Ya tengo cuenta' : 'Crear cuenta nueva'}</a>
   ${reg ? '' : '<p style="text-align:center;color:var(--mut);font-size:13px;margin-top:18px">¿Olvidaste tu contraseña? Contáctanos y la tienda te asignará una clave temporal.</p>'}</form></div>`,
   after() { $('#af').onsubmit = async e => { e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true; $('#er').textContent = '';
     try { const d = await api(`/api/auth/${reg ? 'register' : 'login'}`, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); await afterLogin(d.user); toast(reg ? '¡Cuenta creada!' : '¡Bienvenido!'); }
     catch (x) { $('#er').textContent = x.message; b.disabled = false; } }; } });
}
R.login = authForm('login'); R.registro = authForm('registro');
const needLogin = (hash) => { if (S.user) return false; S.after = hash; location.hash = '#/bienvenida'; return true; };
R.cuenta = async () => {
  if (needLogin('#/cuenta')) return null;
  const c = await api('/api/orders/counts'); const u = S.user;
  const rows = [['pin', 'Mis direcciones', '#/direcciones'], ['card', 'Mis métodos de pago', '#/pagos'], ['ticket', 'Cupones y descuentos', '#/cupones'], ['help', 'Ayuda y soporte', '#/ayuda'], ['gear', 'Configuración', '#/config']];
  const st = [['wallet', 'Por pagar', 'por_pagar'], ['truck', 'En camino', 'en_camino'], ['box', 'Entregado', 'entregado'], ['xc', 'Devuelto', 'devuelto']];
  return { nav: '#/cuenta', html: `<div class="screen"><div class="hd" style="padding-bottom:34px"><div class="bar" style="justify-content:flex-end"><button class="ib" data-go="#/config" aria-label="Configuración">${ic('gear')}</button></div>
   <div class="acc"><label class="av" aria-label="Cambiar foto">${u.photo_url ? `<img src="${esc(u.photo_url)}" alt="">` : ic('user')}<span class="cam">${ic('cam')}</span><input type="file" id="ph" accept="image/jpeg,image/png,image/webp" hidden></label><div><div class="nm">${esc(u.full_name)}</div><div class="un">@${esc(u.username)}</div></div></div></div>
   <div class="dark"><div class="h">Mis pedidos<a data-go="#/pedidos">Ver todos ${ic('right')}</a></div><div class="st">${st.map(([i, l, g]) => `<button data-go="#/pedidos?g=${g}">${ic(i)}${c[g] ? `<em>${c[g]}</em>` : ''}<span>${l}</span></button>`).join('')}</div></div>
   <div class="menu"><button class="mr" data-go="#/pedidos">${ic('box')}<span>Mis pedidos</span>${ic('right', 'chev')}</button>${rows.map(([i, l, h]) => `<button class="mr" data-go="${h}">${ic(i)}<span>${l}</span>${ic('right', 'chev')}</button>`).join('')}<button class="mr" id="lo">${ic('out')}<span>Cerrar sesión</span></button></div></div>${navBar('#/cuenta')}`, after() {
    $('#lo').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }); S.user = null; S.favs = new Set(); S.cart = []; localStorage.removeItem('qalli_cart'); toast('Sesión cerrada'); location.hash = '#/'; render(); };
    $('#ph').onchange = async e => { const f = e.target.files[0]; if (!f) return; const fd = new FormData(); fd.append('file', f); try { const d = await api('/api/me/photo', { method: 'POST', body: fd }); S.user = d.user; toast('Foto actualizada'); render(true); } catch (x) { toast(x.message); } };
  } };
};
R.pedidos = async (_, qs) => {
  if (needLogin('#/pedidos')) return null;
  const st = { g: qs.get('g') || '', q: '', page: 1 };
  const names = { '': 'Todos', en_camino: 'En camino', entregado: 'Entregados', por_pagar: 'Por pagar', devuelto: 'Devueltos' };
  const tabs = ['', 'en_camino', 'entregado']; if (st.g && !tabs.includes(st.g)) tabs.push(st.g);
  return { nav: '#/cuenta', html: `<div class="screen">${hdWhite('Mis pedidos', `<button class="ib" id="ts" aria-label="Buscar">${ic('search')}</button>`)}<div class="hd white" id="sb" style="display:none;border:0;padding-top:0"><form class="search" style="background:var(--g);margin-top:0" id="of">${ic('search')}<input name="q" placeholder="Buscar por N.º de pedido"></form></div>
   <div class="tabs">${tabs.map(t => `<button class="tab ${st.g === t ? 'on' : ''}" data-g="${t}">${names[t]}</button>`).join('')}</div><div id="ol"></div></div>${navBar('#/cuenta')}`, after() {
    const load = async () => { const a = new URLSearchParams({ page: st.page }); if (st.g) a.set('group', st.g); if (st.q) a.set('q', st.q); $('#ol').innerHTML = spinner;
      const d = await api('/api/orders?' + a); const done = o => ['entregado', 'cancelado'].includes(o.status);
      $('#ol').innerHTML = d.items.length ? d.items.map(o => `<div class="oc"><div class="h">N.º #${esc(o.code)}<span>${fmtDate(o.created_at)}</span></div><div class="thumbs">${o.thumbs.map(t => `<div>${t ? `<img src="${esc(t)}" alt="">` : ''}</div>`).join('')}</div><div class="tt">Total: ${money(o.total)} <span class="st-pill ${o.status}" style="margin-left:8px">${esc(o.status_label)}</span></div><button class="btn ${done(o) ? 'g' : 'y'}" style="height:44px;border-radius:14px;margin:0" data-go="#/pedido/${o.id}">Ver detalles</button></div>`).join('') : empty('box', 'No tienes pedidos en esta categoría.'); };
    document.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { st.g = b.dataset.g; document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t === b)); load().catch(e => toast(e.message)); });
    $('#ts').onclick = () => { const s = $('#sb'); s.style.display = s.style.display === 'none' ? '' : 'none'; };
    $('#of').onsubmit = e => { e.preventDefault(); st.q = new FormData(e.target).get('q').trim().replace(/^#/, ''); load().catch(x => toast(x.message)); };
    load().catch(e => toast(e.message));
  } };
};
R.pedido = async (id) => {
  if (needLogin('#/pedido/' + id)) return null;
  const o = await api('/api/orders/' + id);
  return { nav: '#/cuenta', html: `<div class="screen">${hdWhite('#' + o.code)}<div class="kv"><p><b>Estado</b><span class="st-pill ${o.status}">${esc(o.status_label)}</span></p><p><b>Fecha</b>${fmtDate(o.created_at)}</p><p><b>Entrega a</b>${esc(o.recipient)} · ${esc(o.phone)}</p><p><b>Dirección</b>${esc(o.address)}, ${esc(o.city)}</p>${o.reference ? `<p><b>Referencia</b>${esc(o.reference)}</p>` : ''}<p><b>Pago</b>Contra entrega</p></div>
   <div class="ol">${o.items.map(i => `<div class="line"><div class="im">${i.image ? `<img src="${esc(i.image)}" alt="">` : ''}</div><div style="flex:1"><div style="font-weight:600;font-size:14px">${esc(i.name)}</div><div style="color:var(--mut);font-size:13px">${esc(i.variant || '')} × ${i.quantity}</div></div><b>${money(i.line_total)}</b></div>`).join('')}
   <div class="sum"><div class="row"><span>Subtotal</span><span>${money(o.subtotal)}</span></div><div class="row"><span>Envío</span><span>${o.shipping ? money(o.shipping) : '<span class="free">Gratis</span>'}</span></div><div class="row tot"><span>Total</span><span>${money(o.total)}</span></div></div></div></div>${navBar('#/cuenta')}` };
};
R.favoritos = async () => {
  const head = `<div class="hd"><div class="bar"><button class="ib" data-back aria-label="Regresar">${ic('back')}</button><h1>Favoritos</h1><button class="ib" id="cf" aria-label="Vaciar favoritos">${ic('trash')}</button></div></div>`;
  if (!S.user) return { nav: '#/favoritos', html: `<div class="screen">${head}${empty('heart', 'Inicia sesión para guardar tus favoritos.', '<button class="btn y" style="max-width:240px;margin:18px auto 0" id="lg">Iniciar sesión</button>')}</div>${navBar('#/favoritos')}`, after() { $('#lg').onclick = () => { S.after = '#/favoritos'; location.hash = '#/bienvenida'; }; $('#cf').onclick = () => toast('Inicia sesión primero'); } };
  const d = await api('/api/favorites');
  return { nav: '#/favoritos', html: `<div class="screen">${head}<div style="height:14px"></div>${d.items.length ? `<div class="grid">${d.items.map(p => card(p, { heart: true })).join('')}</div>` : empty('heart', 'Aún no tienes favoritos.')}</div>${navBar('#/favoritos')}`, after() {
    $('#cf').onclick = async () => { if (!d.items.length) return toast('No tienes favoritos'); if (await confirmBox('Vaciar favoritos', '¿Quitar todos tus productos favoritos?', 'Vaciar')) { await api('/api/favorites', { method: 'DELETE' }); S.favs = new Set(); render(true); } };
  } };
};
R.direcciones = async () => {
  if (needLogin('#/direcciones')) return null;
  const d = await api('/api/addresses');
  return { nav: '#/cuenta', html: `<div class="screen">${hdWhite('Mis direcciones')}<div class="ol" style="padding-top:12px">${d.items.map(a => `<div class="addr" style="cursor:default"><div style="flex:1"><b>${esc(a.label)}</b>${a.is_default ? ' <span class="st-pill">Principal</span>' : ''}<p>${esc(a.recipient)} · ${esc(a.phone)}</p><p>${esc(a.address)}, ${esc(a.city)}</p></div><button class="ib" data-deladdr="${a.id}" aria-label="Eliminar">${ic('trash')}</button></div>`).join('') || empty('pin', 'Aún no tienes direcciones.')}</div>
   <form class="form" id="adf"><h3>Agregar dirección</h3>${addrFields({ recipient: S.user.full_name, phone: S.user.phone })}<div class="err" id="er"></div><button class="btn y">Guardar dirección</button></form></div>${navBar('#/cuenta')}`, after() {
    document.querySelectorAll('[data-deladdr]').forEach(b => b.onclick = async () => { await api('/api/addresses/' + b.dataset.deladdr, { method: 'DELETE' }); render(true); });
    $('#adf').onsubmit = async e => { e.preventDefault(); try { await api('/api/addresses', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); toast('Dirección guardada'); render(true); } catch (x) { $('#er').textContent = x.message; } };
  } };
};
const addrFields = (v = {}) => `<label>Nombre de quien recibe</label><input name="recipient" required maxlength="120" value="${esc(v.recipient || '')}"><label>Teléfono</label><input name="phone" required inputmode="tel" maxlength="16" value="${esc(v.phone || '')}"><label>Dirección</label><input name="address" required maxlength="250" value="${esc(v.address || '')}"><label>Ciudad / distrito</label><input name="city" required maxlength="80" value="${esc(v.city || '')}"><label>Referencia (opcional)</label><input name="reference" maxlength="250" value="${esc(v.reference || '')}">`;
R.pagos = async () => infoPage('Mis métodos de pago', 'card', 'Por ahora todos los pedidos se pagan <b>contra entrega</b> (al recibir tu pedido). Los pagos en línea se habilitarán más adelante.');
R.cupones = async () => infoPage('Cupones y descuentos', 'ticket', 'Todavía no hay cupones activos. Mientras tanto, aprovecha los descuentos que ya ves marcados en los productos.');
R.ayuda = async () => {
  const s = S.settings; const wa = (s.contact_whatsapp || '').replace(/\D/g, '');
  const lines = [s.contact_phone && `<p><b>Teléfono</b><a href="tel:${esc(s.contact_phone)}">${esc(s.contact_phone)}</a></p>`, wa && `<p><b>WhatsApp</b><a href="https://wa.me/${wa}" target="_blank" rel="noopener">Escribir por WhatsApp</a></p>`, s.contact_email && `<p><b>Correo</b><a href="mailto:${esc(s.contact_email)}">${esc(s.contact_email)}</a></p>`, s.contact_address && `<p><b>Dirección</b>${esc(s.contact_address)}</p>`].filter(Boolean).join('');
  return infoPage('Ayuda y soporte', 'help', s.general_info ? esc(s.general_info) : 'Escríbenos y te ayudamos con tus pedidos.', lines || '<p>La tienda aún no registró datos de contacto.</p>');
};
function infoPage(title, icon, text, extra = '') { return { nav: '#/cuenta', html: `<div class="screen">${hdWhite(title)}<div class="note" style="display:flex;gap:12px">${ic(icon)}<div>${text}</div></div><div class="kv">${extra}</div></div>${navBar('#/cuenta')}` }; }
R.config = async () => {
  if (needLogin('#/config')) return null;
  const u = S.user;
  return { nav: '#/cuenta', html: `<div class="screen" style="padding-bottom:110px">${hdWhite('Configuración')}<form class="form" id="pf"><h3>Mis datos</h3><label>Nombre completo</label><input name="full_name" required value="${esc(u.full_name)}"><label>Teléfono</label><input name="phone" required value="${esc(u.phone || '')}"><div class="err" id="e1"></div><button class="btn y">Guardar datos</button></form>
   <form class="form" id="pw"><h3>Cambiar contraseña</h3><label>Contraseña actual</label><input name="current_password" type="password" required autocomplete="current-password"><label>Nueva contraseña</label><input name="new_password" type="password" minlength="8" required autocomplete="new-password"><label>Confirmar nueva contraseña</label><input name="confirm_password" type="password" minlength="8" required autocomplete="new-password"><div class="err" id="e2"></div><button class="btn k">Cambiar contraseña</button></form></div>${navBar('#/cuenta')}`, after() {
    $('#pf').onsubmit = async e => { e.preventDefault(); try { const d = await api('/api/me', { method: 'PATCH', body: Object.fromEntries(new FormData(e.target)) }); S.user = d.user; toast('Datos guardados'); $('#e1').textContent = ''; } catch (x) { $('#e1').textContent = x.message; } };
    $('#pw').onsubmit = async e => { e.preventDefault(); try { await api('/api/auth/password', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); toast('Contraseña actualizada'); e.target.reset(); $('#e2').textContent = ''; } catch (x) { $('#e2').textContent = x.message; } };
  } };
};
R.checkout = async () => {
  if (needLogin('#/checkout')) return null;
  const items = S.buyNow || S.cart.filter(i => i.selected);
  if (!items.length) { location.hash = '#/carrito'; return null; }
  const [q, addrs] = await Promise.all([api('/api/cart/quote', { method: 'POST', body: { items } }), api('/api/addresses')]);
  let chosen = addrs.items.length ? addrs.items[0].id : 0;
  const addrHtml = () => addrs.items.map(a => `<div class="addr ${a.id === chosen ? 'on' : ''}" data-addr="${a.id}"><div><b>${esc(a.label)}</b><p>${esc(a.recipient)} · ${esc(a.phone)}</p><p>${esc(a.address)}, ${esc(a.city)}</p></div></div>`).join('') + `<div class="addr ${chosen === 0 ? 'on' : ''}" data-addr="0"><div><b>Usar otra dirección</b></div></div>`;
  return { nav: '#/carrito', html: `<div class="screen" style="padding-bottom:40px">${hdWhite('Confirmar pedido')}<form class="form" id="cf"><h3>Datos de entrega</h3><div id="al">${addrHtml()}</div><div id="nf" ${chosen ? 'hidden' : ''}>${addrFields({ recipient: S.user.full_name, phone: S.user.phone })}<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="save" style="width:auto"> Guardar esta dirección</label></div>
   <label>Notas para el repartidor (opcional)</label><textarea name="notes" maxlength="300" rows="2"></textarea>
   <div class="sum"><h4>Resumen</h4>${q.lines.map(l => `<div class="row"><span>${l.quantity} × ${esc(l.name)}${l.variant ? ' (' + esc(l.variant) + ')' : ''}</span><span>${money(l.line_total)}</span></div>`).join('')}<div class="row"><span>Subtotal</span><span>${money(q.subtotal)}</span></div><div class="row"><span>Envío</span>${q.shipping ? `<span>${money(q.shipping)}</span>` : '<span class="free">Gratis</span>'}</div><div class="row tot"><span>Total</span><span>${money(q.total)}</span></div></div>
   <div class="note" style="margin:14px 0">Pago <b>contra entrega</b>. Los precios y el stock se verifican otra vez al confirmar.</div>${q.problems.map(p => `<div class="warn">${esc(p.error)}</div>`).join('')}
   <div class="err" id="er"></div><button class="btn y" ${q.problems.length ? 'disabled' : ''}>Confirmar pedido</button></form></div>`, after() {
    $('#al').onclick = e => { const b = e.target.closest('[data-addr]'); if (!b) return; chosen = +b.dataset.addr; $('#al').innerHTML = addrHtml(); $('#nf').hidden = chosen !== 0; };
    $('#cf').onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const btn = e.target.querySelector('button.btn'); btn.disabled = true;
      let delivery; if (chosen) { const a = addrs.items.find(x => x.id === chosen); delivery = { recipient: a.recipient, phone: a.phone, address: a.address, city: a.city, reference: a.reference, notes: f.notes }; } else { delivery = { recipient: f.recipient, phone: f.phone, address: f.address, city: f.city, reference: f.reference, notes: f.notes }; }
      try { const o = await api('/api/orders', { method: 'POST', body: { items, delivery } });
        if (!chosen && f.save) api('/api/addresses', { method: 'POST', body: { recipient: delivery.recipient, phone: delivery.phone, address: delivery.address, city: delivery.city, reference: delivery.reference } }).catch(() => {});
        const bought = new Set(items.map(i => `${i.product_id}:${i.variant_id || 0}`)); S.cart = S.cart.filter(i => !bought.has(`${i.product_id}:${i.variant_id || 0}`)); S.buyNow = null; localStorage.setItem('qalli_cart', JSON.stringify(S.cart));
        location.hash = '#/exito/' + o.id; }
      catch (x) { $('#er').textContent = x.message; btn.disabled = false; } };
  } };
};
R.exito = async (id) => { const o = await api('/api/orders/' + id); return { nav: '#/cuenta', html: `<div class="screen"><div class="ok"><div class="big">${ic('check')}</div><h2>¡Pedido confirmado!</h2><p style="margin:8px 0 4px">N.º <b>#${esc(o.code)}</b></p><p style="color:var(--mut)">Total a pagar contra entrega: <b>${money(o.total)}</b></p><button class="btn y" style="max-width:300px;margin:22px auto 0" data-go="#/pedido/${o.id}">Ver mi pedido</button><button class="btn g" style="max-width:300px;margin:10px auto 0" data-go="#/">Seguir comprando</button></div></div>${navBar('#/cuenta')}` }; };

// ---------- router ----------
function parse() {
  const h = location.hash || '#/'; const [path, query] = h.slice(2).split('?'); const parts = path.split('/').filter(Boolean);
  return { name: parts[0] || 'home', arg: parts[1], qs: new URLSearchParams(query || '') };
}
let seq = 0;
async function render(keepScroll) {
  clearInterval(S.timer); const my = ++seq; const { name, arg, qs } = parse(); const app = $('#app'); const y = window.scrollY;
  let fn;
  if (name === 'buscar') fn = listing({ q: qs.get('q') || '' });
  else if (name === 'categoria') fn = listing({ cat: arg });
  else if (name === 'ofertas') fn = listing({ deals: '1', title: 'Ofertas del día' });
  else fn = R[name] || R.home;
  if (!keepScroll) app.innerHTML = `<div class="screen">${spinner}</div>`;
  try {
    const r = await fn(arg, qs); if (my !== seq || !r) return;
    app.innerHTML = r.html; if (r.after) r.after(); window.scrollTo(0, keepScroll ? y : 0);
  } catch (e) { if (my === seq) { app.innerHTML = `<div class="screen">${empty('box', esc(e.message), '<button class="btn y" style="max-width:220px;margin:16px auto 0" onclick="location.reload()">Reintentar</button>')}</div>`; } }
}
window.addEventListener('hashchange', () => render());

// ---------- eventos globales ----------
document.addEventListener('click', async e => {
  const t = e.target;
  const q = t.closest('[data-quick]'); if (q) { e.stopPropagation(); const pid = +q.dataset.quick; try { const p = await api('/api/products/' + pid); if (p.variants.length) { location.hash = '#/producto/' + pid; toast('Elige color o talla'); } else if (p.stock <= 0) toast('Agotado'); else { addToCart(pid, null); toast('Agregado al carrito'); render(true); } } catch (x) { toast(x.message); } return; }
  const f = t.closest('[data-fav]'); if (f) { e.stopPropagation(); if (!S.user) { S.after = location.hash; location.hash = '#/bienvenida'; return; } try { const d = await api('/api/favorites/' + f.dataset.fav, { method: 'POST' }); d.favorite ? S.favs.add(+f.dataset.fav) : S.favs.delete(+f.dataset.fav); if (parse().name === 'favoritos') render(true); else document.querySelectorAll(`[data-fav="${f.dataset.fav}"]`).forEach(x => x.classList.toggle('on', d.favorite)); } catch (x) { toast(x.message); } return; }
  const s = t.closest('[data-sel]'); if (s) { const [p, v] = s.dataset.sel.split(':'); const it = S.cart.find(i => i.product_id == p && (i.variant_id || 0) == v); if (it) { it.selected = !it.selected; saveCart(); render(true); } return; }
  const qd = t.closest('[data-q]'); if (qd) { const [p, v] = qd.dataset.q.split(':'); const it = S.cart.find(i => i.product_id == p && (i.variant_id || 0) == v); if (it) { it.quantity += +qd.dataset.d; if (it.quantity < 1) { if (await confirmBox('Quitar producto', '¿Quitar este producto del carrito?', 'Quitar')) S.cart = S.cart.filter(i => i !== it); else it.quantity = 1; } else if (it.quantity > 99) it.quantity = 99; saveCart(); render(true); } return; }
  const rm = t.closest('[data-rm]'); if (rm) { const [p, v] = rm.dataset.rm.split(':'); S.cart = S.cart.filter(i => !(i.product_id == p && (i.variant_id || 0) == v)); saveCart(); render(true); return; }
  if (t.closest('[data-guest]')) { return; }
  const g = t.closest('[data-go]'); if (g) { e.preventDefault(); location.hash = g.dataset.go; return; }
  if (t.closest('[data-back]')) { history.length > 1 ? history.back() : (location.hash = '#/'); }
});
document.addEventListener('submit', e => { const f = e.target.closest('[data-search]'); if (f) { e.preventDefault(); const v = new FormData(f).get('q').trim(); location.hash = '#/buscar' + (v ? '?q=' + encodeURIComponent(v) : ''); } });

// ---------- arranque ----------
(async () => {
  try {
    const [boot, me] = await Promise.all([api('/api/bootstrap'), api('/api/auth/me')]);
    S.settings = boot.settings; S.categories = boot.categories; S.banners = boot.banners;
    document.documentElement.style.setProperty('--y', S.settings.primary_color || '#FFD60A');
    document.title = S.settings.store_name || 'QALLI';
    if (me.user) { S.user = me.user; await mergeServerCart(); await loadFavs(); }
  } catch (e) { $('#app').innerHTML = `<div class="screen">${empty('box', 'No pudimos conectar con la tienda. Si el servidor estaba dormido, espera unos segundos y reintenta.', '<button class="btn y" style="max-width:220px;margin:16px auto 0" onclick="location.reload()">Reintentar</button>')}</div>`; return; }
  render();
})();
})();
