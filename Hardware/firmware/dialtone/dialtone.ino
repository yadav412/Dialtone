#include <Arduino.h>
#include "dialtone.h"

namespace {
dialtone controls;
constexpr unsigned long SERIAL_INTERVAL_MS = 50;
}

void dialtone::begin()
{
    pinMode(COMPLEXITY_PIN, INPUT);
    pinMode(TONE_PIN, INPUT);
    pinMode(WARMTH_PIN, INPUT);
    values();
}

void dialtone::values()
{
    complexity = analogRead(COMPLEXITY_PIN) / 1023.0f;
    tone = analogRead(TONE_PIN) / 1023.0f;
    warmth = analogRead(WARMTH_PIN) / 1023.0f;
}

void setup()
{
    Serial.begin(115200);
    controls.begin();
}

void loop()
{
    static unsigned long lastSample = 0;
    const unsigned long currentTime = millis();
    if (currentTime - lastSample < SERIAL_INTERVAL_MS) {
        return;
    }
    lastSample = currentTime;

    controls.values();
    Serial.print("{\"complexity\":");
    Serial.print(static_cast<int>(controls.complexity * 1023.0f + 0.5f));
    Serial.print(",\"tone\":");
    Serial.print(static_cast<int>(controls.tone * 1023.0f + 0.5f));
    Serial.print(",\"warmth\":");
    Serial.print(static_cast<int>(controls.warmth * 1023.0f + 0.5f));
    Serial.println("}");
}