from datetime import datetime, timezone
from decimal import Decimal

from werkzeug.security import generate_password_hash, check_password_hash

from app.extensions import db


def now():
    return datetime.now(timezone.utc)


ORDER_STATUSES = ["pendiente", "confirmado", "preparando", "en_camino", "entregado", "cancelado"]
STATUS_LABELS = {
    "pendiente": "Pendiente", "confirmado": "Confirmado", "preparando": "Preparando",
    "en_camino": "En camino", "entregado": "Entregado", "cancelado": "Cancelado",
}
# Grupos que ve el cliente en "Mi cuenta" / "Mis pedidos"
GROUP_STATUSES = {
    "por_pagar": ["pendiente"],
    "en_camino": ["confirmado", "preparando", "en_camino"],
    "entregado": ["entregado"],
    "devuelto": ["cancelado"],
}


class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(120), nullable=False)
    username = db.Column(db.String(30), nullable=False, unique=True, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    phone = db.Column(db.String(20))
    photo_url = db.Column(db.String(500))
    photo_public_id = db.Column(db.String(200))
    is_admin = db.Column(db.Boolean, nullable=False, default=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime(timezone=True), default=now, nullable=False)

    def set_password(self, raw):
        self.password_hash = generate_password_hash(raw)

    def check_password(self, raw):
        return check_password_hash(self.password_hash, raw)

    def to_dict(self):
        return {"id": self.id, "full_name": self.full_name, "username": self.username,
                "phone": self.phone, "photo_url": self.photo_url}


class Category(db.Model):
    __tablename__ = "categories"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), nullable=False)
    slug = db.Column(db.String(100), nullable=False, unique=True)
    image_url = db.Column(db.String(500))
    image_public_id = db.Column(db.String(200))
    bg_color = db.Column(db.String(9), nullable=False, default="#FFF1C2")
    position = db.Column(db.Integer, nullable=False, default=0)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime(timezone=True), default=now, nullable=False)
    products = db.relationship("Product", back_populates="category")

    def to_dict(self):
        return {"id": self.id, "name": self.name, "slug": self.slug, "image_url": self.image_url,
                "bg_color": self.bg_color, "position": self.position, "is_active": self.is_active}


class Product(db.Model):
    __tablename__ = "products"
    __table_args__ = (
        db.CheckConstraint("price >= 0", name="ck_products_price"),
        db.CheckConstraint("discount_percent >= 0 AND discount_percent <= 90", name="ck_products_discount"),
        db.CheckConstraint("stock >= 0", name="ck_products_stock"),
    )
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False, index=True)
    description = db.Column(db.Text)
    price = db.Column(db.Numeric(10, 2), nullable=False)          # precio regular
    discount_percent = db.Column(db.Integer, nullable=False, default=0)
    stock = db.Column(db.Integer, nullable=False, default=0)      # solo si no hay variantes
    category_id = db.Column(db.Integer, db.ForeignKey("categories.id", ondelete="SET NULL"), index=True)
    rating = db.Column(db.Numeric(2, 1), nullable=False, default=Decimal("4.5"))
    sold_count = db.Column(db.Integer, nullable=False, default=0)
    free_shipping = db.Column(db.Boolean, nullable=False, default=True)
    is_featured = db.Column(db.Boolean, nullable=False, default=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True, index=True)
    created_at = db.Column(db.DateTime(timezone=True), default=now, nullable=False)
    category = db.relationship("Category", back_populates="products")
    images = db.relationship("ProductImage", back_populates="product", cascade="all, delete-orphan",
                             order_by="ProductImage.position, ProductImage.id")
    variants = db.relationship("ProductVariant", back_populates="product", cascade="all, delete-orphan",
                               order_by="ProductVariant.id")

    @property
    def final_price(self):
        p = Decimal(self.price) * (Decimal(100 - (self.discount_percent or 0)) / Decimal(100))
        return p.quantize(Decimal("0.01"))

    @property
    def total_stock(self):
        if self.variants:
            return sum(v.stock for v in self.variants)
        return self.stock

    def card(self):
        return {"id": self.id, "name": self.name, "price": float(self.final_price),
                "old_price": float(self.price) if self.discount_percent else None,
                "discount": self.discount_percent, "image": self.images[0].url if self.images else None,
                "stock": self.total_stock}

    def detail(self):
        d = self.card()
        d.update({
            "description": self.description or "", "rating": float(self.rating), "sold": self.sold_count,
            "free_shipping": self.free_shipping, "category_id": self.category_id,
            "images": [i.url for i in self.images],
            "variants": [v.to_dict() for v in self.variants],
        })
        return d


class ProductImage(db.Model):
    __tablename__ = "product_images"
    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    url = db.Column(db.String(500), nullable=False)
    public_id = db.Column(db.String(200))
    position = db.Column(db.Integer, nullable=False, default=0)
    product = db.relationship("Product", back_populates="images")


class ProductVariant(db.Model):
    __tablename__ = "product_variants"
    __table_args__ = (db.CheckConstraint("stock >= 0", name="ck_variants_stock"),)
    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    color = db.Column(db.String(40))
    color_hex = db.Column(db.String(9))
    size = db.Column(db.String(40))
    stock = db.Column(db.Integer, nullable=False, default=0)
    image_url = db.Column(db.String(500))
    product = db.relationship("Product", back_populates="variants")

    @property
    def label(self):
        return " · ".join(x for x in [self.color, self.size] if x)

    def to_dict(self):
        return {"id": self.id, "color": self.color, "color_hex": self.color_hex, "size": self.size,
                "stock": self.stock, "image_url": self.image_url}


class Favorite(db.Model):
    __tablename__ = "favorites"
    __table_args__ = (db.UniqueConstraint("user_id", "product_id", name="uq_favorite"),)
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=now, nullable=False)
    product = db.relationship("Product")


class Cart(db.Model):
    __tablename__ = "carts"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    updated_at = db.Column(db.DateTime(timezone=True), default=now, onupdate=now, nullable=False)
    items = db.relationship("CartItem", back_populates="cart", cascade="all, delete-orphan")


class CartItem(db.Model):
    __tablename__ = "cart_items"
    id = db.Column(db.Integer, primary_key=True)
    cart_id = db.Column(db.Integer, db.ForeignKey("carts.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    variant_id = db.Column(db.Integer, db.ForeignKey("product_variants.id", ondelete="CASCADE"))
    quantity = db.Column(db.Integer, nullable=False, default=1)
    selected = db.Column(db.Boolean, nullable=False, default=True)
    cart = db.relationship("Cart", back_populates="items")
    __table_args__ = (db.CheckConstraint("quantity > 0", name="ck_cart_qty"),)


class Address(db.Model):
    __tablename__ = "addresses"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    label = db.Column(db.String(40), default="Casa")
    recipient = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(20), nullable=False)
    address = db.Column(db.String(250), nullable=False)
    city = db.Column(db.String(80), nullable=False)
    reference = db.Column(db.String(250))
    is_default = db.Column(db.Boolean, nullable=False, default=False)

    def to_dict(self):
        return {"id": self.id, "label": self.label, "recipient": self.recipient, "phone": self.phone,
                "address": self.address, "city": self.city, "reference": self.reference,
                "is_default": self.is_default}


class Order(db.Model):
    __tablename__ = "orders"
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(20), unique=True, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), index=True)
    status = db.Column(db.String(20), nullable=False, default="pendiente", index=True)
    subtotal = db.Column(db.Numeric(10, 2), nullable=False)
    shipping = db.Column(db.Numeric(10, 2), nullable=False, default=0)
    total = db.Column(db.Numeric(10, 2), nullable=False)
    # Estructura lista para pagos futuros (no hay pasarela integrada)
    payment_method = db.Column(db.String(30), nullable=False, default="contra_entrega")
    payment_status = db.Column(db.String(20), nullable=False, default="pendiente")
    recipient = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(20), nullable=False)
    address = db.Column(db.String(250), nullable=False)
    city = db.Column(db.String(80), nullable=False)
    reference = db.Column(db.String(250))
    notes = db.Column(db.String(300))
    created_at = db.Column(db.DateTime(timezone=True), default=now, nullable=False, index=True)
    user = db.relationship("User")
    items = db.relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")

    def to_dict(self, with_items=True):
        d = {"id": self.id, "code": self.code, "status": self.status,
             "status_label": STATUS_LABELS.get(self.status, self.status),
             "subtotal": float(self.subtotal), "shipping": float(self.shipping), "total": float(self.total),
             "created_at": self.created_at.isoformat(), "recipient": self.recipient, "phone": self.phone,
             "address": self.address, "city": self.city, "reference": self.reference, "notes": self.notes,
             "payment_method": self.payment_method,
             "thumbs": [i.image_url for i in self.items[:3]], "item_count": sum(i.quantity for i in self.items)}
        if with_items:
            d["items"] = [i.to_dict() for i in self.items]
        return d


class OrderItem(db.Model):
    __tablename__ = "order_items"
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id", ondelete="SET NULL"))
    variant_id = db.Column(db.Integer, db.ForeignKey("product_variants.id", ondelete="SET NULL"))
    name = db.Column(db.String(200), nullable=False)
    variant_label = db.Column(db.String(100))
    image_url = db.Column(db.String(500))
    unit_price = db.Column(db.Numeric(10, 2), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    order = db.relationship("Order", back_populates="items")

    def to_dict(self):
        return {"product_id": self.product_id, "name": self.name, "variant": self.variant_label,
                "image": self.image_url, "unit_price": float(self.unit_price), "quantity": self.quantity,
                "line_total": float(self.unit_price * self.quantity)}


class StoreSetting(db.Model):
    __tablename__ = "store_settings"
    key = db.Column(db.String(60), primary_key=True)
    value = db.Column(db.Text)
    updated_at = db.Column(db.DateTime(timezone=True), default=now, onupdate=now)


class Banner(db.Model):
    __tablename__ = "banners"
    id = db.Column(db.Integer, primary_key=True)
    kind = db.Column(db.String(10), nullable=False, default="main")   # main | secondary
    title = db.Column(db.String(120), nullable=False)
    subtitle = db.Column(db.String(120))
    badge = db.Column(db.String(30))
    button_text = db.Column(db.String(40), default="Comprar ahora")
    link = db.Column(db.String(200), default="#/categorias")
    image_url = db.Column(db.String(500))
    image_public_id = db.Column(db.String(200))
    position = db.Column(db.Integer, nullable=False, default=0)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    def to_dict(self):
        return {"id": self.id, "kind": self.kind, "title": self.title, "subtitle": self.subtitle,
                "badge": self.badge, "button_text": self.button_text, "link": self.link,
                "image_url": self.image_url, "position": self.position, "is_active": self.is_active}
