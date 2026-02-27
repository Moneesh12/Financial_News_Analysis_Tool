import sys
import os

# Must be set before transformers/torch imports so model loading never writes to stdout
os.environ['HF_HUB_DISABLE_PROGRESS_BARS'] = '1'
os.environ['HF_HUB_DISABLE_IMPLICIT_TOKEN'] = '1'
os.environ['TRANSFORMERS_VERBOSITY'] = 'error'
os.environ['TOKENIZERS_PARALLELISM'] = 'false'

import json
import torch
import torch.nn.functional as F
from transformers import AutoTokenizer, AutoModelForSequenceClassification
from transformers import logging as hf_logging
from typing import List
import sys as _sys

# Force ALL tqdm progress bars to stderr — never stdout
try:
    from tqdm import tqdm
    import tqdm as _tqdm_module
    _tqdm_module.tqdm = lambda *a, **kw: _tqdm_module.tqdm(*a, **{**kw, 'file': _sys.stderr})
except Exception:
    pass

# Silence HuggingFace logs and hub warnings completely
hf_logging.set_verbosity_error()
import os
os.environ["TOKENIZERS_PARALLELISM"] = "false"
os.environ["TRANSFORMERS_VERBOSITY"] = "error"
os.environ["HF_HUB_DISABLE_PROGRESS_BARS"] = "1"
os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"

# Suppress all warnings to stdout
import warnings
warnings.filterwarnings("ignore")
import logging
logging.disable(logging.WARNING)

# ===============================
# CONFIGURATION
# ===============================

MODEL_NAME = "ProsusAI/finbert"
MAX_LENGTH = 512

# ✅ CORRECT label order for ProsusAI/finbert:
# The model's config.id2label = {0: "positive", 1: "negative", 2: "neutral"}
# Previous code had these completely backwards!
LABEL_MAP = {
    0: "Positive",
    1: "Negative",
    2: "Neutral"
}

NEUTRAL_RESULT = {
    "sentiment": "Neutral",
    "confidence": 0.0,
    "probabilities": {
        "Negative": 0.0,
        "Neutral":  1.0,
        "Positive": 0.0
    }
}

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# ===============================
# LOAD MODEL ONCE
# ===============================

try:
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME, use_fast=False)
    model = AutoModelForSequenceClassification.from_pretrained(MODEL_NAME)
    model.to(device)
    model.eval()

    # Verify label map against model config at runtime
    if hasattr(model.config, 'id2label'):
        for idx, label in model.config.id2label.items():
            LABEL_MAP[int(idx)] = label.capitalize()

except Exception as e:
    print(json.dumps([]), flush=True)
    sys.stderr.write(f"[FATAL] Model load failed: {e}\n")
    sys.exit(1)

# ===============================
# PREDICTION FUNCTION
# Guarantees one result per input — index-safe for Node.js
# ===============================

def predict_batch(texts: List[str]):

    if not isinstance(texts, list):
        texts = [texts]

    # Pre-fill all results with neutral so indices always match
    final_results = [dict(NEUTRAL_RESULT) for _ in texts]
    # Deepcopy the probabilities dict to avoid shared references
    for r in final_results:
        r["probabilities"] = dict(NEUTRAL_RESULT["probabilities"])

    # Track which indices have real text
    valid_indices = []
    valid_texts = []

    for i, t in enumerate(texts):
        try:
            t = str(t).strip() if t is not None else ""
        except Exception:
            t = ""
        # Only accept plain non-empty strings
        if t and isinstance(t, str) and len(t) > 0:
            valid_indices.append(i)
            valid_texts.append(t)

    if not valid_texts:
        return final_results

    # Tokenize one at a time — avoids Python 3.14 fast-tokenizer batch bug
    for batch_i, original_i in enumerate(valid_indices):
        try:
            text = str(valid_texts[batch_i])

            # Use encode() directly — bypasses __call__ and the broken Rust path entirely
            token_ids = tokenizer.encode(
                text,
                add_special_tokens=True,
                truncation=True,
                max_length=MAX_LENGTH
            )
            # Pad to MAX_LENGTH manually
            pad_id = tokenizer.pad_token_id or 0
            token_ids = token_ids + [pad_id] * (MAX_LENGTH - len(token_ids))
            token_ids = token_ids[:MAX_LENGTH]

            input_ids = torch.tensor([token_ids], dtype=torch.long).to(device)
            attention_mask = torch.tensor(
                [[1 if t != pad_id else 0 for t in token_ids]],
                dtype=torch.long
            ).to(device)

            inputs = {"input_ids": input_ids, "attention_mask": attention_mask}

            with torch.inference_mode():
                outputs = model(**inputs)
                logits = outputs.logits

            probs = F.softmax(logits, dim=1)[0]
            confidence, predicted_class = torch.max(probs, dim=0)
            pred_idx = predicted_class.item()

            final_results[original_i] = {
                "sentiment": LABEL_MAP.get(pred_idx, "Neutral"),
                "confidence": round(confidence.item(), 4),
                "probabilities": {
                    LABEL_MAP.get(j, str(j)): round(probs[j].item(), 4)
                    for j in range(probs.shape[0])
                }
            }

        except Exception as e:
            sys.stderr.write(f"[ERROR] text {batch_i} failed: {e}\n")
            import traceback
            sys.stderr.write(traceback.format_exc() + "\n")
            # neutral fallback already set — continue with rest

    return final_results

# ===============================
# MAIN ENTRY
# ===============================

def main():
    try:
        raw_input = sys.stdin.read()

        if not raw_input.strip():
            print(json.dumps([]), flush=True)
            return

        data = json.loads(raw_input)

        if not isinstance(data, list) or len(data) == 0:
            print(json.dumps([]), flush=True)
            return

        results = predict_batch(data)

        # ONLY JSON OUTPUT — NOTHING ELSE ON STDOUT
        print(json.dumps(results), flush=True)

    except Exception as e:
        sys.stderr.write(f"[ERROR] main failed: {e}\n")
        print(json.dumps([]), flush=True)
        sys.exit(0)


if __name__ == "__main__":
    main()