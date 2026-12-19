#!/usr/bin/env bash
set -e
PY="${PY:-python3}"
"$PY" -m pytest tests -v
