from decimal import Decimal

from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import Product, ProductVariant, Order, OrderItem
from app.services.settings import get_settings


class OrderError(Exception):
    pass


def _clean(items):
    """Agrupa líneas repetidas y valida tipos."""
    merged = {}
    for it in items or []:
        try:
            pid = int(it.get("product_id"))
            vid = it.get("variant_id")
            vid = int(vid) if vid not in (None, "", 0) else None
            qty = int(it.get("quantity", 1))
        except (TypeError, ValueError, AttributeError):
            continue
        if qty < 1:
            continue
        key = (pid, vid)
        merged[key] = merged.get(key, 0) + min(qty, 99)
    return merged


def quote(items, lock=False):
    """Calcula líneas con precios y stock del SERVIDOR. Nunca confía en precios del cliente."""
    merged = _clean(items)
    lines, problems = [], []
    subtotal = Decimal("0.00")
    all_free = True
    for (pid, vid), qty in merged.items():
        q = Product.query.options(selectinload(Product.images)).filter_by(id=pid)
        if lock:
            q = q.with_for_update()
        p = q.first()
        if not p or not p.is_active:
            problems.append({"product_id": pid, "variant_id": vid, "error": "Producto no disponible"})
            continue
        variant = None
        if p.variants:
            if vid is None:
                problems.append({"product_id": pid, "variant_id": vid, "error": f"Elige una variante de {p.name}"})
                continue
            vq = ProductVariant.query.filter_by(id=vid, product_id=pid)
            if lock:
                vq = vq.with_for_update()
            variant = vq.first()
            if not variant:
                problems.append({"product_id": pid, "variant_id": vid, "error": "Variante no disponible"})
                continue
            stock = variant.stock
        else:
            stock = p.stock
        if qty > stock:
            problems.append({"product_id": pid, "variant_id": vid, "available": stock,
                             "error": f"Stock insuficiente de {p.name} (quedan {stock})"})
            continue
        price = p.final_price
        line_total = price * qty
        subtotal += line_total
        all_free = all_free and p.free_shipping
        image = (variant.image_url if variant and variant.image_url else (p.images[0].url if p.images else None))
        lines.append({"product": p, "variant": variant, "product_id": pid,
                      "variant_id": variant.id if variant else None, "name": p.name,
                      "variant_label": variant.label if variant else "", "image": image,
                      "unit_price": price, "old_price": p.price if p.discount_percent else None,
                      "quantity": qty, "stock": stock, "line_total": line_total})
    s = get_settings()
    cost = Decimal(s["shipping_cost"] or "0")
    free_min = Decimal(s["free_shipping_min"] or "0")
    if not lines or all_free or (free_min > 0 and subtotal >= free_min):
        shipping = Decimal("0.00")
    else:
        shipping = cost
    return {"lines": lines, "problems": problems, "subtotal": subtotal, "shipping": shipping,
            "total": subtotal + shipping}


def public_quote(q):
    return {
        "lines": [{"product_id": l["product_id"], "variant_id": l["variant_id"], "name": l["name"],
                   "variant": l["variant_label"], "image": l["image"], "unit_price": float(l["unit_price"]),
                   "old_price": float(l["old_price"]) if l["old_price"] else None,
                   "quantity": l["quantity"], "stock": l["stock"], "line_total": float(l["line_total"])}
                  for l in q["lines"]],
        "problems": q["problems"], "subtotal": float(q["subtotal"]),
        "shipping": float(q["shipping"]), "total": float(q["total"]),
    }


def create_order(user, items, delivery):
    """Transacción: revalida precios/stock con bloqueo de filas, descuenta stock y crea el pedido."""
    q = quote(items, lock=True)
    if q["problems"]:
        db.session.rollback()
        raise OrderError(q["problems"][0]["error"])
    if not q["lines"]:
        db.session.rollback()
        raise OrderError("No hay productos seleccionados.")
    order = Order(user_id=user.id, subtotal=q["subtotal"], shipping=q["shipping"], total=q["total"],
                  recipient=delivery["recipient"], phone=delivery["phone"], address=delivery["address"],
                  city=delivery["city"], reference=delivery.get("reference"), notes=delivery.get("notes"))
    db.session.add(order)
    for l in q["lines"]:
        order.items.append(OrderItem(product_id=l["product_id"], variant_id=l["variant_id"], name=l["name"],
                                     variant_label=l["variant_label"], image_url=l["image"],
                                     unit_price=l["unit_price"], quantity=l["quantity"]))
        if l["variant"]:
            l["variant"].stock -= l["quantity"]
        else:
            l["product"].stock -= l["quantity"]
        l["product"].sold_count += l["quantity"]
    db.session.flush()
    order.code = f"QALLI{12000 + order.id}"
    db.session.commit()
    return order
