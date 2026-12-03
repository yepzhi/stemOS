#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
VENV_PY="$REPO_ROOT/.venv-asr/bin/python"

if [ ! -x "$VENV_PY" ]; then
  echo "Missing .venv-asr Python at $VENV_PY" >&2
  exit 1
fi

export CUDA_VISIBLE_DEVICES=""
export HIP_VISIBLE_DEVICES=""
export ROCR_VISIBLE_DEVICES=""
export HF_HUB_DISABLE_XET="1"
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-6}"
export STEMOS_ASR_MODEL="${STEMOS_ASR_MODEL:-base.en}"

cd "$SCRIPT_DIR"
exec "$VENV_PY" -m uvicorn stemos_asr_server:app --host 127.0.0.1 --port 8015
