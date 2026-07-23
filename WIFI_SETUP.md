# TangiGraph Wi-Fi setup

## Arduino libraries

Install these libraries in Arduino IDE before uploading `esp.ino`:

- `WiFiManager` by tzapu
- `WebSockets` by Markus Sattler (Links2004)

`WiFi`, `ESPmDNS`, and the UART support are included with the ESP32 Arduino core.

## First boot

1. Upload `esp.ino` to the ESP32 once over USB.
2. If no usable Wi-Fi credentials are stored, the ESP32 creates the access point
   `TangiGraph-Setup` with password `tangi1234`.
3. Connect a phone or PC to that access point. Open `http://192.168.4.1` if the
   configuration page does not open automatically.
4. Select the existing router and enter its password.
5. The ESP32 saves the credentials and connects automatically on later boots.

The serial monitor at 115200 baud prints the assigned IP. Reserve that IP for the
ESP32 MAC address in the router if a fixed address is required.

## Web UI

Run the React UI, enter `tangigraph.local` in **ESP32 address**, and select
**Connect**. If `.local` name resolution is unavailable, enter the IP printed by
the ESP32 instead, for example `192.168.0.50`.

The browser connects to the ESP32 WebSocket server on port 81. The PC and ESP32
must be on the same network, and the UI must be served over HTTP (an HTTPS page
will normally block an unencrypted `ws://` connection).

## Resetting saved Wi-Fi

To force the setup portal again, temporarily upload/run code that calls
`WiFiManager().resetSettings()`, then restore the normal firmware. A physical
reset-settings button can be added later without changing the communication
protocol.
