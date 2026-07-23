#include <WiFi.h>
#include <WiFiManager.h>
#include <WebSocketsServer.h>
#include <ESPmDNS.h>

HardwareSerial uno1(1);
HardwareSerial uno2(2);
WebSocketsServer webSocket(81);

const int UNO1_RX = 16;
const int UNO1_TX = 17;

const int UNO2_RX = 18;
const int UNO2_TX = 19;

const int FADERS_PER_UNO = 4;
const unsigned long READ_TIMEOUT_MS = 500;
const char *SETUP_AP_NAME = "TangiGraph-Setup";
const char *SETUP_AP_PASSWORD = "tangi1234";
const char *MDNS_HOSTNAME = "tangigraph";
const uint8_t SERIAL_CLIENT = 255;

bool awaitingRead = false;
bool uno1ReadReady = false;
bool uno2ReadReady = false;
unsigned long readRequestedAt = 0;
uint8_t readRequestClient = SERIAL_CLIENT;

int uno1ReadValues[FADERS_PER_UNO];
int uno2ReadValues[FADERS_PER_UNO];

void setup() {
  Serial.begin(115200);

  uno1.begin(115200, SERIAL_8N1, UNO1_RX, UNO1_TX);
  uno2.begin(115200, SERIAL_8N1, UNO2_RX, UNO2_TX);

  connectWiFi();

  webSocket.begin();
  webSocket.onEvent(handleWebSocketEvent);

  if (MDNS.begin(MDNS_HOSTNAME)) {
    MDNS.addService("ws", "tcp", 81);
    Serial.println("mDNS: tangigraph.local");
  } else {
    Serial.println("warning mdns_failed");
  }

  Serial.print("Wi-Fi IP: ");
  Serial.println(WiFi.localIP());
  Serial.print("Wi-Fi MAC: ");
  Serial.println(WiFi.macAddress());
  Serial.println("ready esp32");
}

void loop() {
  webSocket.loop();
  handlePCSerial();
  relayUnoResponses();
  handleReadTimeout();
}

void handlePCSerial() {
  if (!Serial.available()) return;

  String cmd = Serial.readStringUntil('\n');
  cmd.trim();
  processCommand(cmd, SERIAL_CLIENT);
}

void connectWiFi() {
  WiFi.mode(WIFI_STA);

  WiFiManager wifiManager;
  bool connected = wifiManager.autoConnect(SETUP_AP_NAME, SETUP_AP_PASSWORD);

  if (!connected) {
    Serial.println("error wifi_setup_failed");
    delay(1000);
    ESP.restart();
  }
}

void handleWebSocketEvent(uint8_t client, WStype_t type, uint8_t *payload, size_t length) {
  if (type == WStype_CONNECTED) {
    webSocket.sendTXT(client, "ready esp32");
    return;
  }

  if (type != WStype_TEXT) {
    return;
  }

  String cmd;
  cmd.reserve(length);
  for (size_t i = 0; i < length; i++) {
    cmd += static_cast<char>(payload[i]);
  }
  cmd.trim();
  processCommand(cmd, client);
}

void sendResponse(uint8_t client, String message) {
  Serial.println(message);

  if (client != SERIAL_CLIENT) {
    webSocket.sendTXT(client, message);
  }
}

void processCommand(const String &cmd, uint8_t client) {

  if (cmd.startsWith("m1")) {
    int values[8];

    if (!parseM1(cmd, values)) {
      sendResponse(client, "error usage m1 p1 p2 p3 p4 p5 p6 p7 p8");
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
    sendResponse(client, "ok m1");
  }

  else if (cmd == "read") {
    if (awaitingRead) {
      sendResponse(client, "error read_busy");
      return;
    }

    resetReadState();
    awaitingRead = true;
    readRequestClient = client;
    readRequestedAt = millis();
    uno1.println("read");
    uno2.println("read");
  }

  else if (cmd == "m2") {
    resetReadState();
    uno1.println("m2");
    uno2.println("m2");
    sendResponse(client, "ok m2");
  }

  else {
    sendResponse(client, "error unknown_command");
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
  readRequestClient = SERIAL_CLIENT;
}

void tryEmitReadResponse() {
  if (!awaitingRead || !uno1ReadReady || !uno2ReadReady) {
    return;
  }

  String response = "values";

  for (int i = 0; i < FADERS_PER_UNO; i++) {
    response += " ";
    response += String(uno1ReadValues[i]);
  }

  for (int i = 0; i < FADERS_PER_UNO; i++) {
    response += " ";
    response += String(uno2ReadValues[i]);
  }

  uint8_t client = readRequestClient;
  resetReadState();
  sendResponse(client, response);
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

  uint8_t client = readRequestClient;
  resetReadState();
  sendResponse(client, "error read_timeout");
}
