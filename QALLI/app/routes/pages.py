from flask import Blueprint, render_template
from flask_wtf.csrf import generate_csrf

bp = Blueprint("pages", __name__)


@bp.get("/")
def shop():
    return render_template("shop.html", csrf=generate_csrf())


@bp.get("/admin")
@bp.get("/admin/")
def admin():
    return render_template("admin.html", csrf=generate_csrf())
