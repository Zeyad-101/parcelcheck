"""Only infer similarity. n8n owns every order transition."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

tok = Tokenizer.from_file("/model/tokenizer.json")
tok.enable_truncation(max_length=96)
tok.enable_padding(pad_id=1, pad_token="<pad>")
opts = ort.SessionOptions()
opts.intra_op_num_threads = 2
session = ort.InferenceSession("/model/model.onnx", sess_options=opts, providers=["CPUExecutionProvider"])

def embed(texts):
    enc = tok.encode_batch(["query: " + text for text in texts])
    ids = np.asarray([e.ids for e in enc], dtype=np.int64)
    mask = np.asarray([e.attention_mask for e in enc], dtype=np.int64)
    tensors = {"input_ids": ids, "attention_mask": mask, "token_type_ids": np.zeros_like(ids)}
    hidden = session.run(None, {v.name: tensors[v.name] for v in session.get_inputs()})[0]
    pooled = (hidden * mask[:, :, None]).sum(axis=1)
    return pooled / np.maximum(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-9)

examples = {
    "edit": ["عايز اغير المقاس XL","ممكن تبدل المقاس لمقاس M","غير المقاس لو سمحت","change hoodie size to XL","I need a larger size","quiero la talla L","cambiar talla a XL"],
    "later": ["مش هكون موجود بكرة","ممكن تأجل التسليم","please reschedule delivery","I will be away tomorrow","mañana no puedo","otra fecha de entrega"],
    "question": ["مصاريف الشحن كام","امتى هيوصل الطلب","what is the delivery cost","when will it arrive","cuánto cuesta el envío"],
    "cancel": ["عايز الغي الأوردر","مش عايز الطلب","cancel my order","quiero cancelar mi pedido"],
    "address": ["عايز اغير العنوان","change the shipping address","cambiar la dirección"],
    "other": ["تمام","شكرا","yes please","no thanks","sí","confirm order","hello"],
}
labels = [label for label, rows in examples.items() for _ in rows]
refs = embed([text for rows in examples.values() for text in rows])

def predict(texts):
    output = []
    for start in range(0, len(texts), 8):
        for scores in embed(texts[start:start+8]) @ refs.T:
            top = int(scores.argmax())
            runner = max(s for s, label in zip(scores, labels) if label != labels[top])
            output.append(dict(intent=labels[top], similarity=round(float(scores[top]),4),
                               margin=round(float(scores[top]-runner),4)))
    return output

class API(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        try:
            size = int(self.headers["Content-Length"])
            if self.path != "/classify" or not 0 < size <= 150000:
                raise ValueError()
            texts = json.loads(self.rfile.read(size))["texts"]
            if not isinstance(texts,list) or len(texts)>100 or not all(isinstance(t,str) and len(t)<=300 for t in texts):
                raise ValueError()
            body = json.dumps({"predictions": predict(texts)}).encode()
        except (ValueError, KeyError, TypeError):
            self.send_error(400)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

print("Local E5 ready")
HTTPServer(("0.0.0.0", 8090), API).serve_forever()