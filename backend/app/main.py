import json
import uuid
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.schemas import CarInput, CompareRequest, FeedbackRequest
from app.services.predictor import METADATA, predict_car_price, compute_deal_verdict
from app.services.forecast import forecast_depreciation
from app.services.explainer import explain_price_drivers
from app.services.comparables import find_comparables
from app.utils.tax_estimator import estimate_transfer_tax_lacs

app = FastAPI(title="AutoWorth API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ARTIFACTS_DIR = Path(__file__).resolve().parents[1] / "ml" / "artifacts"
FEEDBACK_FILE = ARTIFACTS_DIR / "feedback.jsonl"


@app.get("/")
def health():
    return {"status": "ok", "service": "AutoWorth ML Valuation API"}


@app.get("/metadata")
def get_metadata():
    metrics = METADATA.get("metrics", {})
    available_metrics = {}
    for model_name, data in metrics.items():
        filename = model_name.lower().replace(" ", "_") + ".joblib"
        if (ARTIFACTS_DIR / filename).exists():
            available_metrics[model_name] = data

    return {
        **METADATA,
        "metrics": available_metrics if available_metrics else metrics,
    }


@app.post("/predict")
def predict(payload: CarInput):
    car_dict = payload.model_dump()
    ref_id = f"VAL-2026-{str(uuid.uuid4())[:6].upper()}"

    pred = predict_car_price(car_dict, payload.model_name, payload.market_multiplier)
    verdict = compute_deal_verdict(
        payload.asking_price_lacs,
        pred["price_low_lacs"],
        pred["price_high_lacs"],
        pred["predicted_mid_lacs"],
    )
    forecast = forecast_depreciation(car_dict, payload.model_name, payload.market_multiplier)
    drivers = explain_price_drivers(car_dict, payload.model_name, payload.market_multiplier)
    comparables = find_comparables(car_dict, top_k=4)
    tax = estimate_transfer_tax_lacs(payload.engine_cc)

    return {
        "ref_id": ref_id,
        "prediction": pred,
        "verdict": verdict,
        "depreciation_forecast": forecast,
        "price_drivers": drivers,
        "comparables": comparables,
        "tax_estimate": tax,
    }


@app.post("/compare")
def compare(payload: CompareRequest):
    return {
        "car_a": predict(payload.car_a),
        "car_b": predict(payload.car_b),
    }


@app.post("/feedback")
def save_feedback(payload: FeedbackRequest):
    with open(FEEDBACK_FILE, "a") as f:
        f.write(json.dumps(payload.model_dump()) + "\n")
    return {"saved": True, "ref_id": payload.ref_id}