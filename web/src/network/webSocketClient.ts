import type { SerialMessage } from "../types";

const DEFAULT_HOST = "tangigraph.local";
const WEBSOCKET_PORT = 81;
const RESPONSE_TIMEOUT_MS = 3000;

function parseValuesLine(line: string): number[] {
  const tokens = line.split(/\s+/).slice(1);

  if (tokens.length !== 8) {
    throw new Error(`Expected 8 values, received ${tokens.length}.`);
  }

  return tokens.map((token) => {
    const value = Number(token);

    if (!Number.isFinite(value)) {
      throw new Error(`Invalid numeric value "${token}".`);
    }

    return value;
  });
}

export function parseWebSocketMessage(line: string): SerialMessage | null {
  const trimmed = line.trim();

  if (!trimmed) return null;
  if (trimmed.startsWith("values ")) {
    return { type: "values", values: parseValuesLine(trimmed) };
  }
  if (trimmed.startsWith("error ")) {
    return { type: "error", error: trimmed.slice("error ".length) };
  }
  return { type: "status", status: trimmed };
}

export class WebSocketClient {
  private socket: WebSocket | null = null;
  private pendingResolvers: Array<(message: SerialMessage) => void> = [];
  private messageQueue: SerialMessage[] = [];

  get connected(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }

  connect(host = DEFAULT_HOST): Promise<void> {
    if (this.connected) return Promise.resolve();

    const normalizedHost = host.trim().replace(/^wss?:\/\//, "").replace(/\/$/, "");
    if (!normalizedHost) throw new Error("Enter the ESP32 host name or IP address.");

    return new Promise((resolve, reject) => {
      const socket = new WebSocket(`ws://${normalizedHost}:${WEBSOCKET_PORT}`);
      const timer = window.setTimeout(() => {
        socket.close();
        reject(new Error("ESP32 connection timed out."));
      }, RESPONSE_TIMEOUT_MS);

      socket.onopen = () => {
        window.clearTimeout(timer);
        this.socket = socket;
        resolve();
      };
      socket.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error("Could not connect to the ESP32 over Wi-Fi."));
      };
      socket.onmessage = (event) => {
        const message = parseWebSocketMessage(String(event.data));
        if (message) this.dispatchMessage(message);
      };
      socket.onclose = () => {
        if (this.socket === socket) this.socket = null;
      };
    });
  }

  async sendMove(targets: number[]): Promise<void> {
    if (targets.length !== 8) throw new Error("Expected 8 target values.");
    this.sendCommand(`m1 ${targets.join(" ")}`);
    await this.waitForStatus("ok m1");
  }

  async sendMovableMode(): Promise<void> {
    this.sendCommand("m2");
    await this.waitForStatus("ok m2");
  }

  async readCurrentValues(): Promise<number[]> {
    this.sendCommand("read");

    while (true) {
      const message = await this.waitForNextMessage();
      if (message.type === "values") return message.values;
      if (message.type === "error") throw new Error(message.error);
    }
  }

  private sendCommand(command: string): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error("ESP32 is not connected.");
    }
    this.socket.send(command);
  }

  private async waitForStatus(expectedStatus: string): Promise<void> {
    while (true) {
      const message = await this.waitForNextMessage();
      if (message.type === "status" && message.status === expectedStatus) return;
      if (message.type === "error") throw new Error(message.error);
    }
  }

  private waitForNextMessage(): Promise<SerialMessage> {
    const queued = this.messageQueue.shift();
    if (queued) return Promise.resolve(queued);

    return new Promise((resolve, reject) => {
      const pendingResolver = (message: SerialMessage) => {
        window.clearTimeout(timer);
        resolve(message);
      };
      const timer = window.setTimeout(() => {
        this.pendingResolvers = this.pendingResolvers.filter(
          (candidate) => candidate !== pendingResolver,
        );
        reject(new Error("ESP32 response timed out."));
      }, RESPONSE_TIMEOUT_MS);
      this.pendingResolvers.push(pendingResolver);
    });
  }

  private dispatchMessage(message: SerialMessage): void {
    const resolve = this.pendingResolvers.shift();
    if (resolve) resolve(message);
    else this.messageQueue.push(message);
  }
}
