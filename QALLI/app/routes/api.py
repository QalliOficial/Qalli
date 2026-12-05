from flask import Blueprint, request, session, jsonify, current_app
from sqlalchemy import or_, func
from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import (User, Category, Product, Favorite, Cart, CartItem, Address, Order, Banner,
                        GROUP_STATUSES)
from app.routes.common import (err, throttled, register_fail, clear_fails, current_user, login_required,
                               USERNAME_RE, PHONE_RE, clean_str, page_args)
from app.services import images
from app.services.orders import quote, public_quote, create_order, OrderError
from app.services.settings import get_settings

bp = Blueprint("api", __name__, url_prefix="/api")


# ---------- público ----------
@bp.get("/bootstrap")
def bootstrap():
    cats = Category.query.filter_by(is_active=True).order_by(Category.position, Category.id).all()
    banners = Banner.query.filter_by(is_active=True).order_by(Banner.position, Banner.id).all()
    return jsonify({"settings": get_settings(), "categories": [c.to_dict() for c in cats],
                    "banners": [b.to_dict() for b in banners]})


@bp.get("/products")
def products():
    q = Product.query.options(selectinload(Product.images), selectinload(Product.variants)).filter_by(is_active=True)
    term = clean_str(request.args.get("q"), 80)
    if term:
        like = f"%{term}%"
        q = q.filter(or_(Product.name.ilike(like), Product.description.ilike(like)))
    cat = request.args.get("category", type=int)
    if cat:
        q = q.filter(Product.category_id == cat)
    if request.args.get("deals"):
        q = q.filter(Product.discount_percent > 0)
    if request.args.get("featured"):
        q = q.filter(Product.is_featured.is_(True))
    ids = request.args.get("ids")
    if ids:
        try:
            q = q.filter(Product.id.in_([int(i) for i in ids.split(",")[:50]]))
        except ValueError:
            return err("ids inválidos")
    sort = request.args.get("sort", "new")
    order = {"price_asc": Product.price, "price_desc": Product.price.desc(),
             "discount": Product.discount_percent.desc(), "popular": Product.sold_count.desc()}.get(sort, Product.id.desc())
    size = current_app.config["PAGE_SIZE"]
    total = q.count()
    items = q.order_by(order, Product.id.desc()).offset((page_args() - 1) * size).limit(size).all()
    return jsonify({"items": [p.card() for p in items], "page": page_args(), "pages": max(1, -(-total // size)),
                    "total": total})


@bp.get("/products/<int:pid>")
def product(pid):
    p = Product.query.options(selectinload(Product.images), selectinload(Product.variants)).filter_by(id=pid).first()
    if not p or not p.is_active:
        return err("Producto no encontrado", 404)
    return jsonify(p.detail())


@bp.post("/cart/quote")
def cart_quote():
    items = (request.get_json(silent=True) or {}).get("items", [])
    if not isinstance(items, list) or len(items) > 100:
        return err("Carrito inválido")
    return jsonify(public_quote(quote(items)))


# ---------- autenticación ----------
@bp.post("/auth/register")
def register():
    d = request.get_json(silent=True) or {}
    name = clean_str(d.get("full_name"), 120, True)
    username = clean_str(d.get("username"), 30).lower()
    phone = clean_str(d.get("phone"), 20).replace(" ", "")
    pw, pw2 = d.get("password") or "", d.get("confirm_password") or ""
    if not name or len(name) < 2:
        return err("Escribe tu nombre completo.")
    if not USERNAME_RE.match(username):
        return err("Usuario: 3-30 caracteres (letras minúsculas, números, _ y .).")
    if not PHONE_RE.match(phone):
        return err("Teléfono no válido (solo números, 7 a 15 dígitos).")
    if len(pw) < 8 or len(pw) > 128:
        return err("La contraseña debe tener al menos 8 caracteres.")
    if pw != pw2:
        return err("Las contraseñas no coinciden.")
    if User.query.filter(func.lower(User.username) == username).first():
        return err("Ese nombre de usuario ya existe.", 409)
    u = User(full_name=name, username=username, phone=phone, is_admin=False)   # nunca admin por registro
    u.set_password(pw)
    db.session.add(u)
    db.session.commit()
    session.pop("uid", None); session.pop("aid", None)
    session["uid"] = u.id
    session.permanent = True
    return jsonify({"user": u.to_dict()}), 201


@bp.post("/auth/login")
def login():
    d = request.get_json(silent=True) or {}
    username = clean_str(d.get("username"), 30).lower()
    key = f"{request.remote_addr}:{username}"
    if throttled(key):
        return err("Demasiados intentos. Espera unos minutos.", 429)
    u = User.query.filter(func.lower(User.username) == username).first()
    if not u or u.is_admin or not u.check_password(d.get("password") or ""):
        register_fail(key)
        return err("Usuario o contraseña incorrectos.", 401)
    if not u.is_active:
        return err("Tu cuenta está desactivada. Contacta a la tienda.", 403)
    clear_fails(key)
    session.pop("uid", None); session.pop("aid", None)
    session["uid"] = u.id
    session.permanent = True
    return jsonify({"user": u.to_dict()})


@bp.post("/auth/logout")
def logout():
    session.pop("uid", None)
    return jsonify({"ok": True})


@bp.get("/auth/me")
def me():
    u = current_user()
    return jsonify({"user": u.to_dict() if u else None})


@bp.post("/auth/password")
@login_required
def change_password(u):
    d = request.get_json(silent=True) or {}
    if not u.check_password(d.get("current_password") or ""):
        return err("La contraseña actual no es correcta.", 403)
    new = d.get("new_password") or ""
    if len(new) < 8 or len(new) > 128:
        return err("La nueva contraseña debe tener al menos 8 caracteres.")
    if new != d.get("confirm_password"):
        return err("Las contraseñas no coinciden.")
    u.set_password(new)
    db.session.commit()
    return jsonify({"ok": True})


@bp.patch("/me")
@login_required
def update_me(u):
    d = request.get_json(silent=True) or {}
    if "full_name" in d:
        n = clean_str(d["full_name"], 120, True)
        if not n or len(n) < 2:
            return err("Nombre no válido.")
        u.full_name = n
    if "phone" in d:
        ph = clean_str(d["phone"], 20).replace(" ", "")
        if not PHONE_RE.match(ph):
            return err("Teléfono no válido.")
        u.phone = ph
    db.session.commit()
    return jsonify({"user": u.to_dict()})


@bp.post("/me/photo")
@login_required
def me_photo(u):
    f = request.files.get("file")
    if not f:
        return err("Selecciona una imagen.")
    try:
        url, pid = images.upload_image(f, "profiles")
    except images.ImageError as e:
        return err(str(e), 400)
    old = u.photo_public_id
    u.photo_url, u.photo_public_id = url, pid
    db.session.commit()
    images.delete_image(old)
    return jsonify({"user": u.to_dict()})


# ---------- carrito persistente ----------
def _cart_of(u):
    c = Cart.query.filter_by(user_id=u.id).first()
    if not c:
        c = Cart(user_id=u.id)
        db.session.add(c)
        db.session.flush()
    return c


@bp.get("/cart")
@login_required
def get_cart(u):
    c = Cart.query.filter_by(user_id=u.id).first()
    items = [{"product_id": i.product_id, "variant_id": i.variant_id, "quantity": i.quantity,
              "selected": i.selected} for i in (c.items if c else [])]
    return jsonify({"items": items})


@bp.put("/cart")
@login_required
def put_cart(u):
    items = (request.get_json(silent=True) or {}).get("items", [])
    if not isinstance(items, list) or len(items) > 100:
        return err("Carrito inválido")
    c = _cart_of(u)
    c.items.clear()
    db.session.flush()
    seen = set()
    for it in items:
        try:
            pid, qty = int(it["product_id"]), max(1, min(99, int(it["quantity"])))
            vid = int(it["variant_id"]) if it.get("variant_id") else None
        except (KeyError, TypeError, ValueError):
            continue
        if (pid, vid) in seen or not db.session.get(Product, pid):
            continue
        seen.add((pid, vid))
        c.items.append(CartItem(product_id=pid, variant_id=vid, quantity=qty, selected=bool(it.get("selected", True))))
    db.session.commit()
    return jsonify({"ok": True})


# ---------- favoritos ----------
@bp.get("/favorites")
@login_required
def favorites(u):
    favs = (Favorite.query.filter_by(user_id=u.id).order_by(Favorite.id.desc())
            .options(selectinload(Favorite.product).selectinload(Product.images)).all())
    prods = [f.product for f in favs if f.product.is_active]
    return jsonify({"ids": [p.id for p in prods], "items": [p.card() for p in prods]})


@bp.post("/favorites/<int:pid>")
@login_required
def toggle_fav(u, pid):
    if not db.session.get(Product, pid):
        return err("Producto no encontrado", 404)
    f = Favorite.query.filter_by(user_id=u.id, product_id=pid).first()
    if f:
        db.session.delete(f)
        state = False
    else:
        db.session.add(Favorite(user_id=u.id, product_id=pid))
        state = True
    db.session.commit()
    return jsonify({"favorite": state})


@bp.delete("/favorites")
@login_required
def clear_favs(u):
    Favorite.query.filter_by(user_id=u.id).delete()
    db.session.commit()
    return jsonify({"ok": True})


# ---------- direcciones ----------
def _addr_data(d):
    data = {"label": clean_str(d.get("label"), 40) or "Casa", "recipient": clean_str(d.get("recipient"), 120, True),
            "phone": clean_str(d.get("phone"), 20).replace(" ", ""), "address": clean_str(d.get("address"), 250, True),
            "city": clean_str(d.get("city"), 80, True), "reference": clean_str(d.get("reference"), 250)}
    if not all([data["recipient"], data["address"], data["city"]]):
        return None, "Completa destinatario, dirección y ciudad."
    if not PHONE_RE.match(data["phone"]):
        return None, "Teléfono no válido."
    return data, None


@bp.get("/addresses")
@login_required
def addresses(u):
    rows = Address.query.filter_by(user_id=u.id).order_by(Address.is_default.desc(), Address.id).all()
    return jsonify({"items": [a.to_dict() for a in rows]})


@bp.post("/addresses")
@login_required
def add_address(u):
    data, e = _addr_data(request.get_json(silent=True) or {})
    if e:
        return err(e)
    if Address.query.filter_by(user_id=u.id).count() >= 10:
        return err("Máximo 10 direcciones.")
    first = Address.query.filter_by(user_id=u.id).count() == 0
    a = Address(user_id=u.id, is_default=first, **data)
    db.session.add(a)
    db.session.commit()
    return jsonify(a.to_dict()), 201


@bp.put("/addresses/<int:aid>")
@login_required
def edit_address(u, aid):
    a = Address.query.filter_by(id=aid, user_id=u.id).first()
    if not a:
        return err("No encontrada", 404)
    data, e = _addr_data(request.get_json(silent=True) or {})
    if e:
        return err(e)
    for k, v in data.items():
        setattr(a, k, v)
    if (request.get_json(silent=True) or {}).get("is_default"):
        Address.query.filter_by(user_id=u.id).update({"is_default": False})
        a.is_default = True
    db.session.commit()
    return jsonify(a.to_dict())


@bp.delete("/addresses/<int:aid>")
@login_required
def del_address(u, aid):
    a = Address.query.filter_by(id=aid, user_id=u.id).first()
    if not a:
        return err("No encontrada", 404)
    db.session.delete(a)
    db.session.commit()
    return jsonify({"ok": True})


# ---------- pedidos ----------
@bp.post("/orders")
@login_required
def new_order(u):
    d = request.get_json(silent=True) or {}
    delivery, e = _addr_data(d.get("delivery") or {})
    if e:
        return err(e)
    delivery["notes"] = clean_str((d.get("delivery") or {}).get("notes"), 300)
    try:
        order = create_order(u, d.get("items") or [], delivery)
    except OrderError as ex:
        return err(str(ex), 409)
    # el carrito persistente se vacía de lo comprado
    c = Cart.query.filter_by(user_id=u.id).first()
    if c:
        bought = {(i.product_id, i.variant_id) for i in order.items}
        for ci in list(c.items):
            if (ci.product_id, ci.variant_id) in bought:
                db.session.delete(ci)
        db.session.commit()
    return jsonify(order.to_dict()), 201


@bp.get("/orders")
@login_required
def my_orders(u):
    q = Order.query.filter_by(user_id=u.id).options(selectinload(Order.items))
    group = request.args.get("group")
    if group in GROUP_STATUSES:
        q = q.filter(Order.status.in_(GROUP_STATUSES[group]))
    term = clean_str(request.args.get("q"), 40)
    if term:
        q = q.filter(Order.code.ilike(f"%{term}%"))
    size = current_app.config["PAGE_SIZE"]
    total = q.count()
    rows = q.order_by(Order.id.desc()).offset((page_args() - 1) * size).limit(size).all()
    return jsonify({"items": [o.to_dict(with_items=False) for o in rows], "pages": max(1, -(-total // size))})


@bp.get("/orders/counts")
@login_required
def order_counts(u):
    rows = db.session.query(Order.status, func.count()).filter_by(user_id=u.id).group_by(Order.status).all()
    by = dict(rows)
    return jsonify({g: sum(by.get(s, 0) for s in sts) for g, sts in GROUP_STATUSES.items()})


@bp.get("/orders/<int:oid>")
@login_required
def order_detail(u, oid):
    o = Order.query.filter_by(id=oid, user_id=u.id).first()
    if not o:
        return err("Pedido no encontrado", 404)
    return jsonify(o.to_dict())
