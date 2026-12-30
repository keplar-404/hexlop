"""The app, its containers and the exact models. No secrets here: the models are public."""

import modal

app = modal.App("hexlop-rag")
weights = modal.Volume.from_name("hexlop-rag-weights", create_if_missing=True)
WEIGHTS = {"/weights": weights}
MINUTE = 60

MAIN = ("infly/Infinity-Parser3-Preview", "099312c6fe487223f707313659643d1e90450c25")
EMBED = ("perplexity-ai/pplx-embed-v2-context-0.6b", "91073e9a1fa6f797033647ee7acc6ff27aad77fb")
RERANK = ("nvidia/Nemotron-3.5-Rerank-1B-BF16", "d92998e5f2759b9668c592dc1a7bd41fc8448ef6")

# work.py starts sandboxes, so it must name the same builder as the deploy (README).
BUILDER = "2025.06"

plain = modal.Image.debian_slim(python_version="3.13").uv_pip_install(
    "fastapi[standard]==0.128.0", "httpx==0.28.1", "lxml>=6", "pillow>=12"
).env({"MODAL_IMAGE_BUILDER_VERSION": BUILDER})

# Opens files of strangers: everything it needs is inside, because it has no network.
opener = (
    modal.Image.debian_slim(python_version="3.13")
    .apt_install(
        "libreoffice-writer-nogui",
        "libreoffice-impress-nogui",
        "fonts-liberation",
        "fonts-crosextra-carlito",
        "fonts-crosextra-caladea",
        "fonts-noto-core",
        "fonts-noto-cjk",
    )
    .uv_pip_install(
        "pypdfium2==5.16.1",
        "pikepdf==10.20.1",
        "python-calamine==0.12.0",
        "msoffcrypto-tool==6.1.2",
        "olefile>=0.47",
        "pillow>=12",
        "pillow-heif>=1",
        "lxml>=6",
    )
)

main_image = (
    modal.Image.debian_slim(python_version="3.12")
    .uv_pip_install("vllm==0.36.0", "httpx==0.28.1")
    .env(
        {
            "HF_HOME": "/weights/hf",
            "HF_XET_HIGH_PERFORMANCE": "1",
            # What it compiles at its first start is kept, so the next starts are faster.
            "VLLM_CACHE_ROOT": "/weights/vllm",
            "TRITON_CACHE_DIR": "/weights/triton",
        }
    )
)

# Paddle's own ready-made image has Python 3.10, which Modal no longer runs.
second_image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("libgl1", "libglib2.0-0", "libgomp1")
    .uv_pip_install(
        "paddlepaddle-gpu==3.3.1",
        "paddleocr[doc-parser]==3.8.0",
        extra_index_url="https://www.paddlepaddle.org.cn/packages/stable/cu126/",
        extra_options="--index-strategy unsafe-best-match",
    )
    .env({"PADDLE_PDX_CACHE_HOME": "/weights/paddle", "PADDLE_PDX_MODEL_SOURCE": "huggingface"})
)

search_image = (
    modal.Image.debian_slim(python_version="3.12")
    .uv_pip_install(
        "torch", "torchvision", "transformers==5.20.0", "sentence-transformers==6.1.0", "safetensors", "pillow", "tqdm"
    )
    .env({"HF_HOME": "/weights/hf", "HF_XET_HIGH_PERFORMANCE": "1"})
)
