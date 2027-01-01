"""Reproducibly derive compact local illustrations; original files stay untouched."""
from pathlib import Path
from PIL import Image
import base64, hashlib, io, json

root = Path(__file__).resolve().parent.parent / "stock-images"
out = root / "compact"
out.mkdir(exist_ok=True)
for path in sorted(root.glob("*.mjs")):
    asset = json.loads(path.read_text().split("Object.freeze(", 1)[1].rsplit(")", 1)[0])
    original = base64.b64decode(asset["data"].split(",", 1)[1])
    assert hashlib.sha256(original).hexdigest() == asset["sha256"]
    im = Image.open(io.BytesIO(original)).convert("RGB")
    assert im.size == (720, 480)
    im = im.resize((384, 256), Image.Resampling.LANCZOS)
    for quality in range(76, 39, -3):
        buf = io.BytesIO()
        im.save(buf, format="JPEG", quality=quality, optimize=True, progressive=False)
        data = buf.getvalue()
        if len(data) <= 18000:
            break
    assert len(data) <= 18000 and len(data) < len(original)
    compact = dict(id=asset["id"], width=384, height=256, bytes=len(data),
                   sha256=hashlib.sha256(data).hexdigest(), source=asset["source"],
                   parentSha256=asset["sha256"], data="data:image/jpeg;base64,"+base64.b64encode(data).decode())
    (out / path.name).write_text("export default Object.freeze("+json.dumps(compact, separators=(",", ":"), ensure_ascii=False)+");\n")
    print(asset["id"],len(original),len(data),quality)
