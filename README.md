# AutoWorth

**AI-Powered Used Car Valuation, Deal Verdict & Market Comparison Platform**

AutoWorth is a full-stack machine learning web application built for the Pakistan automotive market. It combines a **Python ML backend** for real-time pricing, SHAP explainability, and 3-year depreciation forecasting with a **React + Vite frontend** featuring an animated automotive instrument cluster and in-browser vehicle image validation.

**Live Demo:** https://autoworth-ai.vercel.app  
**Backend API:** https://autoworth-api-h2b1.onrender.com/docs

---

## Key Features

- **3-Dial Instrument Cluster (`
Valuate` Tab):** Live animated SVG gauges for **Model Confidence**, **Asking Price vs. Market Range**, and **Condition Rating**.
- **Hybrid Machine Learning Pipeline:**
  - **Core Pricing ML (Python / FastAPI):** Trains and serves `
XGBoost`, `
LightGBM`, `
Random Forest`, and `
Ridge Regression` models.
  - **In-Browser Vision Validation (`
COCO-SSD`):** Uses `@tensorflow/tfjs` and `@tensorflow-models/coco-ssd` on the client side to reject non-vehicle images before generating condition scores or valuation cards.
- **SHAP Price Drivers (Interactive Donut Chart):** Visualizes positive and negative price impacts (transmission, registration city, mileage, assembly) with hover-linked highlighting.
- **3-Year Depreciation Timeline:** Interactive milestone curve showing projected resale value and retention percentage (Today -> Yr 1 -> Yr 2 -> Yr 3).
- **Side-by-Side Vehicle Comparison (`
Compare` Tab):** Dual racing gauges comparing two cars across 8 specifications, market range, confidence, and 3-year retention.
- **Model Accuracy Leaderboard (`
Models` Tab):** Switch the active valuation engine directly from circular radial R2 dials (XGBoost best at 0.9539).
- **Exportable Valuation Cards:** Download crisp 16:9 horizontal or 4:5 vertical PNG/PDF cards featuring a dynamic QR verification code.

**Live Demo:** https://autoworth-six.vercel.app  
**Backend API:** https://autoworth-api-h2b1.onrender.com/docs

---

## Tech Stack

| Layer | Technologies |
| :**Live Demo:** https://autoworth-six.vercel.app  
**Backend API:** https://autoworth-api-h2b1.onrender.com/docs

--- | :**Live Demo:** https://autoworth-six.vercel.app  
**Backend API:** https://autoworth-api-h2b1.onrender.com/docs

--- |
| **Frontend** | React, Vite, Tailwind CSS, Recharts, Lucide Icons, html-to-image, jsPDF, qrcode.react |
| **Client-Side ML** | @tensorflow/tfjs, @tensorflow-models/coco-ssd, @imgly/background-removal |
| **Backend & ML** | Python, FastAPI, Uvicorn, XGBoost, LightGBM, Scikit-learn (Random Forest, Ridge), SHAP |

**Live Demo:** https://autoworth-six.vercel.app  
**Backend API:** https://autoworth-api-h2b1.onrender.com/docs

---

## Model Leaderboard

| Model | R2 Score | RMSE (Lacs) | MAE (Lacs) |
| :**Live Demo:** https://autoworth-six.vercel.app  
**Backend API:** https://autoworth-api-h2b1.onrender.com/docs

--- | :**Live Demo:** https://autoworth-six.vercel.app  
**Backend API:** https://autoworth-api-h2b1.onrender.com/docs

---: | :**Live Demo:** https://autoworth-six.vercel.app  
**Backend API:** https://autoworth-api-h2b1.onrender.com/docs

---: | :**Live Demo:** https://autoworth-six.vercel.app  
**Backend API:** https://autoworth-api-h2b1.onrender.com/docs

---: |
| **XGBoost (Best)** | **0.9539** | **7.412** | **2.618** |
| LightGBM | 0.9502 | 7.698 | 2.662 |
| Random Forest | 0.9293 | 9.174 | 2.663 |
| Ridge Regression | 0.7190 | 18.294 | 7.949 |

**Live Demo:** https://autoworth-six.vercel.app  
**Backend API:** https://autoworth-api-h2b1.onrender.com/docs

---

## Local Setup

### 1. Backend (Python / FastAPI)
```
bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React / Vite)
```
bash
cd frontend
npm install
npm run dev
```

**Live Demo:** https://autoworth-six.vercel.app  
**Backend API:** https://autoworth-api-h2b1.onrender.com/docs

---

*A Project by **Rao Awais** (A/>)*
