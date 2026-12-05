from app.extensions import db
from app.models import Category, Banner

CATS = [("Celulares y accesorios", "#E4E0FF"), ("Moda", "#FFE0D2"), ("Hogar y cocina", "#FFF1C2"),
        ("Electrónicos", "#DCE9FF"), ("Belleza y salud", "#FFD9E4"), ("Deportes", "#D8F3E0"),
        ("Juguetes", "#FFEFC2"), ("Más categorías", "#EBE2FF")]


def slug(t):
    from app.routes.admin import slugify
    return slugify(t)


def seed():
    made = []
    for i, (name, color) in enumerate(CATS):
        if not Category.query.filter_by(slug=slug(name)).first():
            db.session.add(Category(name=name, slug=slug(name), bg_color=color, position=i))
            made.append(name)
    if not Banner.query.first():
        db.session.add(Banner(kind="main", title="Grandes ofertas", subtitle="Hasta", badge="-70%",
                              button_text="Comprar ahora", link="#/categorias"))
        made.append("banner principal")
    db.session.commit()
    return f"Creado: {', '.join(made) if made else 'nada nuevo (ya existía)'}"
