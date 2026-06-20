const int NUM_FADERS = 4;

const int potPins[NUM_FADERS] = {A0, A3, A2, A1};

const int pwmPins[NUM_FADERS] = {5, 6, 9, 10};
const int in1Pins[NUM_FADERS] = {12, 7, 2, 4};
const int in2Pins[NUM_FADERS] = {13, 8, 3, 11};

int dir[NUM_FADERS] = {1, 1, 1, 1};
int targets[NUM_FADERS] = {-1, -1, -1, -1};

const int tolerance = 12;
const int minPWM = 50;
const int midPWM = 75;
const int maxPWM = 100;

void setup() {
  Serial.begin(115200);

  for (int i = 0; i < NUM_FADERS; i++) {
    pinMode(pwmPins[i], OUTPUT);
    pinMode(in1Pins[i], OUTPUT);
    pinMode(in2Pins[i], OUTPUT);
    coastMotor(i);
  }

  Serial.println("READY");
}

void loop() {
  handleSerial();

  for (int i = 0; i < NUM_FADERS; i++) {
    if (targets[i] >= 0) {
      moveToTarget(i);
    }
  }
}

void handleSerial() {
  if (!Serial.available()) return;

  String cmd = Serial.readStringUntil('\n');
  cmd.trim();

  if (cmd.startsWith("m1")) {
    int start = 3;

    for (int i = 0; i < NUM_FADERS; i++) {
      while (start < cmd.length() && cmd[start] == ' ') start++;

      int end = cmd.indexOf(' ', start);
      if (end == -1) end = cmd.length();

      targets[i] = constrain(cmd.substring(start, end).toInt(), 0, 1023);
      start = end + 1;
    }

    Serial.println("OK");
  }

  else if (cmd == "read") {
    for (int i = 0; i < NUM_FADERS; i++) {
      Serial.print(analogRead(potPins[i]));
      if (i != NUM_FADERS - 1) Serial.print(" ");
    }
    Serial.println();
  }

  else if (cmd == "m2") {
    for (int i = 0; i < NUM_FADERS; i++) {
      targets[i] = -1;
      coastMotor(i);
    }

    Serial.println("COAST");
  }
}

void moveToTarget(int i) {
  int current = analogRead(potPins[i]);

  int rawError = targets[i] - current;
  int error = rawError * dir[i];
  int absError = abs(rawError);

  if (absError <= tolerance) {
    brakeMotor(i);
    return;
  }

  int pwm;

  if (absError < 60) {
    pwm = minPWM;
  } else if (absError < 180) {
    pwm = midPWM;
  } else {
    pwm = maxPWM;
  }

  if (error > 0) {
    digitalWrite(in1Pins[i], LOW);
    digitalWrite(in2Pins[i], HIGH);
  } else {
    digitalWrite(in1Pins[i], HIGH);
    digitalWrite(in2Pins[i], LOW);
  }

  analogWrite(pwmPins[i], pwm);
}

void brakeMotor(int i) {
  analogWrite(pwmPins[i], 0);
  digitalWrite(in1Pins[i], HIGH);
  digitalWrite(in2Pins[i], HIGH);
}

void coastMotor(int i) {
  analogWrite(pwmPins[i], 0);
  digitalWrite(in1Pins[i], LOW);
  digitalWrite(in2Pins[i], LOW);
}