import json
from pathlib import Path
import joblib
import numpy as np
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBRegressor
from lightgbm import LGBMRegressor

from preprocess import load_and_clean_pakwheels

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "data" / "pakwheels.csv"
ARTIFACTS_DIR = BASE_DIR / "artifacts"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)


def build_preprocessor(numeric_features, categorical_features):
    numeric_transformer = Pipeline(steps=[
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
    ])
    categorical_transformer = Pipeline(steps=[
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("onehot", OneHotEncoder(handle_unknown="ignore", min_frequency=20)),
    ])
    return ColumnTransformer(transformers=[
        ("num", numeric_transformer, numeric_features),
        ("cat", categorical_transformer, categorical_features),
    ])


def main():
    print("Loading & cleaning pakwheels.csv...")
    df = load_and_clean_pakwheels(str(DATA_PATH))
    print(f"Cleaned shape: {df.shape}")

    # Save cleaned dataset for k-NN Market Comparables later
    df.to_csv(ARTIFACTS_DIR / "cleaned_market_data.csv", index=False)

    feature_cols = [c for c in df.columns if c != "price_lacs"]
    numeric_features = ["model_year", "mileage_km", "engine_cc", "feature_count"]
    categorical_features = [c for c in feature_cols if c not in numeric_features]

    X = df[feature_cols]
    y = df["price_lacs"]

    # ZERO DATA LEAKAGE: Split BEFORE any fitting/scaling/encoding
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    models = {
        "Ridge Regression": Ridge(alpha=1.0),
        "Random Forest": RandomForestRegressor(
            n_estimators=150, max_depth=18, random_state=42, n_jobs=-1
        ),
        "XGBoost": XGBRegressor(
            n_estimators=400, learning_rate=0.06, max_depth=8,
            subsample=0.8, colsample_bytree=0.8, random_state=42, n_jobs=-1
        ),
        "LightGBM": LGBMRegressor(
            n_estimators=400, learning_rate=0.06, num_leaves=63,
            random_state=42, n_jobs=-1, verbose=-1
        ),
    }

    results = {}
    best_name, best_r2, best_pipeline = None, -999, None

    for name, estimator in models.items():
        print(f"\nTraining {name}...")
        pipeline = Pipeline(steps=[
            ("preprocessor", build_preprocessor(numeric_features, categorical_features)),
            ("model", estimator),
        ])
        pipeline.fit(X_train, y_train)
        preds = pipeline.predict(X_test)

        r2 = r2_score(y_test, preds)
        rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
        mae = float(mean_absolute_error(y_test, preds))

        results[name] = {
            "r2": round(float(r2), 4),
            "rmse_lacs": round(rmse, 3),
            "mae_lacs": round(mae, 3),
        }
        print(f"  R²: {r2:.4f} | RMSE: {rmse:.3f} lacs | MAE: {mae:.3f} lacs")

        # Save each model so UI Model Switcher works
        safe_name = name.lower().replace(" ", "_")
        joblib.dump(pipeline, ARTIFACTS_DIR / f"{safe_name}.joblib")

        if r2 > best_r2:
            best_r2 = r2
            best_name = name
            best_pipeline = pipeline

    # Save best model pointer & metrics
    metadata = {
        "best_model": best_name,
        "dataset_rows": int(len(df)),
        "metrics": results,
        "features": {
            "numeric": numeric_features,
            "categorical": categorical_features,
        },
        "dropdowns": {
            "make": sorted(df["make"].unique().tolist()),
            "engine_type": sorted(df["engine_type"].unique().tolist()),
            "transmission": sorted(df["transmission"].unique().tolist()),
            "assembly": sorted(df["assembly"].unique().tolist()),
            "body_type": sorted(df["body_type"].unique().tolist()),
        },
    }
    with open(ARTIFACTS_DIR / "metrics.json", "w") as f:
        json.dump(metadata, f, indent=2)

    print(f"\nDONE! Best Model: {best_name} (R² = {best_r2:.4f})")
    print(f"Artifacts saved in: {ARTIFACTS_DIR}")


if __name__ == "__main__":
    main()