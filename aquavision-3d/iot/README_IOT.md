# ESP32 IoT Integration Guide — AQUAVISION 3D

## Hardware Wiring (Recommended)

| Sensor | ESP32 Pin | Notes |
| --- | --- | --- |
| Analog pH probe module | GPIO 34 (ADC1_CH6) | Use 3.3V divider if module outputs 5V |
| Analog Turbidity sensor | GPIO 35 (ADC1_CH7) | Calibrate clean-water voltage baseline |
| Analog TDS probe | GPIO 32 (ADC1_CH4) | 25 °C temperature compensation recommended |
| YF-S201 Water Flow Sensor | GPIO 27 (Interrupt) | Use pull-up resistor; ~7.5 Hz per L/min |

## REST API Ingestion Format

Endpoint: `POST /api/readings`

```json
{
  "sensor_id": "SEN-01",
  "mp_id": "MP-01",
  "ph": 7.21,
  "turbidity": 0.42,
  "tds": 244.0,
  "flow_rate": 92.5,
  "timestamp": "2026-12-26T05:15:00Z",
  "source": "hardware"
}
```

## Calibration & Safety Disclaimer

- Always calibrate pH probes with pH 4.0 / 7.0 / 10.0 buffer solutions before deployment.
- **Important:** pH, turbidity, TDS, and flow rate are screening indicators for unusual changes only and **cannot alone confirm drinking-water safety**.
- When no ESP32 hardware is connected, AQUAVISION 3D runs in clearly labeled **Simulated Demonstration Mode**.
