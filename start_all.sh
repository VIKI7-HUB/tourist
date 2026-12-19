#!/usr/bin/env bash
set -e
PY="${PY:-python3}"
"$PY" yatra-core-engine/seed.py
"$PY" yatra-web-portal/seed.py
(cd yatra-core-engine && "$PY" run.py) &
CORE_PID=$!
(cd yatra-web-portal && "$PY" run.py) &
PORTAL_PID=$!
echo "$CORE_PID $PORTAL_PID" > .yatra_pids
echo "YATRA Core Engine (:5000) PID $CORE_PID | Web Portal (:8000) PID $PORTAL_PID"
