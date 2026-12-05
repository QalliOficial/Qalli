"""Punto de entrada para Gunicorn (Render) y para `flask --app wsgi ...`."""
from app import create_app

app = create_app()

if __name__ == "__main__":
    app.run(debug=True, port=5000)
