from typing import List, Optional
from pydantic import BaseModel, Field


class CarInput(BaseModel):
    make: str
    model: str
    model_year: int = Field(..., ge=1985, le=2026)
    mileage_km: float = Field(..., ge=0, le=600000)
    engine_cc: float = Field(..., ge=600, le=6000)
    engine_type: str = "Petrol"
    transmission: str = "Automatic"
    registered_in: str = "Lahore"
    city: str = "Lahore"
    assembly: str = "Local"
    body_type: str = "Sedan"
    color: str = "White"
    feature_count: int = Field(default=10, ge=0, le=40)
    asking_price_lacs: Optional[float] = Field(default=None, ge=0)
    model_name: str = "XGBoost"
    market_multiplier: float = Field(default=1.0, ge=0.5, le=2.5)


class CompareRequest(BaseModel):
    car_a: CarInput
    car_b: CarInput


class FeedbackRequest(BaseModel):
    ref_id: str
    car_summary: str
    predicted_mid_lacs: float
    was_accurate: bool
    actual_price_lacs: Optional[float] = None