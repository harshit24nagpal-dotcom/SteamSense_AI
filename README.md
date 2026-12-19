# SteamSense AI – Boiler Energy & Carbon Copilot (prototype)

Local web prototype (`index.html`, `styles.css`, `app.js`) for Thermax InnoMax 2.0 (Theme 5: AI and ML for Productivity and Sustainability).
No build step, no dependencies, works offline.

## Run
Open `index.html` in any modern browser.
Or serve it: `python3 -m http.server 8000` then visit http://localhost:8000

## Demo flow (about 2 minutes)
1. Watch live efficiency, fuel cost and CO2 tick every second (simulated 1 Hz telemetry).
2. Click "Inject fouling": flue temp rises, an alert appears, the agent log shows observe -> diagnose -> recommend.
3. Click "Approve & apply": the agent ramps O2 down and runs soot-blowing; efficiency recovers.
4. Adjust steam load or O₂ setpoint and compare the 24-hour CO2 forecast (current vs AI-optimised).
5. Click "Generate report" for the inline auto-written Energy & Scope-1 summary.

## Model (in `app.js`)
- Excess air: EA = O2 / (21 - O2)
- Efficiency = 100 - (dry flue gas loss + 5% moisture/H2 loss + radiation + unburnt/CO loss)
- Expected flue temp = 180 + 4 * (load - 8) + 30 * foul; air leak shifts O2 by +2 * leak and flue temp by -6 * leak
- Heat duty = load * 2.443 GJ/t steam; CO2 = fuel energy * emission factor
- Alerts: fouling when measured - expected flue temp > 15 C; air in-leakage when measured - expected O2 > 1.0 %
- Constants live in the C object (coal price, emission factor, heat per tonne steam, operating hours, optimal O2) and are illustrative.

## Next steps (build phase)
Replace the simulator with plant CSV/MQTT data; train XGBoost (efficiency), Isolation Forest (anomalies), LSTM (CO2 forecast); connect an LLM agent with tool-calling for diagnosis and reports.
