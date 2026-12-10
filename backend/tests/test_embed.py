"""Embeddings with the real model. Skipped cleanly when the model cannot be loaded
(first run with no internet), because the app then uses its own lexical fallback."""

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app import main
from app.embed import MAX_TEXTS, embedder

TEXTS = [
    "A self-watering herb planter that sits on a kitchen windowsill.",
    "A windowsill pot for growing basil and mint that waters itself.",
    "A torque wrench for tightening the bolts on a bicycle wheel.",
]


@pytest.fixture(scope="module")
def client():
    with TestClient(main.app) as test_client:  # entering starts the background model load
        if not embedder.wait(timeout=600):  # the first run downloads about 67 MB
            pytest.skip(f"embedding model not available: {embedder.error or 'still loading'}")
        yield test_client


def test_health_names_the_model_once_loaded(client):
    assert client.get("/health").json()["embed_engine"] == "bge-small-en-v1.5"


def test_three_texts_become_unit_vectors_and_similar_texts_are_closer(client):
    response = client.post("/embed", json={"texts": TEXTS})
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"engine", "dim", "vectors"}
    assert body["engine"] == "bge-small-en-v1.5" and body["dim"] == 384

    vectors = np.array(body["vectors"])
    assert vectors.shape == (3, 384)
    assert np.allclose(np.linalg.norm(vectors, axis=1), 1.0, atol=1e-6)

    planter_vs_pot = float(vectors[0] @ vectors[1])
    planter_vs_wrench = float(vectors[0] @ vectors[2])
    pot_vs_wrench = float(vectors[1] @ vectors[2])
    assert planter_vs_pot > planter_vs_wrench + 0.1
    assert planter_vs_pot > pot_vs_wrench + 0.1


def test_same_text_gives_the_same_vector_and_order_is_kept(client):
    first = np.array(client.post("/embed", json={"texts": TEXTS}).json()["vectors"])
    reordered = np.array(client.post("/embed", json={"texts": TEXTS[::-1]}).json()["vectors"])
    assert np.allclose(first, reordered[::-1], atol=1e-5)


def test_empty_list_and_the_256_text_cap(client):
    empty = client.post("/embed", json={"texts": []}).json()
    assert empty["vectors"] == [] and empty["dim"] == 384
    assert len(client.post("/embed", json={"texts": ["a b c"] * MAX_TEXTS}).json()["vectors"]) == MAX_TEXTS
    assert client.post("/embed", json={"texts": ["x"] * (MAX_TEXTS + 1)}).status_code == 400
