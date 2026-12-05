import re
import unicodedata
from datetime import timedelta, datetime, timezone
from decimal import Decimal, InvalidOperation

from flask import Blueprint, request, session, jsonify, current_app
from sqlalchemy import func, or_
from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import (User, Category, Product, ProductImage, ProductVariant, Order, Banner,
                        ORDER_STATUSES, STATUS_LABELS)
from app.routes.common import (err, admin_required, current_admin, throttled, register_fail, clear_fails,
                               clean_str, page_args)
from app.services import images
from app.services.settings import get_settings, save_settings, DEFAULTS

bp = Blueprint("admin_api", __name__, url_prefix="/admin/api")
HEX = re.compile(r"^#[0-9a-fA-F]{6}$")


def slugify(text):
    t = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-") or "categoria"


def paginate(q, serializer):
    size = current_app.config["PAGE_SIZE"]
    total = q.count()
    rows = q.offset((page_args() - 1) * size).limit(size).all()
    return jsonify({"items": [serializer(r) for r in rows], "page": page_args(),
                    "pages": max(1, -(-total // size)), "total": total})


# ---------- sesión admin ----------
@bp.post("/login")
def login():
    d = request.get_json(silent=True) or {}
    username = clean_str(d.get("username"), 30).lower()
    key = f"admin:{request.remote_addr}:{username}"
    if throttled(key):
        return err("Demasiados intentos. Espera unos minutos.", 429)
    u = User.query.filter(func.lower(User.username) == username, User.is_admin.is_(True)).first()
    if not u or not u.is_active or not u.check_password(d.get("password") or ""):
        register_fail(key)
        return err("Credenciales incorrectas.", 401)
    clear_fails(key)
    session.pop("uid", None); session.pop("aid", None)
    session["aid"] = u.id
    session.permanent = False   # la sesión admin termina al cerrar el navegador
    return jsonify({"admin": {"username": u.username}})


@bp.post("/logout")
def logout():
    session.pop("aid", None)
    return jsonify({"ok": True})


@bp.get("/me")
def me():
    a = current_admin()
    return jsonify({"admin": {"username": a.username} if a else None,
                    "cloudinary": images.configured()})


@bp.post("/password")
@admin_required
def admin_password():
    a = current_admin()
    d = request.get_json(silent=True) or {}
    if not a.check_password(d.get("current_password") or ""):
        return err("Contraseña actual incorrecta.", 403)
    n = d.get("new_password") or ""
    if len(n) < 10:
        return err("Usa al menos 10 caracteres.")
    a.set_password(n)
    db.session.commit()
    return jsonify({"ok": True})


# ---------- subida de imágenes ----------
@bp.post("/upload")
@admin_required
def upload():
    f = request.files.get("file")
    if not f:
        return err("Selecciona una imagen.")
    try:
        url, pid = images.upload_image(f, request.form.get("folder", "products"))
    except images.ImageError as e:
        return err(str(e), 400)
    return jsonify({"url": url, "public_id": pid})


@bp.post("/delete-image")
@admin_required
def delete_img():
    images.delete_image((request.get_json(silent=True) or {}).get("public_id"))
    return jsonify({"ok": True})


# ---------- dashboard ----------
@bp.get("/dashboard")
@admin_required
def dashboard():
    valid = Order.status != "cancelado"
    sales = db.session.query(func.coalesce(func.sum(Order.total), 0)).filter(valid).scalar()
    since = datetime.now(timezone.utc) - timedelta(days=6)
    rows = (db.session.query(func.date(Order.created_at), func.sum(Order.total))
            .filter(valid, Order.created_at >= since.replace(hour=0, minute=0, second=0))
            .group_by(func.date(Order.created_at)).all())
    by_day = {str(d): float(t) for d, t in rows}
    chart = []
    for i in range(6, -1, -1):
        day = (datetime.now(timezone.utc) - timedelta(days=i)).date()
        chart.append({"day": day.strftime("%d/%m"), "total": by_day.get(str(day), 0)})
    prods = Product.query.options(selectinload(Product.variants)).filter_by(is_active=True).all()
    low = sorted([p for p in prods if p.total_stock <= 5], key=lambda p: p.total_stock)[:10]
    recent = Order.query.order_by(Order.id.desc()).limit(8).all()
    return jsonify({
        "sales_total": float(sales), "orders_total": Order.query.count(),
        "orders_pending": Order.query.filter_by(status="pendiente").count(),
        "products_total": Product.query.count(),
        "customers_total": User.query.filter_by(is_admin=False).count(),
        "low_stock": [{"id": p.id, "name": p.name, "stock": p.total_stock} for p in low],
        "chart": chart,
        "recent": [{"code": o.code, "recipient": o.recipient, "total": float(o.total),
                    "status": STATUS_LABELS[o.status], "created_at": o.created_at.isoformat()} for o in recent],
    })


# ---------- productos ----------
def _product_admin(p):
    d = p.detail()
    d.update({"regular_price": float(p.price), "is_active": p.is_active, "is_featured": p.is_featured,
              "base_stock": p.stock, "images": [{"id": i.id, "url": i.url, "public_id": i.public_id} for i in p.images],
              "category_name": p.category.name if p.category else None})
    return d


def _dec(v, default=None):
    try:
        return Decimal(str(v)).quantize(Decimal("0.01"))
    except (InvalidOperation, ValueError):
        return default


def _apply_product(p, d):
    name = clean_str(d.get("name"), 200, True)
    if not name:
        return "El nombre es obligatorio."
    price = _dec(d.get("regular_price"))
    if price is None or price < 0:
        return "Precio no válido."
    try:
        disc = int(d.get("discount_percent") or 0)
        stock = int(d.get("stock") or 0)
        sold = int(d.get("sold_count") or 0)
        rating = Decimal(str(d.get("rating") or "4.5")).quantize(Decimal("0.1"))
    except (ValueError, InvalidOperation):
        return "Descuento, stock, ventas o calificación no válidos."
    if not (0 <= disc <= 90) or stock < 0 or sold < 0 or not (Decimal(0) <= rating <= Decimal(5)):
        return "Valores fuera de rango (descuento 0-90, stock ≥ 0, calificación 0-5)."
    cat = d.get("category_id")
    if cat and not db.session.get(Category, int(cat)):
        return "Categoría no válida."
    p.name, p.description = name, clean_str(d.get("description"), 5000)
    p.price, p.discount_percent, p.stock, p.sold_count, p.rating = price, disc, stock, sold, rating
    p.category_id = int(cat) if cat else None
    p.free_shipping = bool(d.get("free_shipping", True))
    p.is_featured, p.is_active = bool(d.get("is_featured")), bool(d.get("is_active", True))
    # imágenes: sincroniza lista y borra de Cloudinary las removidas
    incoming = [i for i in (d.get("images") or []) if isinstance(i, dict) and str(i.get("url", "")).startswith("https://")][:12]
    keep = {i["url"] for i in incoming}
    for old in list(p.images):
        if old.url not in keep:
            images.delete_image(old.public_id)
            p.images.remove(old)
    existing = {i.url: i for i in p.images}
    for pos, i in enumerate(incoming):
        if i["url"] in existing:
            existing[i["url"]].position = pos
        else:
            p.images.append(ProductImage(url=i["url"], public_id=i.get("public_id"), position=pos))
    # variantes: reemplazo completo (los pedidos guardan snapshot, no dependen de la variante)
    p.variants.clear()
    for v in (d.get("variants") or [])[:60]:
        try:
            vs = int(v.get("stock") or 0)
        except ValueError:
            return "Stock de variante no válido."
        color, size = clean_str(v.get("color"), 40), clean_str(v.get("size"), 40)
        if not color and not size:
            continue
        hexv = v.get("color_hex") if HEX.match(str(v.get("color_hex") or "")) else None
        p.variants.append(ProductVariant(color=color or None, color_hex=hexv, size=size or None,
                                         stock=max(0, vs), image_url=clean_str(v.get("image_url"), 500) or None))
    return None


@bp.get("/products")
@admin_required
def list_products():
    q = Product.query.options(selectinload(Product.images), selectinload(Product.variants),
                              selectinload(Product.category))
    term = clean_str(request.args.get("q"), 80)
    if term:
        q = q.filter(Product.name.ilike(f"%{term}%"))
    if request.args.get("category", type=int):
        q = q.filter(Product.category_id == request.args.get("category", type=int))
    st = request.args.get("status")
    if st == "active":
        q = q.filter(Product.is_active.is_(True))
    elif st == "inactive":
        q = q.filter(Product.is_active.is_(False))
    elif st == "featured":
        q = q.filter(Product.is_featured.is_(True))
    return paginate(q.order_by(Product.id.desc()), _product_admin)


@bp.get("/products/<int:pid>")
@admin_required
def get_product(pid):
    p = db.session.get(Product, pid)
    return jsonify(_product_admin(p)) if p else err("No encontrado", 404)


@bp.post("/products")
@admin_required
def create_product():
    p = Product(name="x", price=0)
    e = _apply_product(p, request.get_json(silent=True) or {})
    if e:
        db.session.rollback()
        return err(e)
    db.session.add(p)
    db.session.commit()
    return jsonify(_product_admin(p)), 201


@bp.put("/products/<int:pid>")
@admin_required
def update_product(pid):
    p = db.session.get(Product, pid)
    if not p:
        return err("No encontrado", 404)
    e = _apply_product(p, request.get_json(silent=True) or {})
    if e:
        db.session.rollback()
        return err(e)
    db.session.commit()
    return jsonify(_product_admin(p))


@bp.delete("/products/<int:pid>")
@admin_required
def delete_product(pid):
    p = db.session.get(Product, pid)
    if not p:
        return err("No encontrado", 404)
    for i in p.images:
        images.delete_image(i.public_id)
    db.session.delete(p)
    db.session.commit()
    return jsonify({"ok": True})


# ---------- categorías ----------
@bp.get("/categories")
@admin_required
def list_categories():
    rows = Category.query.order_by(Category.position, Category.id).all()
    return jsonify({"items": [dict(c.to_dict(), products=len(c.products)) for c in rows]})


def _apply_category(c, d):
    name = clean_str(d.get("name"), 80, True)
    if not name:
        return "El nombre es obligatorio."
    c.name = name
    slug, n = slugify(name), 1
    base = slug
    while Category.query.filter(Category.slug == slug, Category.id != (c.id or 0)).first():
        n += 1
        slug = f"{base}-{n}"
    c.slug = slug
    bg = d.get("bg_color") or "#FFF1C2"
    c.bg_color = bg if HEX.match(bg) else "#FFF1C2"
    try:
        c.position = int(d.get("position") or 0)
    except ValueError:
        return "Orden no válido."
    c.is_active = bool(d.get("is_active", True))
    url = d.get("image_url") or None
    if url != c.image_url:
        images.delete_image(c.image_public_id)
        c.image_url, c.image_public_id = url, (d.get("image_public_id") if url else None)
    return None


@bp.post("/categories")
@admin_required
def create_category():
    c = Category(name="x", slug="x")
    e = _apply_category(c, request.get_json(silent=True) or {})
    if e:
        return err(e)
    db.session.add(c)
    db.session.commit()
    return jsonify(c.to_dict()), 201


@bp.put("/categories/<int:cid>")
@admin_required
def update_category(cid):
    c = db.session.get(Category, cid)
    if not c:
        return err("No encontrada", 404)
    e = _apply_category(c, request.get_json(silent=True) or {})
    if e:
        db.session.rollback()
        return err(e)
    db.session.commit()
    return jsonify(c.to_dict())


@bp.delete("/categories/<int:cid>")
@admin_required
def delete_category(cid):
    c = db.session.get(Category, cid)
    if not c:
        return err("No encontrada", 404)
    images.delete_image(c.image_public_id)
    db.session.delete(c)     # los productos quedan sin categoría (ON DELETE SET NULL)
    db.session.commit()
    return jsonify({"ok": True})


# ---------- pedidos ----------
@bp.get("/orders")
@admin_required
def list_orders():
    q = Order.query.options(selectinload(Order.items), selectinload(Order.user))
    st = request.args.get("status")
    if st in ORDER_STATUSES:
        q = q.filter(Order.status == st)
    term = clean_str(request.args.get("q"), 60)
    if term:
        like = f"%{term}%"
        q = q.filter(or_(Order.code.ilike(like), Order.recipient.ilike(like), Order.phone.ilike(like)))
    if request.args.get("user_id", type=int):
        q = q.filter(Order.user_id == request.args.get("user_id", type=int))
    return paginate(q.order_by(Order.id.desc()), lambda o: dict(o.to_dict(), username=o.user.username if o.user else None))


@bp.get("/orders/<int:oid>")
@admin_required
def get_order(oid):
    o = db.session.get(Order, oid)
    if not o:
        return err("No encontrado", 404)
    return jsonify(dict(o.to_dict(), username=o.user.username if o.user else None,
                        customer=o.user.full_name if o.user else None))


@bp.put("/orders/<int:oid>/status")
@admin_required
def set_status(oid):
    o = db.session.get(Order, oid)
    new = (request.get_json(silent=True) or {}).get("status")
    if not o:
        return err("No encontrado", 404)
    if new not in ORDER_STATUSES:
        return err("Estado no válido.")
    if o.status == new:
        return jsonify(o.to_dict())
    # Cancelar devuelve el stock; reactivar un pedido cancelado lo vuelve a descontar si hay.
    if new == "cancelado" and o.status != "cancelado":
        for it in o.items:
            _restock(it, +it.quantity)
    elif o.status == "cancelado" and new != "cancelado":
        for it in o.items:
            if not _restock(it, -it.quantity, check=True):
                db.session.rollback()
                return err(f"No hay stock suficiente de «{it.name}» para reactivar el pedido.", 409)
    o.status = new
    db.session.commit()
    return jsonify(o.to_dict())


def _restock(item, delta, check=False):
    target = db.session.get(ProductVariant, item.variant_id) if item.variant_id else (
        db.session.get(Product, item.product_id) if item.product_id else None)
    if target is None:
        return True
    if check and target.stock + delta < 0:
        return False
    target.stock += delta
    return True


# ---------- clientes ----------
def _cust(u):
    return dict(u.to_dict(), is_active=u.is_active, created_at=u.created_at.isoformat(),
                orders=Order.query.filter_by(user_id=u.id).count())


@bp.get("/customers")
@admin_required
def list_customers():
    q = User.query.filter_by(is_admin=False)
    term = clean_str(request.args.get("q"), 60)
    if term:
        like = f"%{term}%"
        q = q.filter(or_(User.username.ilike(like), User.full_name.ilike(like), User.phone.ilike(like)))
    return paginate(q.order_by(User.id.desc()), _cust)


@bp.put("/customers/<int:uid>/active")
@admin_required
def customer_active(uid):
    u = db.session.get(User, uid)
    if not u or u.is_admin:
        return err("No encontrado", 404)
    u.is_active = bool((request.get_json(silent=True) or {}).get("is_active"))
    db.session.commit()
    return jsonify(_cust(u))


@bp.post("/customers/<int:uid>/reset-password")
@admin_required
def customer_reset(uid):
    """Recuperación sin correo: el admin fija una clave temporal y se la comunica al cliente."""
    u = db.session.get(User, uid)
    if not u or u.is_admin:
        return err("No encontrado", 404)
    pw = (request.get_json(silent=True) or {}).get("new_password") or ""
    if len(pw) < 8:
        return err("La clave temporal debe tener al menos 8 caracteres.")
    u.set_password(pw)
    db.session.commit()
    return jsonify({"ok": True})


# ---------- personalización ----------
@bp.get("/settings")
@admin_required
def get_settings_admin():
    return jsonify(get_settings(force=True))


@bp.put("/settings")
@admin_required
def put_settings():
    d = request.get_json(silent=True) or {}
    out = {}
    for k in DEFAULTS:
        if k in d:
            out[k] = str(d[k]).strip()[:1000]
    if "primary_color" in out and not HEX.match(out["primary_color"]):
        return err("Color no válido (usa formato #RRGGBB).")
    for k in ("shipping_cost", "free_shipping_min"):
        if k in out and (_dec(out[k]) is None or _dec(out[k]) < 0):
            return err("Costo de envío no válido.")
    if "logo_url" in out and out["logo_url"] and not out["logo_url"].startswith("https://"):
        return err("Logo no válido.")
    save_settings(out)
    return jsonify(get_settings(force=True))


# ---------- banners ----------
@bp.get("/banners")
@admin_required
def list_banners():
    return jsonify({"items": [b.to_dict() for b in Banner.query.order_by(Banner.kind, Banner.position, Banner.id).all()]})


def _apply_banner(b, d):
    title = clean_str(d.get("title"), 120, True)
    if not title:
        return "El título es obligatorio."
    b.title, b.subtitle = title, clean_str(d.get("subtitle"), 120)
    b.badge, b.button_text = clean_str(d.get("badge"), 30), clean_str(d.get("button_text"), 40) or "Comprar ahora"
    link = clean_str(d.get("link"), 200) or "#/categorias"
    if not (link.startswith("#/") or link.startswith("https://")):
        return "El enlace debe empezar con #/ o https://"
    b.link = link
    b.kind = d.get("kind") if d.get("kind") in ("main", "secondary") else "main"
    b.is_active = bool(d.get("is_active", True))
    try:
        b.position = int(d.get("position") or 0)
    except ValueError:
        return "Orden no válido."
    url = d.get("image_url") or None
    if url != b.image_url:
        images.delete_image(b.image_public_id)
        b.image_url, b.image_public_id = url, (d.get("image_public_id") if url else None)
    return None


@bp.post("/banners")
@admin_required
def create_banner():
    b = Banner(title="x")
    e = _apply_banner(b, request.get_json(silent=True) or {})
    if e:
        return err(e)
    db.session.add(b)
    db.session.commit()
    return jsonify(b.to_dict()), 201


@bp.put("/banners/<int:bid>")
@admin_required
def update_banner(bid):
    b = db.session.get(Banner, bid)
    if not b:
        return err("No encontrado", 404)
    e = _apply_banner(b, request.get_json(silent=True) or {})
    if e:
        db.session.rollback()
        return err(e)
    db.session.commit()
    return jsonify(b.to_dict())


@bp.delete("/banners/<int:bid>")
@admin_required
def delete_banner(bid):
    b = db.session.get(Banner, bid)
    if not b:
        return err("No encontrado", 404)
    images.delete_image(b.image_public_id)
    db.session.delete(b)
    db.session.commit()
    return jsonify({"ok": True})
