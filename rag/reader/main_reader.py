"""The main reader: a small vision model that turns the picture of a page into its elements."""

import modal

from .base import MAIN, MINUTE, WEIGHTS, app, main_image
from .prompt import PROMPT

PORT = 8000
MAX_TOKENS = 32_768


@app.cls(
    image=main_image,
    gpu=["L4", "A10"],
    volumes=WEIGHTS,
    max_containers=4,
    scaledown_window=MINUTE,
    timeout=20 * MINUTE,
    startup_timeout=15 * MINUTE,
)
@modal.concurrent(max_inputs=4)
class MainReader:
    @modal.enter()
    def start(self):
        import subprocess
        import time

        import httpx

        name, revision = MAIN
        self.server = subprocess.Popen(
            f"vllm serve {name} --revision {revision} --code-revision {revision} --trust-remote-code "
            f"--host 127.0.0.1 --port {PORT} --chat-template-content-format openai --gpu-memory-utilization 0.85 "
            "--max-model-len 65536 --max-num-batched-tokens 32768 --enable-prefix-caching".split()
            + ["--default-chat-template-kwargs", '{"enable_thinking": false}']
            # Only here: sent with a page, the server refuses the page.
            + ["--mm-processor-kwargs", '{"min_pixels": 2048, "max_pixels": 16777216}'],
        )
        while self.server.poll() is None:
            try:
                httpx.get(f"http://127.0.0.1:{PORT}/health", timeout=5).raise_for_status()
                return
            except httpx.HTTPError:
                time.sleep(2)
        raise RuntimeError("The reader did not start.")

    @modal.method()
    def read(self, pictures: list[bytes]) -> list[tuple[str, bool]]:
        """For each picture the answer, and whether it broke off."""
        import base64
        from concurrent.futures import ThreadPoolExecutor

        import httpx

        def one(picture: bytes) -> tuple[str, bool]:
            link = "data:image/jpeg;base64," + base64.b64encode(picture).decode()
            content = [{"type": "image_url", "image_url": {"url": link}}, {"type": "text", "text": PROMPT}]
            body = {
                "model": MAIN[0],
                "messages": [{"role": "user", "content": content}],
                "temperature": 0,
                "max_tokens": MAX_TOKENS,
            }
            r = httpx.post(f"http://127.0.0.1:{PORT}/v1/chat/completions", json=body, timeout=15 * MINUTE)
            # One page it can't take must not stop the others; the second reader gets it.
            if r.status_code == 400:
                print("The reader refused a page:", r.text[:500])
                return "", True
            r.raise_for_status()
            choice = r.json()["choices"][0]
            return choice["message"]["content"] or "", choice["finish_reason"] != "stop"

        with ThreadPoolExecutor(8) as pool:
            return list(pool.map(one, pictures))

    @modal.exit()
    def stop(self):
        self.server.terminate()
