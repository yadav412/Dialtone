#include <Arduino.h>
#include "dialtone.h"

int dialtone::begin()
{
    pinMode(Complexity, INPUT);
    pinMode(Tone, INPUT);
    pinmode(Warmth, INPUT);
}

void dialtone::values()
{
    complexity = analogRead(COMPLEXITY_PIN) / 1023.0f;
    tone = analogRead(TONE_PIN) / 1023.0f;
    warmth = analogRead(WARMTH_PIN) / 1023.0f;
}