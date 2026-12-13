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
4. Change fuel or load and compare the 24-hour CO2 forecast (current vs AI-optimised).
5. Click "Generate report" for the auto-written sustainability summary, then "Copy report".

## Model (in `app.js`)
- Excess air: EA = 100 * O2 / (21 - O2)
- Efficiency = 100 - dry flue gas loss - radiation - fuel moisture/H2 - unburnt - CO loss
- Expected flue temp = 130 + 6 * load (TPH); fouling adds 0.6 C per fouling %
- Heat duty = load * 2.443 GJ/t steam; CO2 = fuel energy * emission factor
- Fouling alert: EWMA of (measured - expected flue temp) above 15 C
- Constants live in the FU object (fuel prices, emission factors, O2 limits) and are illustrative.

## Next steps (build phase)
Replace the simulator with plant CSV/MQTT data; train XGBoost (efficiency), Isolation Forest (anomalies), LSTM (CO2 forecast); connect an LLM agent with tool-calling for diagnosis and reports.
