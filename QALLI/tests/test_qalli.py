import io

from app.extensions import db
from app.models import User, Product, ProductVariant, Order, Category
from tests.conftest import png_bytes

PRODUCT = {"name": "Auriculares", "description": "BT", "regular_price": 199.90, "discount_percent": 60, "stock": 0,
           "rating": 4.7, "sold_count": 12500, "free_shipping": True, "is_featured": True, "is_active": True,
           "images": [{"url": "https://res.cloudinary.com/x/a.webp", "public_id": "a"}],
           "variants": [{"color": "Negro", "color_hex": "#000000", "size": "", "stock": 5},
                        {"color": "Blanco", "color_hex": "#ffffff", "size": "M", "stock": 3}]}


def mk_product(admin, **over):
    r = admin.post("/admin/api/products", {**PRODUCT, **over})
    assert r.status_code == 201, r.get_json()
    return r.get_json()


# 1-3. arranque / pantallas / navegación
def test_pages_and_static_load(anon):
    for url in ["/", "/admin", "/healthz", "/static/js/app.js", "/static/css/app.css", "/static/js/admin.js"]:
        assert anon.get(url).status_code == 200, url
    assert anon.get("/ruta-inexistente").status_code == 200       # SPA: hash routes
    assert anon.get("/api/nada").status_code == 404
    assert anon.get("/api/bootstrap").status_code == 200


# 4-6. registro / login / logout
def test_register_login_logout(anon):
    body = {"full_name": "Ana", "username": "Ana_1", "password": "secreto123", "confirm_password": "secreto123", "phone": "987654321"}
    assert anon.post("/api/auth/register", body).status_code == 201
    assert anon.get("/api/auth/me").get_json()["user"]["username"] == "ana_1"
    anon.post("/api/auth/logout")
    assert anon.get("/api/auth/me").get_json()["user"] is None
    assert anon.post("/api/auth/register", body).status_code == 409                      # usuario único
    assert anon.post("/api/auth/login", {"username": "ana_1", "password": "mala"}).status_code == 401
    assert anon.post("/api/auth/login", {"username": "ANA_1", "password": "secreto123"}).status_code == 200
    bad = dict(body, username="otro", confirm_password="x")
    assert anon.post("/api/auth/register", bad).status_code == 400
    assert anon.post("/api/auth/register", dict(body, username="o2", password="123", confirm_password="123")).status_code == 400


def test_password_is_hashed_and_change(app, user):
    with app.app_context():
        u = User.query.filter_by(username="ana").first()
        assert "secreto123" not in u.password_hash and u.password_hash.startswith(("scrypt", "pbkdf2"))
    assert user.post("/api/auth/password", {"current_password": "zzz", "new_password": "nuevaclave1", "confirm_password": "nuevaclave1"}).status_code == 403
    assert user.post("/api/auth/password", {"current_password": "secreto123", "new_password": "nuevaclave1", "confirm_password": "nuevaclave1"}).status_code == 200
    user.post("/api/auth/logout")
    assert user.post("/api/auth/login", {"username": "ana", "password": "nuevaclave1"}).status_code == 200


# 7. seguridad del admin
def test_admin_protected(anon, user, app):
    for m, u in [("get", "/admin/api/dashboard"), ("get", "/admin/api/products"), ("post", "/admin/api/products"),
                 ("get", "/admin/api/orders"), ("get", "/admin/api/customers"), ("put", "/admin/api/settings")]:
        assert getattr(anon, m)(u).status_code == 401, u
        assert getattr(user, m)(u).status_code == 401, u            # un cliente tampoco entra
    assert user.post("/admin/api/login", {"username": "ana", "password": "secreto123"}).status_code == 401
    assert anon.post("/admin/api/login", {"username": "admin", "password": "mala"}).status_code == 401
    # el admin no entra por el login de clientes
    assert anon.post("/api/auth/login", {"username": "admin", "password": "claveadmin123"}).status_code == 401
    # registro nunca crea admin
    with app.app_context():
        assert User.query.filter_by(username="ana").first().is_admin is False


def test_csrf_enforced(app):
    c = app.test_client()
    r = c.post("/api/auth/login", json={"username": "a", "password": "b"})
    assert r.status_code == 400


# 8-12. productos + imágenes
def test_product_crud_and_images(admin, app):
    p = mk_product(admin)
    assert p["price"] == 79.96 and p["discount"] == 60 and p["stock"] == 8
    pid = p["id"]
    r = admin.put(f"/admin/api/products/{pid}", {**PRODUCT, "name": "Auriculares X", "regular_price": 100, "discount_percent": 10,
                                                 "images": [{"url": "https://res.cloudinary.com/x/b.webp", "public_id": "b"}], "variants": []})
    assert r.status_code == 200 and r.get_json()["name"] == "Auriculares X"
    assert "a" in app.calls["del"]                                   # imagen reemplazada borrada de Cloudinary
    assert admin.get(f"/admin/api/products/{pid}").get_json()["images"][0]["public_id"] == "b"
    assert admin.post("/admin/api/products", {**PRODUCT, "regular_price": -5}).status_code == 400
    assert admin.post("/admin/api/products", {**PRODUCT, "discount_percent": 95}).status_code == 400
    assert admin.delete(f"/admin/api/products/{pid}").status_code == 200
    assert "b" in app.calls["del"]
    assert admin.get(f"/admin/api/products/{pid}").status_code == 404


def test_image_upload_validation(admin, user, app):
    r = admin.post("/admin/api/upload", data={"file": (png_bytes(), "x.png"), "folder": "products"}, content_type="multipart/form-data")
    assert r.status_code == 200 and r.get_json()["url"].startswith("https://res.cloudinary.com/")
    assert app.calls["up"][0][0] == "qalli/products"
    bad = admin.post("/admin/api/upload", data={"file": (io.BytesIO(b"<script>alert(1)</script>"), "x.png"), "folder": "products"}, content_type="multipart/form-data")
    assert bad.status_code == 400
    assert admin.post("/admin/api/upload", data={"file": (png_bytes(), "x.png"), "folder": "../etc"}, content_type="multipart/form-data").status_code == 400
    r = user.post("/api/me/photo", data={"file": (png_bytes(), "me.png")}, content_type="multipart/form-data")
    assert r.status_code == 200 and "profiles" in r.get_json()["user"]["photo_url"]


def test_upload_without_cloudinary_config(app, admin):
    app.config["CLOUDINARY_CLOUD_NAME"] = ""
    r = admin.post("/admin/api/upload", data={"file": (png_bytes(), "x.png"), "folder": "products"}, content_type="multipart/form-data")
    assert r.status_code == 400 and "Cloudinary" in r.get_json()["error"]


# 13. categorías
def test_categories(admin, anon):
    r = admin.post("/admin/api/categories", {"name": "Moda", "bg_color": "#FFE0D2", "position": 1, "image_url": "https://res.cloudinary.com/x/c.webp", "image_public_id": "c"})
    assert r.status_code == 201
    cid = r.get_json()["id"]
    assert admin.put(f"/admin/api/categories/{cid}", {"name": "Moda y más", "is_active": False, "bg_color": "#FFE0D2"}).status_code == 200
    assert anon.get("/api/bootstrap").get_json()["categories"] == []         # oculta
    admin.put(f"/admin/api/categories/{cid}", {"name": "Moda y más", "is_active": True, "image_url": "https://res.cloudinary.com/x/c.webp"})
    assert len(anon.get("/api/bootstrap").get_json()["categories"]) == 1
    p = mk_product(admin, category_id=cid)
    assert admin.delete(f"/admin/api/categories/{cid}").status_code == 200
    assert admin.get(f"/admin/api/products/{p['id']}").get_json()["category_id"] is None


# 14-15. buscador y filtros
def test_search_and_filters(admin, anon):
    c1 = admin.post("/admin/api/categories", {"name": "Hogar"}).get_json()["id"]
    mk_product(admin, name="Freidora de aire", category_id=c1, regular_price=300, discount_percent=0, variants=[], stock=4)
    mk_product(admin, name="Zapatillas runner", regular_price=100, discount_percent=40, variants=[], stock=4)
    mk_product(admin, name="Oculto", is_active=False, variants=[], stock=1)
    g = lambda q: anon.get("/api/products?" + q).get_json()
    assert [p["name"] for p in g("q=freidora")["items"]] == ["Freidora de aire"]
    assert len(g("")["items"]) == 2                                      # el inactivo no aparece
    assert [p["name"] for p in g(f"category={c1}")["items"]] == ["Freidora de aire"]
    assert [p["name"] for p in g("deals=1")["items"]] == ["Zapatillas runner"]
    assert g("sort=price_desc")["items"][0]["name"] == "Freidora de aire"
    assert g("q=zzzz")["total"] == 0
    assert len(admin.get("/admin/api/products?status=inactive").get_json()["items"]) == 1


def test_pagination(admin, anon, app):
    app.config["PAGE_SIZE"] = 3
    for i in range(7):
        mk_product(admin, name=f"P{i}", variants=[], stock=1)
    d = anon.get("/api/products?page=3").get_json()
    assert d["pages"] == 3 and len(d["items"]) == 1


# 16. favoritos (por usuario)
def test_favorites(admin, user, anon, app):
    pid = mk_product(admin)["id"]
    assert anon.post(f"/api/favorites/{pid}").status_code == 401
    assert user.post(f"/api/favorites/{pid}").get_json()["favorite"] is True
    assert user.get("/api/favorites").get_json()["ids"] == [pid]
    other = app.test_client()
    from tests.conftest import Client
    o = Client(app)
    o.post("/api/auth/register", {"full_name": "Beto", "username": "beto", "password": "secreto123", "confirm_password": "secreto123", "phone": "912345678"})
    assert o.get("/api/favorites").get_json()["ids"] == []                # cada usuario ve los suyos
    assert user.post(f"/api/favorites/{pid}").get_json()["favorite"] is False


# 17-18. carrito
def test_cart_quote_and_persistence(admin, user, anon):
    p = mk_product(admin)
    v = p["variants"][0]["id"]
    q = anon.post("/api/cart/quote", {"items": [{"product_id": p["id"], "variant_id": v, "quantity": 2}]}).get_json()
    assert q["subtotal"] == 159.92 and q["shipping"] == 0 and q["total"] == 159.92
    q = anon.post("/api/cart/quote", {"items": [{"product_id": p["id"], "variant_id": v, "quantity": 9}]}).get_json()
    assert q["problems"] and "Stock insuficiente" in q["problems"][0]["error"]
    q = anon.post("/api/cart/quote", {"items": [{"product_id": p["id"], "quantity": 1}]}).get_json()
    assert "Elige una variante" in q["problems"][0]["error"]
    assert user.put("/api/cart", {"items": [{"product_id": p["id"], "variant_id": v, "quantity": 3, "selected": True}]}).status_code == 200
    assert user.get("/api/cart").get_json()["items"][0]["quantity"] == 3
    user.put("/api/cart", {"items": [{"product_id": p["id"], "variant_id": v, "quantity": 1, "selected": False}]})
    it = user.get("/api/cart").get_json()["items"]
    assert len(it) == 1 and it[0]["quantity"] == 1 and it[0]["selected"] is False


def test_shipping_rules(admin, anon):
    admin.put("/admin/api/settings", {"shipping_cost": "8.00", "free_shipping_min": "100"})
    p = mk_product(admin, name="Barato", regular_price=20, discount_percent=0, variants=[], stock=50, free_shipping=False)
    one = anon.post("/api/cart/quote", {"items": [{"product_id": p["id"], "quantity": 1}]}).get_json()
    assert one["shipping"] == 8 and one["total"] == 28
    six = anon.post("/api/cart/quote", {"items": [{"product_id": p["id"], "quantity": 6}]}).get_json()
    assert six["shipping"] == 0


# 19-22. pedidos, stock, admin
ADDR = {"recipient": "Ana Pérez", "phone": "987654321", "address": "Av. Siempre Viva 123", "city": "Lima"}


def test_full_purchase_flow(admin, user, anon, app):
    p = mk_product(admin)
    v = p["variants"][0]["id"]
    assert anon.post("/api/orders", {"items": [], "delivery": ADDR}).status_code == 401
    r = user.post("/api/orders", {"items": [{"product_id": p["id"], "variant_id": v, "quantity": 2}], "delivery": ADDR})
    assert r.status_code == 201, r.get_json()
    o = r.get_json()
    assert o["code"].startswith("QALLI") and o["total"] == 159.92 and o["status"] == "pendiente"
    with app.app_context():
        assert db.session.get(ProductVariant, v).stock == 3                  # stock descontado
        assert db.session.get(Product, p["id"]).sold_count == 12502
    # sobreventa imposible
    r = user.post("/api/orders", {"items": [{"product_id": p["id"], "variant_id": v, "quantity": 4}], "delivery": ADDR})
    assert r.status_code == 409
    # el cliente no puede manipular precios: el servidor ignora cualquier "price"
    r = user.post("/api/orders", {"items": [{"product_id": p["id"], "variant_id": v, "quantity": 1, "unit_price": 0.01}], "delivery": ADDR})
    assert r.get_json()["total"] == 79.96
    mine = user.get("/api/orders").get_json()["items"]
    assert len(mine) == 2
    assert user.get("/api/orders/counts").get_json()["por_pagar"] == 2
    assert user.get(f"/api/orders/{o['id']}").status_code == 200
    # otro cliente no ve pedidos ajenos
    from tests.conftest import Client
    other = Client(app)
    other.post("/api/auth/register", {"full_name": "Beto", "username": "beto", "password": "secreto123", "confirm_password": "secreto123", "phone": "912345678"})
    assert other.get(f"/api/orders/{o['id']}").status_code == 404
    # admin los ve y cambia estados
    lst = admin.get("/admin/api/orders?q=ana").get_json()
    assert lst["total"] == 2
    assert admin.put(f"/admin/api/orders/{o['id']}/status", {"status": "en_camino"}).get_json()["status"] == "en_camino"
    assert user.get("/api/orders?group=en_camino").get_json()["items"][0]["code"] == o["code"]
    assert admin.put(f"/admin/api/orders/{o['id']}/status", {"status": "inventado"}).status_code == 400
    assert admin.put(f"/admin/api/orders/{o['id']}/status", {"status": "entregado"}).status_code == 200
    assert len(user.get("/api/orders?group=entregado").get_json()["items"]) == 1
    # cancelar devuelve stock
    oid2 = mine[0]["id"]
    admin.put(f"/admin/api/orders/{oid2}/status", {"status": "cancelado"})
    with app.app_context():
        assert db.session.get(ProductVariant, v).stock == 3   # 5-2-1 = 2, cancelar el de 1 unidad devuelve 1
    d = admin.get("/admin/api/dashboard").get_json()
    assert d["orders_total"] == 2 and d["customers_total"] == 2 and d["sales_total"] == 159.92


def test_checkout_validation(admin, user):
    p = mk_product(admin, variants=[], stock=2)
    assert user.post("/api/orders", {"items": [{"product_id": p["id"], "quantity": 1}], "delivery": {"recipient": "x"}}).status_code == 400
    assert user.post("/api/orders", {"items": [{"product_id": 9999, "quantity": 1}], "delivery": ADDR}).status_code == 409
    admin.put(f"/admin/api/products/{p['id']}", {**PRODUCT, "variants": [], "stock": 2, "is_active": False})
    assert user.post("/api/orders", {"items": [{"product_id": p["id"], "quantity": 1}], "delivery": ADDR}).status_code == 409


def test_addresses(user):
    r = user.post("/api/addresses", ADDR)
    assert r.status_code == 201 and r.get_json()["is_default"] is True
    aid = r.get_json()["id"]
    assert user.put(f"/api/addresses/{aid}", {**ADDR, "city": "Cusco"}).get_json()["city"] == "Cusco"
    assert user.delete(f"/api/addresses/{aid}").status_code == 200
    assert user.get("/api/addresses").get_json()["items"] == []


# 23. personalización + banners
def test_customization(admin, anon):
    assert admin.put("/admin/api/settings", {"primary_color": "rojo"}).status_code == 400
    r = admin.put("/admin/api/settings", {"store_name": "Mi Tienda", "primary_color": "#FF0000", "contact_whatsapp": "51999999999",
                                          "logo_url": "https://res.cloudinary.com/x/logo.webp"})
    assert r.status_code == 200
    s = anon.get("/api/bootstrap").get_json()["settings"]
    assert s["store_name"] == "Mi Tienda" and s["primary_color"] == "#FF0000" and s["logo_url"].endswith("logo.webp")
    b = admin.post("/admin/api/banners", {"title": "Mega ofertas", "badge": "-50%", "link": "#/ofertas", "image_url": "https://res.cloudinary.com/x/b.webp", "image_public_id": "b"})
    assert b.status_code == 201
    assert anon.get("/api/bootstrap").get_json()["banners"][0]["title"] == "Mega ofertas"
    assert admin.post("/admin/api/banners", {"title": "x", "link": "javascript:alert(1)"}).status_code == 400
    admin.put(f"/admin/api/banners/{b.get_json()['id']}", {"title": "Nuevo título", "link": "#/ofertas", "is_active": False})
    assert anon.get("/api/bootstrap").get_json()["banners"] == []


# clientes
def test_customer_management(admin, user, anon):
    lst = admin.get("/admin/api/customers?q=ana").get_json()
    uid = lst["items"][0]["id"]
    assert admin.put(f"/admin/api/customers/{uid}/active", {"is_active": False}).get_json()["is_active"] is False
    assert user.get("/api/auth/me").get_json()["user"] is None            # sesión invalidada
    assert anon.post("/api/auth/login", {"username": "ana", "password": "secreto123"}).status_code == 403
    admin.put(f"/admin/api/customers/{uid}/active", {"is_active": True})
    assert admin.post(f"/admin/api/customers/{uid}/reset-password", {"new_password": "temporal123"}).status_code == 200
    assert anon.post("/api/auth/login", {"username": "ana", "password": "temporal123"}).status_code == 200


def test_xss_is_stored_raw_but_api_json(admin, anon):
    p = mk_product(admin, name="<img src=x onerror=alert(1)>", variants=[], stock=1)
    r = anon.get(f"/api/products/{p['id']}")
    assert r.mimetype == "application/json"      # el frontend escapa con esc()


def test_init_admin_cli(app):
    import os
    runner = app.test_cli_runner()
    os.environ["ADMIN_USERNAME"], os.environ["ADMIN_PASSWORD"] = "dueno", "unaclavelarga99"
    assert "creado" in runner.invoke(args=["init-admin"]).output
    os.environ["ADMIN_PASSWORD"] = "corta"
    assert runner.invoke(args=["init-admin"]).exit_code != 0
    with app.app_context():
        assert User.query.filter_by(username="dueno", is_admin=True).count() == 1
