import streamlit as st
import pandas as pd
import matplotlib.pyplot as plt

# ---------------- PAGE CONFIG ----------------
st.set_page_config(
    page_title="Bengaluru Lake Risk Dashboard",
    layout="wide"
)

# ---------------- TITLE ----------------
st.title("🌊 Bengaluru Urban Lakes – Risk Assessment Dashboard")

# ---------------- LOAD DATA ----------------
df = pd.read_csv("Bengaluru_Lakes_Risk_Assessment_2024.csv")

# ---------------- ALERT FLAG (NEW) ----------------
df["Alert"] = df["Risk_Score"].apply(
    lambda x: "YES" if x >= 70 else "NO"
)

# ---------------- KPI METRICS (NEW) ----------------
col1, col2, col3 = st.columns(3)

with col1:
    st.metric(
        "🚨 Critical Lakes",
        len(df[df["Risk_Category"] == "Critical"])
    )

with col2:
    st.metric(
        "⚠️ High Risk Lakes",
        len(df[df["Risk_Category"] == "High"])
    )

with col3:
    highest_risk_lake = df.sort_values(
        "Risk_Score", ascending=False
    ).iloc[0]["Lake"]
    st.metric(
        "🔥 Highest Risk Lake",
        highest_risk_lake
    )

st.markdown("---")

# ---------------- SIDEBAR FILTER ----------------
st.sidebar.header("Filter Options")
risk_filter = st.sidebar.multiselect(
    "Select Risk Category",
    options=df["Risk_Category"].unique(),
    default=df["Risk_Category"].unique()
)

filtered_df = df[df["Risk_Category"].isin(risk_filter)]

# ---------------- DATA TABLE ----------------
st.subheader("📊 Lake Risk Summary")
st.dataframe(filtered_df, use_container_width=True)

# ---------------- RISK HEATMAP BAR CHART (NEW) ----------------
st.subheader("🚨 Risk Score by Lake (Heatmap)")

color_map = {
    "Critical": "red",
    "High": "orange",
    "Medium": "yellow",
    "Low": "green"
}

colors = filtered_df["Risk_Category"].map(color_map)

fig, ax = plt.subplots()
ax.barh(
    filtered_df["Lake"],
    filtered_df["Risk_Score"],
    color=colors
)
ax.set_xlabel("Risk Score")
ax.set_ylabel("Lake")
ax.set_title("Lake Risk Levels")

st.pyplot(fig)

# ---------------- SCATTER PLOT ----------------
st.subheader("🏙️ Encroachment vs Water Stress")

fig2, ax2 = plt.subplots()
ax2.scatter(
    filtered_df["Encroachment_Percent"],
    filtered_df["Water_Stress_Score"],
    c=colors
)

ax2.set_xlabel("Encroachment (%)")
ax2.set_ylabel("Water Stress Score")

for i, lake in enumerate(filtered_df["Lake"]):
    ax2.annotate(
        lake,
        (
            filtered_df["Encroachment_Percent"].iloc[i],
            filtered_df["Water_Stress_Score"].iloc[i]
        )
    )

st.pyplot(fig2)

# ---------------- ALERT TABLE (NEW) ----------------
st.subheader("🚨 Lakes Requiring Immediate Attention")

alert_df = df[df["Alert"] == "YES"]

st.dataframe(
    alert_df[["Lake", "Risk_Score", "Risk_Category"]],
    use_container_width=True
)