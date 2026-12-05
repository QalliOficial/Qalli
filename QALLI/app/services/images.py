"""Validación, optimización y subida de imágenes a Cloudinary (plan Free).

Las imágenes NUNCA se guardan en el disco de Render: se procesan en memoria y se envían a Cloudinary.
"""
import io

import cloudinary
import cloudinary.uploader
from flask import current_app
from PIL import Image, UnidentifiedImageError

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_SIDE = 1200          # px: reduce almacenamiento y transferencia en Cloudinary Free
FOLDERS = {"products", "categories", "banners", "logos", "profiles"}


class ImageError(Exception):
    pass


def configured():
    c = current_app.config
    return bool(c["CLOUDINARY_CLOUD_NAME"] and c["CLOUDINARY_API_KEY"] and c["CLOUDINARY_API_SECRET"])


def _configure():
    c = current_app.config
    cloudinary.config(cloud_name=c["CLOUDINARY_CLOUD_NAME"], api_key=c["CLOUDINARY_API_KEY"],
                      api_secret=c["CLOUDINARY_API_SECRET"], secure=True)


def optimize(raw: bytes) -> bytes:
    if len(raw) > current_app.config["MAX_IMAGE_BYTES"]:
        raise ImageError("La imagen supera 5 MB.")
    try:
        img = Image.open(io.BytesIO(raw))
        img.verify()
        img = Image.open(io.BytesIO(raw))
    except (UnidentifiedImageError, OSError, SyntaxError):
        raise ImageError("El archivo no es una imagen válida.")
    if img.format not in ALLOWED_FORMATS:
        raise ImageError("Formato no permitido. Usa JPG, PNG o WEBP.")
    if img.width * img.height > 40_000_000:
        raise ImageError("La imagen es demasiado grande.")
    img.thumbnail((MAX_SIDE, MAX_SIDE))
    has_alpha = img.mode in ("RGBA", "LA", "P")
    out = io.BytesIO()
    if has_alpha:
        img.convert("RGBA").save(out, "WEBP", quality=82, method=4)
    else:
        img.convert("RGB").save(out, "WEBP", quality=82, method=4)
    return out.getvalue()


def upload_image(file_storage, folder: str):
    """Devuelve (url, public_id)."""
    if folder not in FOLDERS:
        raise ImageError("Carpeta no válida.")
    if not configured():
        raise ImageError("Cloudinary no está configurado (faltan CLOUDINARY_* en las variables de entorno).")
    data = optimize(file_storage.read())
    _configure()
    try:
        res = cloudinary.uploader.upload(data, folder=f"qalli/{folder}", resource_type="image",
                                         format="webp")
    except Exception as exc:  # error de red / credenciales / cuota
        current_app.logger.error("Cloudinary upload failed: %s", exc)
        raise ImageError("No se pudo subir la imagen a Cloudinary. Revisa credenciales y cuota.")
    return res["secure_url"], res["public_id"]


def delete_image(public_id):
    if not public_id or not configured():
        return
    _configure()
    try:
        cloudinary.uploader.destroy(public_id, resource_type="image")
    except Exception as exc:
        current_app.logger.warning("Cloudinary delete failed for %s: %s", public_id, exc)
