# The Python service (3D engine and embeddings) as a container, for hosting it online so the
# Vercel copy of the app has 3D (docs/deploy-engine.md). Built as-is by a Hugging Face Space
# (Docker SDK); Render, Railway and Fly also work, as they set $PORT.
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never

RUN pip install --no-cache-dir uv==0.11.28

WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY app ./app

# Download the embedding model while building, so a fresh start does not wait for it
# (embed.py looks in /app/.models, next to app/).
RUN .venv/bin/python -c "from fastembed import TextEmbedding; TextEmbedding('BAAI/bge-small-en-v1.5', cache_dir='/app/.models')"

# Hugging Face Spaces run the container as user 1000.
RUN useradd -m -u 1000 user && chown -R user /app
USER user

EXPOSE 7860
CMD ["sh", "-c", "exec .venv/bin/uvicorn app.main:app --app-dir /app --host 0.0.0.0 --port ${PORT:-7860}"]
