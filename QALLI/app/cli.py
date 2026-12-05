import os

import click
from sqlalchemy import func

from app.extensions import db
from app.models import User


def register(app):
    @app.cli.command("init-admin")
    @click.option("--reset", is_flag=True, help="Si el admin ya existe, restablece su clave con ADMIN_PASSWORD.")
    def init_admin(reset):
        """Crea el administrador desde ADMIN_USERNAME / ADMIN_PASSWORD (no pisa una clave ya cambiada salvo --reset)."""
        username = os.environ.get("ADMIN_USERNAME", "").strip().lower()
        password = os.environ.get("ADMIN_PASSWORD", "")
        if not username or len(password) < 10:
            raise click.ClickException("Define ADMIN_USERNAME y ADMIN_PASSWORD (mínimo 10 caracteres).")
        u = User.query.filter(func.lower(User.username) == username).first()
        if u and not u.is_admin:
            raise click.ClickException("Ese usuario pertenece a un cliente; elige otro ADMIN_USERNAME.")
        if not u:
            u = User(full_name="Administrador", username=username, is_admin=True, phone=None)
            click.echo("Administrador creado.")
        elif not reset:
            click.echo("El administrador ya existe: no se modifica (usa --reset para restablecer la clave).")
            return
        else:
            click.echo("Administrador existente: clave restablecida.")
        u.set_password(password)
        db.session.add(u)
        db.session.commit()

    @app.cli.command("seed-demo")
    def seed_demo():
        """Carga categorías, banner y ajustes iniciales (idempotente). No crea productos falsos."""
        from app.services.seed import seed
        click.echo(seed())
