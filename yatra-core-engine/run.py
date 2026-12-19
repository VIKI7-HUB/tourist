from __future__ import annotations

import os
from app import create_app
from seed import seed_database

app = create_app()
seed_database(app)

if __name__ == "__main__":
    port = int(os.environ.get("CORE_PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=False)
