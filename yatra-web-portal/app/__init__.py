from __future__ import annotations

import os
from flask import Flask
from app.models import portal_db


def create_portal_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__, instance_relative_config=True)
    os.makedirs(app.instance_path, exist_ok=True)
    default_db = f"sqlite:///{os.path.join(app.instance_path, 'portal_cache.db')}"

    app.config.from_mapping(
        SECRET_KEY=os.environ.get("PORTAL_SECRET_KEY", "yatra-portal-dev-secret"),
        SQLALCHEMY_DATABASE_URI=os.environ.get("PORTAL_DATABASE_URI", default_db),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
    )
    if test_config:
        app.config.update(test_config)

    portal_db.init_app(app)

    from app.portal.routes import portal_bp

    app.register_blueprint(portal_bp)

    with app.app_context():
        portal_db.create_all()

    return app
