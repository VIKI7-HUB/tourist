from __future__ import annotations

import os
from app import create_portal_app
from seed import seed_portal_cache

app = create_portal_app()
seed_portal_cache(app)

if __name__ == "__main__":
    port = int(os.environ.get("PORTAL_PORT", "8000"))
    app.run(host="0.0.0.0", port=port, debug=False)
