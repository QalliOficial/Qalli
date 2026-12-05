/* QALLI - panel de administración */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CSRF = $('meta[name=csrf-token]').content;
const A = { admin: null, cloud: false, view: 'dashboard', cats: [], page: 1, f: {} };
const money = n => 'S/ ' + Number(n).toFixed(2);
const fd = iso => new Date(iso).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
const STAT = { pendiente: 'Pendiente', confirmado: 'Confirmado', preparando: 'Preparando', en_camino: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado' };
const pillc = s => ({ entregado: 'ok', cancelado: 'bad', pendiente: 'warn' }[s] || 'y');

async function api(path, o = {}) {
  const opt = { method: o.method || 'GET', headers: { 'X-CSRFToken': CSRF }, credentials: 'same-origin' };
  if (o.body instanceof FormData) opt.body = o.body; else if (o.body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(o.body); }
  let r; try { r = await fetch('/admin/api' + path, opt); } catch { throw new Error('Sin conexión con el servidor.'); }
  let d = {}; try { d = await r.json(); } catch {}
  if (r.status === 401 && A.admin) { A.admin = null; start(); }
  if (!r.ok) throw new Error(d.error || 'Error');
  return d;
}
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600); };
const modal = (html, small) => { const m = $('#modal'); m.hidden = false; m.innerHTML = `<div class="box ${small ? 's' : ''}">${html}</div>`; m.onmousedown = e => { if (e.target === m) close(); }; };
const close = () => { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; };
const ask = (t, ok = 'Eliminar') => new Promise(res => { modal(`<h2>${esc(t)}</h2><p>Esta acción no se puede deshacer.</p><div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end"><button class="btn g" id="n">Cancelar</button><button class="btn r" id="y">${ok}</button></div>`, true); $('#n').onclick = () => { close(); res(false); }; $('#y').onclick = () => { close(); res(true); }; });
const pager = (d, fn) => d.pages > 1 ? `<div class="pager"><button class="btn g sm" ${d.page <= 1 ? 'disabled' : ''} data-pg="${d.page - 1}">‹ Anterior</button><span>Página ${d.page} de ${d.pages}</span><button class="btn g sm" ${d.page >= d.pages ? 'disabled' : ''} data-pg="${d.page + 1}">Siguiente ›</button></div>` : '';
const bindPager = fn => document.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => { A.page = +b.dataset.pg; fn(); });
async function upload(file, folder) { const f = new FormData(); f.append('file', file); f.append('folder', folder); return api('/upload', { method: 'POST', body: f }); }

// ---------- login / shell ----------
function loginView() {
  $('#root').innerHTML = `<div class="login"><form id="lf"><h1>QALLI</h1><p>Panel de administración</p><div class="f" style="grid-template-columns:1fr"><div><label>Usuario</label><input name="username" required autocomplete="username"></div><div><label>Contraseña</label><input name="password" type="password" required autocomplete="current-password"></div></div><div class="err" id="er"></div><button class="btn" style="width:100%;justify-content:center;margin-top:8px;padding:13px">Entrar</button></form></div>`;
  $('#lf').onsubmit = async e => { e.preventDefault(); try { const d = await api('/login', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); A.admin = d.admin; start(); } catch (x) { $('#er').textContent = x.message; } };
}
const MENU = [['dashboard', 'Dashboard'], ['productos', 'Productos'], ['categorias', 'Categorías'], ['pedidos', 'Pedidos'], ['clientes', 'Clientes'], ['banners', 'Banners'], ['ajustes', 'Personalización']];
function shell() {
  $('#root').innerHTML = `<div class="shell"><aside class="side"><div class="brand">QALLI</div>${MENU.map(([k, l]) => `<button data-v="${k}" class="${A.view === k ? 'on' : ''}">${l}</button>`).join('')}<div class="sp"></div><button id="pwb">Mi contraseña</button><button id="vs">Ver tienda ↗</button><button id="lo">Cerrar sesión</button></aside><main id="main"></main></div>`;
  document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { A.view = b.dataset.v; A.page = 1; A.f = {}; shell(); show(); });
  $('#lo').onclick = async () => { await api('/logout', { method: 'POST' }); A.admin = null; start(); };
  $('#vs').onclick = () => window.open('/', '_blank');
  $('#pwb').onclick = () => { modal(`<h2>Cambiar mi contraseña</h2><form id="pf" class="f" style="grid-template-columns:1fr"><div><label>Actual</label><input type="password" name="current_password" required></div><div><label>Nueva (mínimo 10 caracteres)</label><input type="password" name="new_password" minlength="10" required></div><div class="err" id="er"></div><button class="btn">Guardar</button></form>`, true); $('#pf').onsubmit = async e => { e.preventDefault(); try { await api('/password', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); close(); toast('Contraseña actualizada'); } catch (x) { $('#er').textContent = x.message; } }; };
}
const show = () => { const m = $('#main'); m.innerHTML = '<p>Cargando…</p>'; (V[A.view] || V.dashboard)(m).catch(e => { m.innerHTML = `<div class="alert">${esc(e.message)}</div>`; }); };
const cloudWarn = () => A.cloud ? '' : '<div class="alert">⚠ Cloudinary no está configurado: no podrás subir imágenes hasta definir CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET.</div>';

const V = {};
V.dashboard = async m => {
  const d = await api('/dashboard'); const max = Math.max(1, ...d.chart.map(c => c.total));
  m.innerHTML = `<h1>Dashboard</h1><div class="cards"><div class="stat y"><span>Ventas totales (sin cancelados)</span><b>${money(d.sales_total)}</b></div><div class="stat"><span>Pedidos recibidos</span><b>${d.orders_total}</b></div><div class="stat"><span>Pedidos pendientes</span><b>${d.orders_pending}</b></div><div class="stat"><span>Productos</span><b>${d.products_total}</b></div><div class="stat"><span>Clientes</span><b>${d.customers_total}</b></div></div>
  <div class="two"><div class="panel"><h3>Ventas últimos 7 días</h3><div class="chart">${d.chart.map(c => `<div><span>${c.total ? Math.round(c.total) : ''}</span><i style="height:${Math.round(c.total / max * 100)}%"></i><span>${c.day}</span></div>`).join('')}</div></div>
  <div class="panel"><h3>Productos con poco stock (≤ 5)</h3>${d.low_stock.length ? `<table>${d.low_stock.map(p => `<tr><td>${esc(p.name)}</td><td><span class="pill ${p.stock ? 'warn' : 'bad'}">${p.stock} u.</span></td></tr>`).join('')}</table>` : '<p class="hint">Todo en orden.</p>'}</div></div>
  <div class="panel"><h3>Actividad reciente</h3>${d.recent.length ? `<table><tr><th>Pedido</th><th>Cliente</th><th>Total</th><th>Estado</th><th>Fecha</th></tr>${d.recent.map(o => `<tr><td>#${esc(o.code)}</td><td>${esc(o.recipient)}</td><td>${money(o.total)}</td><td>${esc(o.status)}</td><td>${fd(o.created_at)}</td></tr>`).join('')}</table>` : '<p class="hint">Aún no hay pedidos.</p>'}</div>`;
};

// ----- productos -----
V.productos = async m => {
  if (!A.cats.length) A.cats = (await api('/categories')).items;
  const f = A.f; const qs = new URLSearchParams({ page: A.page }); if (f.q) qs.set('q', f.q); if (f.category) qs.set('category', f.category); if (f.status) qs.set('status', f.status);
  const d = await api('/products?' + qs);
  m.innerHTML = `<h1>Productos<span class="r"><button class="btn" id="np">+ Nuevo producto</button></span></h1>${cloudWarn()}
  <div class="bar"><input id="fq" placeholder="Buscar producto…" value="${esc(f.q || '')}"><select id="fc"><option value="">Todas las categorías</option>${A.cats.map(c => `<option value="${c.id}" ${String(c.id) === String(f.category) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><select id="fs"><option value="">Todos</option><option value="active">Activos</option><option value="inactive">Inactivos</option><option value="featured">Destacados</option></select></div>
  <div class="panel"><table><tr><th></th><th>Producto</th><th>Categoría</th><th>Precio</th><th>Stock</th><th>Estado</th><th></th></tr>${d.items.map(p => `<tr><td>${p.images[0] ? `<img class="th" src="${esc(p.images[0].url)}" alt="">` : '<div class="th" style="width:46px;height:46px;background:#eee;border-radius:10px"></div>'}</td><td><b>${esc(p.name)}</b>${p.is_featured ? ' <span class="pill y">★ Destacado</span>' : ''}</td><td>${esc(p.category_name || '—')}</td><td>${money(p.price)}${p.discount ? ` <span class="pill bad">-${p.discount}%</span>` : ''}</td><td><span class="pill ${p.stock > 5 ? 'ok' : 'warn'}">${p.stock}</span></td><td><span class="pill ${p.is_active ? 'ok' : ''}">${p.is_active ? 'Activo' : 'Inactivo'}</span></td><td style="white-space:nowrap"><button class="btn g sm" data-e="${p.id}">Editar</button> <button class="btn r sm" data-d="${p.id}">Eliminar</button></td></tr>`).join('') || '<tr><td colspan="7" class="hint">Sin productos. Crea el primero.</td></tr>'}</table>${pager(d)}</div>`;
  $('#fs').value = f.status || '';
  let t; $('#fq').oninput = e => { clearTimeout(t); t = setTimeout(() => { A.f.q = e.target.value; A.page = 1; show(); }, 350); };
  $('#fc').onchange = e => { A.f.category = e.target.value; A.page = 1; show(); }; $('#fs').onchange = e => { A.f.status = e.target.value; A.page = 1; show(); };
  bindPager(show); $('#np').onclick = () => productForm(null);
  document.querySelectorAll('[data-e]').forEach(b => b.onclick = () => productForm(d.items.find(p => p.id == b.dataset.e)));
  document.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (await ask('¿Eliminar este producto?')) { try { await api('/products/' + b.dataset.d, { method: 'DELETE' }); toast('Producto eliminado'); show(); } catch (x) { toast(x.message); } } });
};
function productForm(p) {
  p = p || { name: '', description: '', regular_price: '', discount: 0, stock: 0, rating: 4.5, sold: 0, free_shipping: true, is_featured: false, is_active: true, category_id: '', images: [], variants: [] };
  const st = { images: p.images.map(i => ({ url: i.url, public_id: i.public_id })), variants: p.variants.map(v => ({ ...v })) };
  const draw = () => {
    $('#imgs').innerHTML = st.images.map((i, k) => `<div class="im ${k ? '' : 'main'}"><img src="${esc(i.url)}" alt="">${k ? `<button class="st" data-main="${k}" title="Hacer portada" type="button">★</button>` : ''}<button data-rmi="${k}" type="button" title="Quitar">×</button></div>`).join('') + `<label class="up">+ Subir<input type="file" id="fu" accept="image/jpeg,image/png,image/webp" multiple hidden></label>`;
    $('#vars').innerHTML = st.variants.map((v, k) => `<div class="vrow"><input data-vk="${k}" data-f="color" placeholder="Color" value="${esc(v.color || '')}"><input type="color" data-vk="${k}" data-f="color_hex" value="${esc(v.color_hex || '#cccccc')}"><input data-vk="${k}" data-f="size" placeholder="Talla/variante" value="${esc(v.size || '')}"><input data-vk="${k}" data-f="stock" type="number" min="0" placeholder="Stock" value="${v.stock ?? 0}"><select data-vk="${k}" data-f="image_url"><option value="">Sin foto propia</option>${st.images.map(i => `<option value="${esc(i.url)}" ${i.url === v.image_url ? 'selected' : ''}>Foto ${st.images.indexOf(i) + 1}</option>`).join('')}</select><button type="button" class="btn r sm" data-rmv="${k}">×</button></div>`).join('');
    document.querySelectorAll('[data-vk]').forEach(el => el.oninput = el.onchange = () => { st.variants[+el.dataset.vk][el.dataset.f] = el.value; });
    document.querySelectorAll('[data-rmv]').forEach(b => b.onclick = () => { st.variants.splice(+b.dataset.rmv, 1); draw(); });
    document.querySelectorAll('[data-rmi]').forEach(b => b.onclick = () => { st.images.splice(+b.dataset.rmi, 1); draw(); });
    document.querySelectorAll('[data-main]').forEach(b => b.onclick = () => { const [x] = st.images.splice(+b.dataset.main, 1); st.images.unshift(x); draw(); });
    $('#fu').onchange = async e => { for (const f of e.target.files) { try { toast('Subiendo imagen…'); st.images.push(await upload(f, 'products')); draw(); } catch (x) { toast(x.message); } } };
    $('#stk').disabled = st.variants.length > 0;
  };
  modal(`<h2>${p.id ? 'Editar' : 'Nuevo'} producto</h2>${cloudWarn()}<form id="pf" class="f"><div class="w"><label>Nombre</label><input name="name" required maxlength="200" value="${esc(p.name)}"></div><div class="w"><label>Descripción</label><textarea name="description" rows="3" maxlength="5000">${esc(p.description)}</textarea></div>
   <div><label>Precio regular (S/)</label><input name="regular_price" type="number" step="0.01" min="0" required value="${p.regular_price}"></div><div><label>Descuento (%)</label><input name="discount_percent" type="number" min="0" max="90" value="${p.discount || 0}"></div>
   <div><label>Stock (sin variantes)</label><input id="stk" name="stock" type="number" min="0" value="${p.base_stock ?? p.stock}"></div><div><label>Categoría</label><select name="category_id"><option value="">Sin categoría</option>${A.cats.map(c => `<option value="${c.id}" ${c.id == p.category_id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
   <div><label>Calificación (0–5)</label><input name="rating" type="number" step="0.1" min="0" max="5" value="${p.rating}"></div><div><label>Cantidad vendida (mostrada)</label><input name="sold_count" type="number" min="0" value="${p.sold}"></div>
   <label class="ck"><input type="checkbox" name="free_shipping" ${p.free_shipping ? 'checked' : ''}> Envío gratis</label><label class="ck"><input type="checkbox" name="is_featured" ${p.is_featured ? 'checked' : ''}> Destacado</label><label class="ck"><input type="checkbox" name="is_active" ${p.is_active ? 'checked' : ''}> Activo (visible en la tienda)</label>
   <div class="w"><label>Imágenes (la primera es la portada; máx. 12)</label><div class="imgs" id="imgs"></div></div>
   <div class="w"><label>Variantes (color / talla con su propio stock)</label><div id="vars"></div><button type="button" class="btn g sm" id="av">+ Agregar variante</button><p class="hint">Si hay variantes, el stock total es la suma de ellas.</p></div>
   <div class="w err" id="er"></div><div class="w" style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn g" id="cn">Cancelar</button><button class="btn">Guardar</button></div></form>`);
  draw(); $('#cn').onclick = close; $('#av').onclick = () => { st.variants.push({ color: '', color_hex: '#cccccc', size: '', stock: 0, image_url: '' }); draw(); };
  $('#pf').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); const body = Object.fromEntries(f); body.free_shipping = f.has('free_shipping'); body.is_featured = f.has('is_featured'); body.is_active = f.has('is_active'); body.images = st.images; body.variants = st.variants; body.stock = st.variants.length ? 0 : body.stock;
    try { await api(p.id ? '/products/' + p.id : '/products', { method: p.id ? 'PUT' : 'POST', body }); close(); toast('Producto guardado'); show(); } catch (x) { $('#er').textContent = x.message; } };
}

// ----- categorías -----
V.categorias = async m => {
  const d = await api('/categories'); A.cats = d.items;
  m.innerHTML = `<h1>Categorías<span class="r"><button class="btn" id="nc">+ Nueva categoría</button></span></h1>${cloudWarn()}<div class="panel"><table><tr><th></th><th>Nombre</th><th>Orden</th><th>Productos</th><th>Estado</th><th></th></tr>${d.items.map(c => `<tr><td>${c.image_url ? `<img class="th" src="${esc(c.image_url)}" alt="" style="background:${esc(c.bg_color)}">` : `<div style="width:46px;height:46px;border-radius:10px;background:${esc(c.bg_color)}"></div>`}</td><td><b>${esc(c.name)}</b></td><td>${c.position}</td><td>${c.products}</td><td><span class="pill ${c.is_active ? 'ok' : ''}">${c.is_active ? 'Activa' : 'Oculta'}</span></td><td style="white-space:nowrap"><button class="btn g sm" data-e="${c.id}">Editar</button> <button class="btn r sm" data-d="${c.id}">Eliminar</button></td></tr>`).join('')}</table></div>`;
  $('#nc').onclick = () => simpleForm('categories', null, d); 
  document.querySelectorAll('[data-e]').forEach(b => b.onclick = () => simpleForm('categories', d.items.find(c => c.id == b.dataset.e), d));
  document.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (await ask('¿Eliminar categoría? Sus productos quedarán sin categoría.')) { await api('/categories/' + b.dataset.d, { method: 'DELETE' }); toast('Eliminada'); show(); } });
};
// formulario genérico para categorías y banners (con imagen)
function simpleForm(kind, row, ctx) {
  const cat = kind === 'categories'; row = row || (cat ? { name: '', bg_color: '#FFF1C2', position: ctx.items.length, is_active: true } : { kind: 'main', title: '', subtitle: '', badge: '', button_text: 'Comprar ahora', link: '#/categorias', position: 0, is_active: true });
  const st = { url: row.image_url || null, pid: null };
  const draw = () => { $('#im').innerHTML = (st.url ? `<div class="im main"><img src="${esc(st.url)}" alt=""><button type="button" id="rmi">×</button></div>` : '') + `<label class="up">+ ${st.url ? 'Cambiar' : 'Subir'}<input type="file" id="fu" accept="image/jpeg,image/png,image/webp" hidden></label>`;
    if ($('#rmi')) $('#rmi').onclick = () => { st.url = null; st.pid = null; draw(); };
    $('#fu').onchange = async e => { try { toast('Subiendo…'); const r = await upload(e.target.files[0], cat ? 'categories' : 'banners'); st.url = r.url; st.pid = r.public_id; draw(); } catch (x) { toast(x.message); } }; };
  const fields = cat ? `<div class="w"><label>Nombre</label><input name="name" required maxlength="80" value="${esc(row.name)}"></div><div><label>Color de fondo de la tarjeta</label><input name="bg_color" type="color" value="${esc(row.bg_color)}"></div><div><label>Orden</label><input name="position" type="number" value="${row.position}"></div>`
   : `<div class="w"><label>Título</label><input name="title" required maxlength="120" value="${esc(row.title)}"></div><div><label>Texto previo (ej. «Hasta»)</label><input name="subtitle" maxlength="120" value="${esc(row.subtitle || '')}"></div><div><label>Etiqueta (ej. «-70%»)</label><input name="badge" maxlength="30" value="${esc(row.badge || '')}"></div><div><label>Texto del botón</label><input name="button_text" maxlength="40" value="${esc(row.button_text || '')}"></div><div><label>Enlace (#/categoria/3, #/ofertas…)</label><input name="link" value="${esc(row.link || '')}"></div><div><label>Tipo</label><select name="kind"><option value="main" ${row.kind === 'main' ? 'selected' : ''}>Principal (carrusel)</option><option value="secondary" ${row.kind === 'secondary' ? 'selected' : ''}>Secundario</option></select></div><div><label>Orden</label><input name="position" type="number" value="${row.position}"></div>`;
  modal(`<h2>${row.id ? 'Editar' : 'Nuevo'} ${cat ? 'categoría' : 'banner'}</h2>${cloudWarn()}<form id="sf" class="f">${fields}<label class="ck"><input type="checkbox" name="is_active" ${row.is_active ? 'checked' : ''}> Activo</label><div class="w"><label>Imagen</label><div class="imgs" id="im"></div></div><div class="w err" id="er"></div><div class="w" style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn g" id="cn">Cancelar</button><button class="btn">Guardar</button></div></form>`, true);
  draw(); $('#cn').onclick = close;
  $('#sf').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); const body = Object.fromEntries(f); body.is_active = f.has('is_active'); body.image_url = st.url; body.image_public_id = st.url === row.image_url ? undefined : st.pid;
    if (st.url === row.image_url) body.image_public_id = row.image_public_id || null;
    try { await api(`/${kind}${row.id ? '/' + row.id : ''}`, { method: row.id ? 'PUT' : 'POST', body }); close(); toast('Guardado'); show(); } catch (x) { $('#er').textContent = x.message; } };
}

// ----- pedidos -----
V.pedidos = async m => {
  const f = A.f; const qs = new URLSearchParams({ page: A.page }); if (f.q) qs.set('q', f.q); if (f.status) qs.set('status', f.status); if (f.user_id) qs.set('user_id', f.user_id);
  const d = await api('/orders?' + qs);
  m.innerHTML = `<h1>Pedidos${f.user_id ? ' <span class="pill y">de un cliente</span>' : ''}</h1><div class="bar"><input id="fq" placeholder="Buscar por N.º, cliente o teléfono…" value="${esc(f.q || '')}"><select id="fs"><option value="">Todos los estados</option>${Object.entries(STAT).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
  <div class="panel"><table><tr><th>N.º</th><th>Fecha</th><th>Cliente</th><th>Teléfono</th><th>Items</th><th>Total</th><th>Estado</th><th></th></tr>${d.items.map(o => `<tr><td><b>#${esc(o.code)}</b></td><td>${fd(o.created_at)}</td><td>${esc(o.recipient)}</td><td>${esc(o.phone)}</td><td>${o.item_count}</td><td>${money(o.total)}</td><td><span class="pill ${pillc(o.status)}">${esc(o.status_label)}</span></td><td><button class="btn g sm" data-o="${o.id}">Ver / gestionar</button></td></tr>`).join('') || '<tr><td colspan="8" class="hint">Sin pedidos.</td></tr>'}</table>${pager(d)}</div>`;
  $('#fs').value = f.status || ''; let t; $('#fq').oninput = e => { clearTimeout(t); t = setTimeout(() => { A.f.q = e.target.value; A.page = 1; show(); }, 350); }; $('#fs').onchange = e => { A.f.status = e.target.value; A.page = 1; show(); };
  bindPager(show); document.querySelectorAll('[data-o]').forEach(b => b.onclick = () => orderModal(b.dataset.o));
};
async function orderModal(id) {
  const o = await api('/orders/' + id);
  modal(`<h2>Pedido #${esc(o.code)}</h2><div class="two"><div><p><b>Cliente:</b> ${esc(o.customer || o.recipient)} ${o.username ? '(@' + esc(o.username) + ')' : ''}</p><p><b>Recibe:</b> ${esc(o.recipient)}</p><p><b>Teléfono:</b> ${esc(o.phone)}</p><p><b>Dirección:</b> ${esc(o.address)}, ${esc(o.city)}</p>${o.reference ? `<p><b>Referencia:</b> ${esc(o.reference)}</p>` : ''}${o.notes ? `<p><b>Notas:</b> ${esc(o.notes)}</p>` : ''}<p><b>Fecha:</b> ${fd(o.created_at)}</p><p><b>Pago:</b> contra entrega</p></div>
   <div><label style="font-weight:700">Estado</label><select id="ns" style="width:100%;padding:10px;border-radius:10px;border:1.5px solid #ddd;margin:6px 0 10px">${Object.entries(STAT).map(([k, v]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v}</option>`).join('')}</select><button class="btn" id="sv">Actualizar estado</button><p class="hint">Cancelar un pedido devuelve el stock.</p></div></div>
   <table style="margin-top:14px"><tr><th></th><th>Producto</th><th>Cant.</th><th>Precio</th><th>Subtotal</th></tr>${o.items.map(i => `<tr><td>${i.image ? `<img class="th" src="${esc(i.image)}" alt="">` : ''}</td><td>${esc(i.name)}<br><span class="hint">${esc(i.variant || '')}</span></td><td>${i.quantity}</td><td>${money(i.unit_price)}</td><td>${money(i.line_total)}</td></tr>`).join('')}</table>
   <p style="text-align:right;margin-top:10px">Subtotal ${money(o.subtotal)} · Envío ${money(o.shipping)} · <b>Total ${money(o.total)}</b></p><div style="text-align:right;margin-top:12px"><button class="btn g" id="cl">Cerrar</button></div>`);
  $('#cl').onclick = close; $('#sv').onclick = async () => { try { await api(`/orders/${id}/status`, { method: 'PUT', body: { status: $('#ns').value } }); toast('Estado actualizado'); close(); show(); } catch (x) { toast(x.message); } };
}

// ----- clientes -----
V.clientes = async m => {
  const f = A.f; const qs = new URLSearchParams({ page: A.page }); if (f.q) qs.set('q', f.q); const d = await api('/customers?' + qs);
  m.innerHTML = `<h1>Clientes</h1><div class="bar"><input id="fq" placeholder="Buscar por nombre, usuario o teléfono…" value="${esc(f.q || '')}"></div><div class="panel"><table><tr><th>Nombre</th><th>Usuario</th><th>Teléfono</th><th>Registro</th><th>Pedidos</th><th>Estado</th><th></th></tr>${d.items.map(u => `<tr><td><b>${esc(u.full_name)}</b></td><td>@${esc(u.username)}</td><td>${esc(u.phone || '')}</td><td>${fd(u.created_at)}</td><td>${u.orders}</td><td><span class="pill ${u.is_active ? 'ok' : 'bad'}">${u.is_active ? 'Activa' : 'Desactivada'}</span></td><td style="white-space:nowrap"><button class="btn g sm" data-or="${u.id}">Pedidos</button> <button class="btn g sm" data-tg="${u.id}" data-a="${u.is_active ? 0 : 1}">${u.is_active ? 'Desactivar' : 'Activar'}</button> <button class="btn g sm" data-pw="${u.id}">Nueva clave</button></td></tr>`).join('') || '<tr><td colspan="7" class="hint">Sin clientes.</td></tr>'}</table>${pager(d)}<p class="hint">Recuperación sin correo: usa «Nueva clave», asigna una contraseña temporal y comunícasela al cliente por teléfono/WhatsApp.</p></div>`;
  let t; $('#fq').oninput = e => { clearTimeout(t); t = setTimeout(() => { A.f.q = e.target.value; A.page = 1; show(); }, 350); }; bindPager(show);
  document.querySelectorAll('[data-or]').forEach(b => b.onclick = () => { A.view = 'pedidos'; A.f = { user_id: b.dataset.or }; A.page = 1; shell(); show(); });
  document.querySelectorAll('[data-tg]').forEach(b => b.onclick = async () => { await api(`/customers/${b.dataset.tg}/active`, { method: 'PUT', body: { is_active: b.dataset.a === '1' } }); toast('Cuenta actualizada'); show(); });
  document.querySelectorAll('[data-pw]').forEach(b => b.onclick = () => { modal(`<h2>Clave temporal</h2><form id="rf" class="f" style="grid-template-columns:1fr"><div><label>Nueva contraseña (mín. 8)</label><input name="new_password" minlength="8" required></div><div class="err" id="er"></div><button class="btn">Asignar</button></form>`, true); $('#rf').onsubmit = async e => { e.preventDefault(); try { await api(`/customers/${b.dataset.pw}/reset-password`, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); close(); toast('Clave asignada'); } catch (x) { $('#er').textContent = x.message; } }; });
};

// ----- banners -----
V.banners = async m => {
  const d = await api('/banners');
  m.innerHTML = `<h1>Banners<span class="r"><button class="btn" id="nb">+ Nuevo banner</button></span></h1>${cloudWarn()}<div class="panel"><table><tr><th></th><th>Título</th><th>Tipo</th><th>Orden</th><th>Estado</th><th></th></tr>${d.items.map(b => `<tr><td>${b.image_url ? `<img class="th" src="${esc(b.image_url)}" alt="">` : ''}</td><td><b>${esc(b.title)}</b> ${b.badge ? `<span class="pill y">${esc(b.badge)}</span>` : ''}</td><td>${b.kind === 'main' ? 'Principal' : 'Secundario'}</td><td>${b.position}</td><td><span class="pill ${b.is_active ? 'ok' : ''}">${b.is_active ? 'Activo' : 'Oculto'}</span></td><td style="white-space:nowrap"><button class="btn g sm" data-e="${b.id}">Editar</button> <button class="btn r sm" data-d="${b.id}">Eliminar</button></td></tr>`).join('')}</table></div>`;
  $('#nb').onclick = () => simpleForm('banners', null, d);
  document.querySelectorAll('[data-e]').forEach(b => b.onclick = () => simpleForm('banners', d.items.find(x => x.id == b.dataset.e), d));
  document.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (await ask('¿Eliminar banner?')) { await api('/banners/' + b.dataset.d, { method: 'DELETE' }); toast('Eliminado'); show(); } });
};

// ----- personalización -----
V.ajustes = async m => {
  const s = await api('/settings'); let logo = s.logo_url || '';
  const inp = (k, l, t = 'text', w = '') => `<div class="${w}"><label>${l}</label><input name="${k}" type="${t}" value="${esc(s[k] || '')}"></div>`;
  m.innerHTML = `<h1>Personalización de la tienda</h1>${cloudWarn()}<div class="panel"><form id="sf" class="f">${inp('store_name', 'Nombre de la tienda')}${inp('primary_color', 'Color principal', 'color')}<div class="w"><label>Logo</label><div class="imgs" id="lg"></div></div>${inp('promo_text', 'Texto promocional (pantalla de bienvenida)', 'text', 'w')}${inp('contact_phone', 'Teléfono')}${inp('contact_whatsapp', 'WhatsApp (con código de país, ej. 51987654321)')}${inp('contact_email', 'Correo de contacto (opcional, solo informativo)')}${inp('contact_address', 'Dirección / local')}${inp('shipping_cost', 'Costo de envío (S/)', 'number')}${inp('free_shipping_min', 'Envío gratis desde (S/, 0 = nunca)', 'number')}<div class="w"><label>Información general (se muestra en Ayuda y soporte)</label><textarea name="general_info" rows="3">${esc(s.general_info || '')}</textarea></div><div class="w err" id="er"></div><div class="w"><button class="btn">Guardar cambios</button></div></form><p class="hint">Banners, categorías visibles y ofertas se gestionan en sus propias secciones. «Destacado» y descuentos se editan en cada producto.</p></div>`;
  const draw = () => { $('#lg').innerHTML = (logo ? `<div class="im main"><img src="${esc(logo)}" alt=""><button type="button" id="rl">×</button></div>` : '') + `<label class="up">+ Subir<input type="file" id="fu" accept="image/jpeg,image/png,image/webp" hidden></label>`; if ($('#rl')) $('#rl').onclick = () => { logo = ''; draw(); }; $('#fu').onchange = async e => { try { toast('Subiendo…'); logo = (await upload(e.target.files[0], 'logos')).url; draw(); } catch (x) { toast(x.message); } }; }; draw();
  $('#sf').onsubmit = async e => { e.preventDefault(); const body = Object.fromEntries(new FormData(e.target)); body.logo_url = logo; try { await api('/settings', { method: 'PUT', body }); toast('Cambios guardados: ya se ven en la tienda'); } catch (x) { $('#er').textContent = x.message; } };
};

async function start() {
  try { const d = await api('/me'); A.admin = d.admin; A.cloud = d.cloudinary; } catch { A.admin = null; }
  if (!A.admin) return loginView();
  shell(); show();
}
start();
})();
