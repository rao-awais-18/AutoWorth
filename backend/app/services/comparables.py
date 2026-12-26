from app.services.predictor import MARKET_DF


def find_comparables(car_dict: dict, top_k: int = 4) -> list:
    df = MARKET_DF[
        (MARKET_DF["make"].str.lower() == car_dict["make"].lower()) &
        (MARKET_DF["model"].str.lower() == car_dict["model"].lower())
    ].copy()

    if len(df) == 0:
        df = MARKET_DF[MARKET_DF["make"].str.lower() == car_dict["make"].lower()].copy()

    if len(df) == 0:
        return []

    df["dist"] = (
        (df["model_year"] - car_dict["model_year"]).abs() * 10
        + (df["mileage_km"] - car_dict["mileage_km"]).abs() / 10000.0
    )
    top = df.sort_values("dist").head(top_k)

    return [
        {
            "make": r["make"],
            "model": r["model"],
            "model_year": int(r["model_year"]),
            "mileage_km": int(r["mileage_km"]),
            "city": r["city"],
            "registered_in": r["registered_in"],
            "transmission": r["transmission"],
            "price_lacs": round(float(r["price_lacs"]), 2),
        }
        for _, r in top.iterrows()
    ]