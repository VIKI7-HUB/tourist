from __future__ import annotations

import os
import sys

import pytest

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CORE_DIR = os.path.join(ROOT_DIR, "yatra-core-engine")
PORTAL_DIR = os.path.join(ROOT_DIR, "yatra-web-portal")


def _load_core():
    for key in list(sys.modules):
        if key == "app" or key.startswith("app.") or key == "seed":
            sys.modules.pop(key, None)
    if PORTAL_DIR in sys.path:
        sys.path.remove(PORTAL_DIR)
    if CORE_DIR not in sys.path:
        sys.path.insert(0, CORE_DIR)


def _load_portal():
    for key in list(sys.modules):
        if key == "app" or key.startswith("app.") or key == "seed":
            sys.modules.pop(key, None)
    if CORE_DIR in sys.path:
        sys.path.remove(CORE_DIR)
    if PORTAL_DIR not in sys.path:
        sys.path.insert(0, PORTAL_DIR)


@pytest.fixture(scope="session")
def core_app(tmp_path_factory):
    os.environ["YATRA_ADMIN_PASSWORD"] = "WeakTestPass1!"
    _load_core()
    from app import create_app
    from seed import seed_database

    db_path = tmp_path_factory.mktemp("core") / "test_core.db"
    app = create_app(
        {
            "TESTING": True,
            "SQLALCHEMY_DATABASE_URI": f"sqlite:///{db_path}",
        }
    )
    seed_database(app)
    yield app


@pytest.fixture(scope="session")
def core_client(core_app):
    return core_app.test_client()


@pytest.fixture(scope="session")
def portal_app(tmp_path_factory):
    _load_portal()
    from app import create_portal_app
    from seed import seed_portal_cache

    db_path = tmp_path_factory.mktemp("portal") / "test_portal.db"
    app = create_portal_app(
        {
            "TESTING": True,
            "SQLALCHEMY_DATABASE_URI": f"sqlite:///{db_path}",
        }
    )
    seed_portal_cache(app)
    yield app


@pytest.fixture(scope="session")
def portal_client(portal_app):
    return portal_app.test_client()
