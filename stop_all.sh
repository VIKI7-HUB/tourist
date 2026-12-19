#!/usr/bin/env bash
if [ -f .yatra_pids ]; then
  kill $(cat .yatra_pids) 2>/dev/null || true
  rm -f .yatra_pids
fi
echo "YATRA services stopped."
