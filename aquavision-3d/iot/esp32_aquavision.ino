/*
 * AQUAVISION 3D — ESP32 Water Quality Telemetry Firmware (Example)
 *
 * Sensors supported:
 *   - Analog pH sensor module      -> GPIO 34 (ADC1_CH6)
 *   - Analog Turbidity sensor      -> GPIO 35 (ADC1_CH7)
 *   - Analog TDS sensor            -> GPIO 32 (ADC1_CH4)
 *   - YF-S201 Hall-effect flow     -> GPIO 27 (Interrupt)
 *
 * Sends structured JSON every 5 seconds to POST /api/readings on the Flask backend.
 * Replace WiFi credentials and BACKEND_URL before flashing.
 * Note: Screening indicators alone do not confirm drinking-water safety.
 */

#include <WiFi.h>
#include <HTTPClient.h>

// -------- CONFIGURATION --------
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* BACKEND_URL   = "http://192.168.1.100:5000/api/readings";

const char* SENSOR_ID     = "SEN-01";
const char* MP_ID         = "MP-01";

// -------- PIN DEFINITIONS --------
const int PIN_PH        = 34;
const int PIN_TURBIDITY = 35;
const int PIN_TDS       = 32;
const int PIN_FLOW      = 27;

// -------- FLOW INTERRUPT --------
volatile unsigned long flowPulseCount = 0;
unsigned long lastSampleMs = 0;
const unsigned long SAMPLE_INTERVAL_MS = 5000;

void IRAM_ATTR onFlowPulse() {
  flowPulseCount++;
}

// -------- CALIBRATION CONSTANTS (Adjust with standard buffer solutions) --------
float readAverageVoltage(int pin, int samples = 20) {
  long total = 0;
  for (int i = 0; i < samples; i++) {
    total += analogRead(pin);
    delay(5);
  }
  return (total / (float)samples) * (3.3 / 4095.0);
}

float readPH() {
  float voltage = readAverageVoltage(PIN_PH);
  // Example linear calibration: neutralize at 2.5V (pH 7.0)
  float ph = 7.0 + ((2.50 - voltage) * 3.5);
  return constrain(ph, 0.0, 14.0);
}

float readTurbidityNTU() {
  float voltage = readAverageVoltage(PIN_TURBIDITY);
  // Typical analog turbidity sensor drops voltage as turbidity increases
  if (voltage >= 3.0) return 0.2;
  float ntu = (3.0 - voltage) * 4.2;
  return constrain(ntu, 0.0, 1000.0);
}

float readTDSppm() {
  float voltage = readAverageVoltage(PIN_TDS);
  // Standard polynomial conversion (25°C reference)
  float tds = (133.42 * voltage * voltage * voltage
             - 255.86 * voltage * voltage
             + 857.39 * voltage) * 0.5;
  return max(0.0f, tds);
}

float readFlowRateLPM(unsigned long elapsedMs) {
  noInterrupts();
  unsigned long pulses = flowPulseCount;
  flowPulseCount = 0;
  interrupts();
  float seconds = max(0.1f, elapsedMs / 1000.0f);
  // YF-S201 typical factor: ~7.5 pulses/sec per L/min
  float freqHz = pulses / seconds;
  return freqHz / 7.5;
}

void connectWiFi() {
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting to WiFi");
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 30) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("WiFi connected. IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("WiFi connection failed. Retrying next cycle.");
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_FLOW, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(PIN_FLOW), onFlowPulse, RISING);
  analogReadResolution(12);
  connectWiFi();
  lastSampleMs = millis();
}

void loop() {
  unsigned long now = millis();
  if (now - lastSampleMs < SAMPLE_INTERVAL_MS) {
    return;
  }
  unsigned long elapsed = now - lastSampleMs;
  lastSampleMs = now;

  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
    return;
  }

  float ph = readPH();
  float turbidity = readTurbidityNTU();
  float tds = readTDSppm();
  float flowRate = readFlowRateLPM(elapsed);

  String payload = "{";
  payload += "\"sensor_id\":\"" + String(SENSOR_ID) + "\",";
  payload += "\"mp_id\":\"" + String(MP_ID) + "\",";
  payload += "\"ph\":" + String(ph, 2) + ",";
  payload += "\"turbidity\":" + String(turbidity, 2) + ",";
  payload += "\"tds\":" + String(tds, 1) + ",";
  payload += "\"flow_rate\":" + String(flowRate, 1) + ",";
  payload += "\"source\":\"hardware\"";
  payload += "}";

  HTTPClient http;
  http.begin(BACKEND_URL);
  http.addHeader("Content-Type", "application/json");
  int httpCode = http.POST(payload);
  Serial.printf("POST %d | %s\n", httpCode, payload.c_str());
  http.end();
}
