from app.services.predictor import predict_car_price


def forecast_depreciation(car_dict: dict, model_name: str = "XGBoost", multiplier: float = 1.0) -> list:
    """Predict value over next 3 years assuming ~15,000 km/year."""
    base = predict_car_price(car_dict, model_name, multiplier)["predicted_mid_lacs"]
    results = [{"year_offset": 0, "label": "Today", "price_lacs": round(base, 2)}]

    current_val = base
    for yr in (1, 2, 3):
        sim = car_dict.copy()
        sim["model_year"] = max(1985, car_dict["model_year"] - yr)
        sim["mileage_km"] = min(600000, car_dict["mileage_km"] + (yr * 15000))
        pred = predict_car_price(sim, model_name, multiplier)["predicted_mid_lacs"]

        # Smooth monotonicity so tree noise never shows a car appreciating over time
        if pred >= current_val:
            pred = current_val * 0.92
        current_val = pred
        results.append({
            "year_offset": yr,
            "label": f"Yr {yr}",
            "price_lacs": round(current_val, 2),
        })

    return results