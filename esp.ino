HardwareSerial uno1(1);
HardwareSerial uno2(2);

const int UNO1_RX = 16;
const int UNO1_TX = 17;

const int UNO2_RX = 18;
const int UNO2_TX = 19;

const int FADERS_PER_UNO = 4;
const unsigned long READ_TIMEOUT_MS = 500;

bool awaitingRead = false;
bool uno1ReadReady = false;
bool uno2ReadReady = false;
unsigned long readRequestedAt = 0;

int uno1ReadValues[FADERS_PER_UNO];
int uno2ReadValues[FADERS_PER_UNO];

void setup() {
  Serial.begin(115200);

  uno1.begin(115200, SERIAL_8N1, UNO1_RX, UNO1_TX);
  uno2.begin(115200, SERIAL_8N1, UNO2_RX, UNO2_TX);

  Serial.println("ready esp32");
}

void loop() {
  handlePCSerial();
  relayUnoResponses();
  handleReadTimeout();
}

void handlePCSerial() {
  if (!Serial.available()) return;

  String cmd = Serial.readStringUntil('\n');
  cmd.trim();

  if (cmd.startsWith("m1")) {
    int values[8];

    if (!parseM1(cmd, values)) {
      Serial.println("error usage m1 p1 p2 p3 p4 p5 p6 p7 p8");
      return;
    }

    String cmd1 = "m1 ";
    String cmd2 = "m1 ";

    for (int i = 0; i < 4; i++) {
      cmd1 += String(values[i]);
      if (i < 3) cmd1 += " ";
    }

    for (int i = 4; i < 8; i++) {
      cmd2 += String(values[i]);
      if (i < 7) cmd2 += " ";
    }

    resetReadState();
    uno1.println(cmd1);
    uno2.println(cmd2);
    Serial.println("ok m1");
  }

  else if (cmd == "read") {
    resetReadState();
    awaitingRead = true;
    readRequestedAt = millis();
    uno1.println("read");
    uno2.println("read");
  }

  else if (cmd == "m2") {
    resetReadState();
    uno1.println("m2");
    uno2.println("m2");
    Serial.println("ok m2");
  }

  else {
    Serial.println("error unknown_command");
  }
}

bool parseM1(String cmd, int values[8]) {
  int start = 2;

  for (int i = 0; i < 8; i++) {
    while (start < cmd.length() && cmd[start] == ' ') {
      start++;
    }

    if (start >= cmd.length()) {
      return false;
    }

    int end = cmd.indexOf(' ', start);
    if (end == -1) {
      end = cmd.length();
    }

    values[i] = cmd.substring(start, end).toInt();
    values[i] = constrain(values[i], 0, 1023);

    start = end + 1;
  }

  return true;
}

bool parseReadValues(String line, int values[FADERS_PER_UNO]) {
  int start = 0;

  for (int i = 0; i < FADERS_PER_UNO; i++) {
    while (start < line.length() && line[start] == ' ') {
      start++;
    }

    if (start >= line.length()) {
      return false;
    }

    int end = line.indexOf(' ', start);
    if (end == -1) {
      end = line.length();
    }

    String token = line.substring(start, end);

    for (int j = 0; j < token.length(); j++) {
      if (!isDigit(token[j])) {
        return false;
      }
    }

    values[i] = constrain(token.toInt(), 0, 1023);
    start = end + 1;
  }

  while (start < line.length()) {
    if (line[start] != ' ') {
      return false;
    }
    start++;
  }

  return true;
}

void resetReadState() {
  awaitingRead = false;
  uno1ReadReady = false;
  uno2ReadReady = false;
  readRequestedAt = 0;
}

void tryEmitReadResponse() {
  if (!awaitingRead || !uno1ReadReady || !uno2ReadReady) {
    return;
  }

  Serial.print("values");

  for (int i = 0; i < FADERS_PER_UNO; i++) {
    Serial.print(" ");
    Serial.print(uno1ReadValues[i]);
  }

  for (int i = 0; i < FADERS_PER_UNO; i++) {
    Serial.print(" ");
    Serial.print(uno2ReadValues[i]);
  }

  Serial.println();
  resetReadState();
}

void relayUnoResponses() {
  while (uno1.available()) {
    String line = uno1.readStringUntil('\n');
    line.trim();

    if (awaitingRead && parseReadValues(line, uno1ReadValues)) {
      uno1ReadReady = true;
      tryEmitReadResponse();
    }
  }

  while (uno2.available()) {
    String line = uno2.readStringUntil('\n');
    line.trim();

    if (awaitingRead && parseReadValues(line, uno2ReadValues)) {
      uno2ReadReady = true;
      tryEmitReadResponse();
    }
  }
}

void handleReadTimeout() {
  if (!awaitingRead) {
    return;
  }

  if (millis() - readRequestedAt <= READ_TIMEOUT_MS) {
    return;
  }

  Serial.println("error read_timeout");
  resetReadState();
}
