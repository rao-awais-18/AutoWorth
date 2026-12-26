import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd

ARTIFACTS_DIR = Path(__file__).resolve().parents[2] / "ml" / "artifacts"

# Load metadata & models once at startup
with open(ARTIFACTS_DIR / "metrics.json", "r") as f:
    METADATA = json.load(f)

MODELS = {}
for name in METADATA["metrics"].keys():
    safe = name.lower().replace(" ", "_")
    path = ARTIFACTS_DIR / f"{safe}.joblib"
    if path.exists():
        MODELS[name] = joblib.load(path)

MARKET_DF = pd.read_csv(ARTIFACTS_DIR / "cleaned_market_data.csv")


def predict_car_price(car_dict: dict, model_name: str = "XGBoost", multiplier: float = 1.0) -> dict:
    if model_name not in MODELS:
        model_name = METADATA["best_model"]

    pipeline = MODELS[model_name]
    feature_cols = [
        "make", "model", "model_year", "mileage_km", "engine_cc",
        "engine_type", "transmission", "registered_in", "city",
        "assembly", "body_type", "color", "feature_count"
    ]
    input_df = pd.DataFrame([{k: car_dict[k] for k in feature_cols}])

    raw_pred = float(pipeline.predict(input_df)[0]) * multiplier
    raw_pred = max(2.0, raw_pred)

    # Check data support for Rare Variant Guardrail
    matches = MARKET_DF[
        (MARKET_DF["make"].str.lower() == car_dict["make"].lower()) &
        (MARKET_DF["model"].str.lower() == car_dict["model"].lower())
    ]
    sample_count = int(len(matches))

    if sample_count < 25:
        spread_pct = 0.14
        confidence = 68
        low_data_warning = True
    elif sample_count < 100:
        spread_pct = 0.09
        confidence = 82
        low_data_warning = False
    else:
        spread_pct = 0.06
        confidence = 91
        low_data_warning = False

    # Model-adjusted confidence based on R²
    model_r2 = METADATA["metrics"][model_name]["r2"]
    confidence = int(min(96, max(55, confidence * (model_r2 / 0.95))))

    low = round(raw_pred * (1 - spread_pct), 2)
    high = round(raw_pred * (1 + spread_pct), 2)

    return {
        "model_used": model_name,
        "predicted_mid_lacs": round(raw_pred, 2),
        "price_low_lacs": low,
        "price_high_lacs": high,
        "confidence_score": confidence,
        "low_data_warning": low_data_warning,
        "sample_support_count": sample_count,
    }


def compute_deal_verdict(asking_price: float, low: float, high: float, mid: float) -> dict:
    if asking_price is None or asking_price <= 0:
        return {"status": "NO ASKING PRICE", "diff_pct": 0.0, "color": "slate"}

    diff_pct = round(((asking_price - mid) / mid) * 100, 1)
    if asking_price < low:
        return {"status": "GREAT DEAL", "diff_pct": diff_pct, "color": "emerald"}
    if asking_price <= high:
        return {"status": "FAIR DEAL", "diff_pct": diff_pct, "color": "emerald"}
    if diff_pct <= 15:
        return {"status": "SLIGHTLY HIGH", "diff_pct": diff_pct, "color": "amber"}
    return {"status": "OVERPRICED", "diff_pct": diff_pct, "color": "crimson"}