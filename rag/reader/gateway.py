"""The only door from outside (packages/shared/src/rag-client.ts calls it). Modal checks the key before it opens."""

import modal

from .base import MINUTE, app, plain
from .search import Searcher
from .work import embed_work, open_work, read_work

JOBS = {"open": open_work, "read": read_work, "embed": embed_work}


@app.function(image=plain, max_containers=3, scaledown_window=2 * MINUTE, timeout=2 * MINUTE)
@modal.concurrent(max_inputs=100)
@modal.asgi_app(requires_proxy_auth=True)
def web():
    from fastapi import FastAPI, HTTPException, Response
    from pydantic import BaseModel, Field

    door = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    class Query(BaseModel):
        query: str = Field(min_length=1, max_length=4_000)

    class Rank(Query):
        texts: list[str] = Field(max_length=100)

    @door.post("/start/{kind}")
    async def start(kind: str, args: dict):
        if kind not in JOBS:
            raise HTTPException(404)
        call = await JOBS[kind].spawn.aio(**{k: v for k, v in args.items() if v is not None})
        return {"id": call.object_id}

    @door.get("/result/{call_id}")
    async def result(call_id: str, response: Response):
        try:
            return await modal.FunctionCall.from_id(call_id).get.aio(timeout=0)
        except TimeoutError:
            response.status_code = 202
            return {}

    @door.post("/query")
    async def query(q: Query):
        return {"vector": await Searcher().query.remote.aio(q.query)}

    @door.post("/rerank")
    async def rerank(q: Rank):
        return {"scores": await Searcher().rerank.remote.aio(q.query, q.texts)} if q.texts else {"scores": []}

    @door.post("/wake")
    async def wake():
        await Searcher().wake.spawn.aio()
        return {}

    return door
