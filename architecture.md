현재 시스템은 다음 구조이다.

React Web UI
→ Web Serial
→ ESP32 main MCU
→ 8 flying faders

구현할 기능은 하나뿐이다.

Mode:
Graph → Function only

User flow:
1. 사용자가 실제 flying fader 8개를 손으로 움직여 그래프 모양을 만든다.
2. React Web UI에서 "Closest Function" 버튼을 누른다.
3. Web UI가 ESP32에 read 명령을 보낸다.
4. ESP32는 현재 8개 fader 값을 읽어서 반환한다.
5. 실제 read 값은 0~1023 범위이다.
6. Web UI는 각 값을 0~10 사이의 가장 가까운 자연수로 근사한다.
7. Web UI는 8개 점을 기준으로 다음 함수들 중 가장 가까운 함수를 찾는다.
   - 일차함수: y = ax + b
   - 이차함수: y = ax² + bx + c
   - 반비례: y = a / x
8. 화면에 가장 가까운 함수 종류와 식을 텍스트로 표시한다.
9. 계산된 함수식으로부터 8개 y값을 다시 만든다.
10. y값이 10보다 크면 10으로 clamp하고, 0보다 작으면 0으로 clamp한다.
11. 0~10 값을 ESP32에 보낼 때는 0~1023 범위로 scaling한다.
12. ESP32에 m1 명령을 보내서 flying fader들이 추정된 함수 그래프 위치로 이동하게 한다.

ESP32 serial protocol:

From Web UI to ESP32:

1. Move to target positions

m1 p1 p2 p3 p4 p5 p6 p7 p8

- p1~p8 are target positions in 0~1023 range.
- These values are already scaled by the Web UI.

2. Enable movable mode

m2

3. Read current values

read

ESP32 should return current fader values in a parseable format.

Recommended response format:

values 123 250 310 400 520 610 700 900

or JSON if easier:

{"type":"faderState","values":[123,250,310,400,520,610,700,900]}

Requirements for React Web UI:

- Use React + TypeScript + Vite.
- Use Web Serial API to connect to ESP32.
- UI should have:
  - Connect button
  - Closest Function button
  - Current rounded fader values display, 0~10
  - Closest function type display
  - Closest function equation display
  - Error or similarity score display
  - Simple graph preview of original fader points and fitted function
- No backend.
- Keep serial communication in a separate file.
- Keep fitting logic in a separate file.
- Keep normalization/scaling logic in a separate file.

Important implementation details:

1. Scaling

read value from ESP32:
0~1023

Convert to math/fader value:
roundedValue = round(raw / 1023 * 10)

Clamp:
0 <= roundedValue <= 10

When sending target back to ESP32:
rawTarget = round(clampedY / 10 * 1023)

2. X values

Use 8 fixed x positions.

For linear and quadratic:
x = [0, 1, 2, 3, 4, 5, 6, 7]

For inverse function y = a / x:
Use same x values to avoid x = 0.

3. Function fitting

Fit three models:

Linear:
y = ax + b

Quadratic:
y = ax² + bx + c

Inverse:
y = a / x

Calculate mean squared error for each model.
Choose the model with the lowest error.

4. After choosing closest function

Generate fitted y values at the 8 x positions.
Clamp each y value to 0~10.
Scale to 0~1023.
Send:

m1 target1 target2 target3 target4 target5 target6 target7 target8

5. Existing ESP32 code already supports:

m1 p1 p2 p3 p4 p5 p6 p7 p8
m2
read

Add only the extra code needed so the ESP32 can communicate cleanly with the React Web UI over serial.

Deliverables:

- Full React Web UI code
- serialClient.ts for Web Serial communication
- fitting.ts for function fitting
- normalization.ts for 0~1023 ↔ 0~10 conversion
- Updated ESP32 code section for parsing m1, m2, read and returning readable current values
- Clear run instructions