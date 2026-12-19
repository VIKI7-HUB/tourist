from __future__ import annotations

import os
from flask import Flask, jsonify
from sqlalchemy import event
from sqlalchemy.engine import Engine

from app.models import db


@event.listens_for(Engine, "connect")
def _enable_sqlite_fk(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def create_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__, instance_relative_config=True)
    os.makedirs(app.instance_path, exist_ok=True)
    default_db = f"sqlite:///{os.path.join(app.instance_path, 'core_engine.db')}"

    app.config.from_mapping(
        SECRET_KEY=os.environ.get("CORE_SECRET_KEY", "yatra-core-dev-secret"),
        SQLALCHEMY_DATABASE_URI=os.environ.get("CORE_DATABASE_URI", default_db),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
    )
    if test_config:
        app.config.update(test_config)

    db.init_app(app)

    from app.api.routes import api_v1_bp

    app.register_blueprint(api_v1_bp)

    @app.after_request
    def _cors_headers(response):
        response.headers.setdefault("Access-Control-Allow-Origin", "*")
        response.headers.setdefault("Access-Control-Allow-Headers", "Content-Type, Authorization")
        response.headers.setdefault("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS")
        return response

    @app.route("/")
    def root_index():
        return jsonify(
            {
                "service": "yatra-core-engine",
                "port": 5000,
                "status": "ONLINE",
                "api_prefix": "/api/v1",
            }
        )

    with app.app_context():
        db.create_all()

    return app
