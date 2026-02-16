# 🌊 Geo-Intelligence Based Urban Lake Risk Assessment

An end-to-end geospatial analytics system to evaluate environmental risk of urban lakes in Bengaluru using satellite imagery and machine learning.

---

## 📌 Project Overview

Urban lakes are increasingly under stress due to rapid urbanization.  
This project integrates satellite remote sensing and machine learning to quantify:

- Built-up encroachment pressure
- Water stress dynamics
- Composite lake risk score

The final outputs are visualized through an interactive Streamlit dashboard for decision support.

---

## 🛰 Methodology

### 1️⃣ Data Processing (Google Earth Engine)
- Sentinel-2 Surface Reflectance imagery
- Cloud filtering and compositing
- NDWI-based water extraction
- Random Forest land cover classification
- 500 m buffer-based encroachment analysis

### 2️⃣ Risk Scoring Logic
Risk Score is computed as:

Risk Score = 0.6 × Encroachment (%) + 0.4 × Water Stress

Lakes are categorized as:
- 🟢 Low
- 🟡 Medium
- 🟠 High
- 🔴 Critical

### 3️⃣ Visualization (Streamlit Dashboard)
- Lake-wise risk ranking
- Heatmap visualization
- Alert system for critical lakes
- Encroachment vs Water Stress analysis

---

## 🧠 Tech Stack

- Google Earth Engine (Geospatial Processing)
- Sentinel-2 Satellite Data
- Python
- Streamlit
- Pandas
- Matplotlib
- Machine Learning (Random Forest)

---

## 📊 Outputs

- Lake Risk Assessment CSV
- Interactive Dashboard
- Risk Categorization & Alert System

---

## 🏗 Project Structure

/gee → Earth Engine analysis script
/dashboard → Streamlit application
/qgis → Data preparation notes


---

## 🚀 How to Run the Dashboard

1. Clone the repository
2. Install dependencies:

pip install -r requirements.txt

3. Run the app:

streamlit run app.py

---

## 🏙 Use Case

This system supports:

- Urban planning
- Lake conservation prioritization
- Environmental risk monitoring
- Policy-level decision making
