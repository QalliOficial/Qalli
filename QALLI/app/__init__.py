import os

from dotenv import load_dotenv
from flask import Flask, render_template, jsonify, request
from flask_wtf.csrf import generate_csrf, CSRFError

from app.config import Config
from app.extensions import db, migrate, csrf

load_dotenv()


def create_app(overrides=None):
    app = Flask(__name__)
    app.config.from_object(Config)
    if overrides:
        app.config.update(overrides)
    if not app.config["SECRET_KEY"]:
        if app.config["IS_PROD"]:
            raise RuntimeError("Falta SECRET_KEY en las variables de entorno.")
        app.config["SECRET_KEY"] = "dev-only-insecure-key"
    if not app.config["SQLALCHEMY_DATABASE_URI"]:
        raise RuntimeError("Falta DATABASE_URL (cadena de conexión de Neon).")
    if app.config["SQLALCHEMY_DATABASE_URI"].startswith("sqlite"):
        app.config["SQLALCHEMY_ENGINE_OPTIONS"] = {}     # sqlite solo para pruebas locales
    app.config["TRUSTED_PROXIES"] = 1

    db.init_app(app)
    migrate.init_app(app, db)
    csrf.init_app(app)

    from app.routes import api, admin, pages
    app.register_blueprint(api.bp)
    app.register_blueprint(admin.bp)
    app.register_blueprint(pages.bp)

    from app import cli
    cli.register(app)

    if app.config["IS_PROD"]:
        from werkzeug.middleware.proxy_fix import ProxyFix
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    @app.after_request
    def headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("X-Frame-Options", "DENY")
        resp.headers.setdefault("Referrer-Policy", "same-origin")
        if request.path.startswith(("/api", "/admin/api")):
            resp.headers["Cache-Control"] = "no-store"
        elif request.path.startswith("/static"):
            resp.headers.setdefault("Cache-Control", "public, max-age=3600")
        return resp

    @app.errorhandler(CSRFError)
    def csrf_error(e):
        return jsonify({"error": "Sesión de seguridad expirada. Recarga la página."}), 400

    @app.errorhandler(413)
    def too_big(e):
        return jsonify({"error": "El archivo es demasiado grande (máx. 5 MB)."}), 413

    @app.errorhandler(404)
    def nf(e):
        if request.path.startswith(("/api", "/admin/api")):
            return jsonify({"error": "No encontrado"}), 404
        return render_template("shop.html", csrf=generate_csrf()), 200

    @app.errorhandler(500)
    def server_error(e):
        db.session.rollback()
        return jsonify({"error": "Error interno del servidor."}), 500

    @app.get("/healthz")
    def healthz():          # no toca la base de datos: no despierta Neon innecesariamente
        return "ok"

    return app
