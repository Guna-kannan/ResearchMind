#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [ ! -d .venv ]; then python3.12 -m venv .venv; fi
source .venv/bin/activate
pip install onnxruntime==1.32.0 tokenizers==0.21.4
pip install --only-binary=:all: --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu llama-cpp-python==0.3.38 || pip install llama-cpp-python==0.3.38
python ai-service/setup_local.py
export LOCAL_LLM=1 DENSE=1
unset OPENAI_API_KEY
exec bash start.sh
