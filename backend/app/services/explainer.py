from app.services.predictor import predict_car_price


def explain_price_drivers(car_dict: dict, model_name: str = "XGBoost", multiplier: float = 1.0) -> list:
    """Fast local sensitivity breakdown (SHAP-style directional impact in PKR lacs)."""
    base_price = predict_car_price(car_dict, model_name, multiplier)["predicted_mid_lacs"]
    drivers = []

    # 1. Transmission impact
    alt_trans = "Manual" if car_dict["transmission"].lower() == "automatic" else "Automatic"
    sim = {**car_dict, "transmission": alt_trans}
    diff = round(base_price - predict_car_price(sim, model_name, multiplier)["predicted_mid_lacs"], 2)
    if abs(diff) >= 0.1:
        drivers.append({
            "label": f"{car_dict['transmission']} Transmission",
            "impact_lacs": diff,
            "direction": "up" if diff > 0 else "down",
        })

    # 2. Mileage impact vs typical 60k km baseline
    sim_low_km = {**car_dict, "mileage_km": 50000}
    diff_km = round(base_price - predict_car_price(sim_low_km, model_name, multiplier)["predicted_mid_lacs"], 2)
    if abs(diff_km) >= 0.1:
        drivers.append({
            "label": f"{int(car_dict['mileage_km'] // 1000)}k km Mileage",
            "impact_lacs": diff_km,
            "direction": "up" if diff_km > 0 else "down",
        })

    # 3. Registration city impact
    sim_reg = {**car_dict, "registered_in": "Un-Registered"}
    diff_reg = round(base_price - predict_car_price(sim_reg, model_name, multiplier)["predicted_mid_lacs"], 2)
    if abs(diff_reg) >= 0.1:
        drivers.append({
            "label": f"{car_dict['registered_in']} Registered",
            "impact_lacs": diff_reg,
            "direction": "up" if diff_reg > 0 else "down",
        })

    # 4. Assembly impact
    alt_asm = "Local" if "import" in car_dict["assembly"].lower() else "Imported"
    sim_asm = {**car_dict, "assembly": alt_asm}
    diff_asm = round(base_price - predict_car_price(sim_asm, model_name, multiplier)["predicted_mid_lacs"], 2)
    if abs(diff_asm) >= 0.1:
        drivers.append({
            "label": f"{car_dict['assembly']} Assembly",
            "impact_lacs": diff_asm,
            "direction": "up" if diff_asm > 0 else "down",
        })

    # Sort by absolute impact and return top 4
    drivers.sort(key=lambda x: abs(x["impact_lacs"]), reverse=True)
    return drivers[:4]