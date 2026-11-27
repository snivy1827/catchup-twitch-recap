"""Local-only OCR worker. Receives bounded images over stdin; never downloads media."""
import base64
import json
import sys
import time
import cv2
import numpy as np
from rapidocr_onnxruntime import RapidOCR

raw = sys.stdin.buffer.read(16_000_001)
if len(raw) > 16_000_000:
    raise ValueError("OCR input too large")
request = json.loads(raw)
if not isinstance(request.get("images"), list) or not 1 <= len(request["images"]) <= 3:
    raise ValueError("Expected one to three images")
engine = RapidOCR(intra_op_num_threads=2, inter_op_num_threads=1, use_cls=False,
                  det_limit_side_len=1600, det_limit_type="max", text_score=0.65)
results = []
for item in request["images"]:
    data = base64.b64decode(item["image"].split(",", 1)[-1], validate=True)
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if image is None or max(image.shape[:2]) > 4096:
        raise ValueError("Invalid OCR image")
    height, width = image.shape[:2]
    regions = item.get("regions", [{"name": "full", "x": 0, "y": 0, "w": 1, "h": 1}])
    if len(regions) > 6:
        raise ValueError("Too many OCR regions")
    lines = []
    started = time.perf_counter()
    for region in regions:
        x, y, w, h = [float(region[k]) for k in ["x", "y", "w", "h"]]
        if x < 0 or y < 0 or w <= 0 or h <= 0 or x+w > 1.00001 or y+h > 1.00001:
            raise ValueError("Invalid OCR region")
        left, top = int(x*width), int(y*height)
        original_crop = image[top:max(top+1,int((y+h)*height)), left:max(left+1,int((x+w)*width))]
        modes = region.get("variants", [region.get("preprocess", "original")])
        if not isinstance(modes, list) or not 1 <= len(modes) <= 3 or any(mode not in ["original","white-text","contrast"] for mode in modes):
            raise ValueError("Invalid OCR preprocessing variants")
        for mode in modes:
            crop = original_crop.copy()
            if mode == "white-text":
                mask = cv2.inRange(crop, np.array([150,150,150],dtype=np.uint8), np.array([255,255,255],dtype=np.uint8))
                crop = cv2.cvtColor(255-mask, cv2.COLOR_GRAY2BGR)
            elif mode == "contrast":
                gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
                gray = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(4,4)).apply(gray)
                crop = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)
            scale = min(4, max(1, float(region.get("scale", 1))))
            if scale != 1:
                crop = cv2.resize(crop, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
            rows, _ = engine(crop)
            for box, text, score in rows or []:
                if len(lines) >= 160:
                    break
                points = [[round((float(p[0])/scale+left)/width,5),round((float(p[1])/scale+top)/height,5)] for p in box]
                lines.append({"text": text[:200], "confidence": round(float(score),4),
                              "region": region["name"], "variant": mode, "box": points})
    results.append({"id": item["id"], "width": width, "height": height,
                    "seconds": round(time.perf_counter()-started,3), "lines": lines})
sys.stdout.write(json.dumps({"engine":"RapidOCR/PPOCRv4", "results":results},ensure_ascii=False))
