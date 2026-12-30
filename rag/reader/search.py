"""Embedding and re-ranking. Questions have a GPU of their own, so a big upload never makes a search wait."""

import modal

from .base import EMBED, MINUTE, RERANK, WEIGHTS, app, search_image

COMMON = dict(image=search_image, gpu=["L4", "A10"], volumes=WEIGHTS, startup_timeout=10 * MINUTE)


def load_embedder():
    import torch
    from transformers import AutoModel, AutoTokenizer

    name, revision = EMBED
    model = AutoModel.from_pretrained(name, revision=revision, code_revision=revision, trust_remote_code=True)
    # The model's own way to load this asks for a setting that this version of transformers no longer keeps.
    model.tokenizer = AutoTokenizer.from_pretrained(name, revision=revision, padding_side="right")
    return model.to("cuda", torch.bfloat16).eval()


@app.cls(**COMMON, max_containers=2, scaledown_window=MINUTE, timeout=10 * MINUTE)
class Embedder:
    @modal.enter()
    def start(self):
        self.model = load_embedder()

    @modal.method()
    def embed(self, passages: list[str]) -> list[list[float]]:
        """The passages of one stretch of a file, in order: each vector also knows its neighbours."""
        return self.model.encode([passages], normalize_embeddings=True)[0].astype("float32").tolist()


# ponytail: the first question after a quiet time waits for the GPU to start; memory snapshots of the GPU
# (alpha at Modal) or min_containers=1 (about $530 a month) when that is too slow.
@app.cls(**COMMON, max_containers=2, scaledown_window=5 * MINUTE, timeout=2 * MINUTE)
@modal.concurrent(max_inputs=4)
class Searcher:
    @modal.enter()
    def start(self):
        import threading

        from sentence_transformers import CrossEncoder

        name, revision = RERANK
        self.embedder = load_embedder()
        self.ranker = CrossEncoder(name, revision=revision, device="cuda", model_kwargs={"dtype": "bfloat16"})
        self.one = threading.Lock()

    @modal.method()
    def query(self, question: str) -> list[float]:
        with self.one:
            return self.embedder.encode_queries([[question]], normalize_embeddings=True)[0][0].tolist()

    @modal.method()
    def rerank(self, question: str, texts: list[str]) -> list[float]:
        with self.one:
            return self.ranker.predict([(question, t) for t in texts], batch_size=16).tolist()

    @modal.method()
    def wake(self) -> None:
        pass
