import re
import numpy as np
import pandas as pd


def parse_price_pkr(val: str) -> float:
    """Convert 'PKR 16.5 lacs' or 'PKR 1.15 crore' into numeric PKR (lacs)."""
    if pd.isna(val):
        return np.nan
    s = str(val).lower().strip()
    if "call" in s or not any(ch.isdigit() for ch in s):
        return np.nan
    num_match = re.search(r"(\d+(?:\.\d+)?)", s.replace(",", ""))
    if not num_match:
        return np.nan
    num = float(num_match.group(1))
    if "crore" in s:
        return num * 100.0  # convert crore to lacs
    if "lac" in s:
        return num
    # Fallback if raw PKR was given
    if num > 10000:
        return num / 100000.0
    return num


def parse_mileage(val: str) -> float:
    if pd.isna(val):
        return np.nan
    num_match = re.search(r"(\d+)", str(val).replace(",", ""))
    return float(num_match.group(1)) if num_match else np.nan


def parse_engine_cc(val: str) -> float:
    if pd.isna(val):
        return np.nan
    num_match = re.search(r"(\d+(?:\.\d+)?)", str(val).replace(",", ""))
    return float(num_match.group(1)) if num_match else np.nan


def extract_make_model(title: str):
    if pd.isna(title):
        return "Unknown", "Unknown"
    parts = str(title).strip().split()
    make = parts[0].title() if len(parts) >= 1 else "Unknown"
    model = parts[1].title() if len(parts) >= 2 else "Unknown"
    return make, model


def extract_city(location: str) -> str:
    if pd.isna(location):
        return "Unknown"
    s = str(location).strip()
    if "," in s:
        s = s.split(",")[-1].strip()
    return s.split()[0].title() if s else "Unknown"


def load_and_clean_pakwheels(csv_path: str) -> pd.DataFrame:
    df = pd.read_csv(csv_path, low_memory=False)

    # Parse target & numeric columns
    df["price_lacs"] = df["price"].apply(parse_price_pkr)
    df["mileage_km"] = df["mileage"].apply(parse_mileage)
    df["engine_cc"] = df["engine_capacity"].apply(parse_engine_cc)
    df["model_year"] = pd.to_numeric(df["model_year"], errors="coerce")

    # Extract Make, Model, City, Feature Count
    make_model = df["title"].apply(extract_make_model)
    df["make"] = make_model.apply(lambda x: x[0])
    df["model"] = make_model.apply(lambda x: x[1])
    df["city"] = df["location"].apply(extract_city)
    df["feature_count"] = df["car_features"].fillna("").apply(
        lambda x: len([f for f in str(x).split("\n") if f.strip()])
    )

    # Drop invalid target rows & extreme noise
    df = df.dropna(subset=["price_lacs", "model_year", "mileage_km", "engine_cc"])
    df = df[(df["price_lacs"] >= 2.0) & (df["price_lacs"] <= 500.0)]
    df = df[(df["model_year"] >= 1985) & (df["model_year"] <= 2023)]
    df = df[(df["mileage_km"] >= 0) & (df["mileage_km"] <= 600000)]

    # Keep clean modeling columns
    keep_cols = [
        "make", "model", "model_year", "mileage_km", "engine_cc",
        "engine_type", "transmission", "registered_in", "city",
        "assembly", "body_type", "color", "feature_count", "price_lacs"
    ]
    df = df[keep_cols].copy()

    # Fill missing categorical values cleanly with "Unknown"
    cat_cols = ["engine_type", "transmission", "registered_in", "city", "assembly", "body_type", "color"]
    for col in cat_cols:
        df[col] = df[col].fillna("Unknown").astype(str).str.strip()

    return df.reset_index(drop=True)