import type { SerialMessage } from "../types";

interface SerialOptions {
  baudRate?: number;
}

const DEFAULT_BAUD_RATE = 115200;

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

export function parseSerialLine(line: string): SerialMessage | null {
  const trimmed = line.trim();

  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("values ")) {
    return { type: "values", values: parseValuesLine(trimmed) };
  }

  if (trimmed.startsWith("error ")) {
    return { type: "error", error: trimmed.slice("error ".length) };
  }

  return { type: "status", status: trimmed };
}

export class SerialClient {
  private port: SerialPort | null = null;
  private reader: ReadableStreamDefaultReader<string> | null = null;
  private writer: WritableStreamDefaultWriter<string> | null = null;
  private pendingResolvers: Array<(message: SerialMessage) => void> = [];
  private messageQueue: SerialMessage[] = [];
  private lineBuffer = "";
  private isReading = false;

  get connected(): boolean {
    return this.port !== null;
  }

  async connect(options?: SerialOptions): Promise<void> {
    if (!("serial" in navigator)) {
      throw new Error("Web Serial API is not available in this browser.");
    }

    if (this.port) {
      return;
    }

    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: options?.baudRate ?? DEFAULT_BAUD_RATE });

    const decoder = new TextDecoderStream();
    const encoder = new TextEncoderStream();

    (port.readable as ReadableStream<BufferSource> | null)
      ?.pipeTo(decoder.writable)
      .catch(() => undefined);
    encoder.readable
      .pipeTo(port.writable as WritableStream<Uint8Array>)
      .catch(() => undefined);

    this.reader = decoder.readable.getReader();
    this.writer = encoder.writable.getWriter();
    this.port = port;
    this.isReading = true;
    void this.readLoop();
  }

  async disconnect(): Promise<void> {
    this.isReading = false;

    try {
      await this.reader?.cancel();
    } catch {
      // Ignore cancellation errors during shutdown.
    }

    this.reader?.releaseLock();
    this.reader = null;

    await this.writer?.close();
    this.writer?.releaseLock();
    this.writer = null;

    await this.port?.close();
    this.port = null;
    this.pendingResolvers = [];
    this.messageQueue = [];
    this.lineBuffer = "";
  }

  async sendMove(targets: number[]): Promise<void> {
    if (targets.length !== 8) {
      throw new Error("Expected 8 target values.");
    }

    await this.sendCommand(`m1 ${targets.join(" ")}`);
    await this.waitForStatus("ok m1");
  }

  async sendMovableMode(): Promise<void> {
    await this.sendCommand("m2");
    await this.waitForStatus("ok m2");
  }

  async readCurrentValues(): Promise<number[]> {
    await this.sendCommand("read");

    while (true) {
      const message = await this.waitForNextMessage();

      if (message.type === "values") {
        return message.values;
      }

      if (message.type === "error") {
        throw new Error(message.error);
      }
    }
  }

  private async sendCommand(command: string): Promise<void> {
    if (!this.writer) {
      throw new Error("Serial port is not connected.");
    }

    await this.writer.write(`${command}\n`);
  }

  private async waitForStatus(expectedStatus: string): Promise<void> {
    while (true) {
      const message = await this.waitForNextMessage();

      if (message.type === "status" && message.status === expectedStatus) {
        return;
      }

      if (message.type === "error") {
        throw new Error(message.error);
      }
    }
  }

  private waitForNextMessage(): Promise<SerialMessage> {
    const queuedMessage = this.messageQueue.shift();

    if (queuedMessage) {
      return Promise.resolve(queuedMessage);
    }

    return new Promise((resolve) => {
      this.pendingResolvers.push(resolve);
    });
  }

  private dispatchMessage(message: SerialMessage): void {
    const resolve = this.pendingResolvers.shift();

    if (resolve) {
      resolve(message);
      return;
    }

    this.messageQueue.push(message);
  }

  private async readLoop(): Promise<void> {
    try {
      while (this.reader && this.isReading) {
        const { value, done } = await this.reader.read();

        if (done) {
          break;
        }

        if (!value) {
          continue;
        }

        this.lineBuffer += value;
        const lines = this.lineBuffer.split(/\r?\n/);
        this.lineBuffer = lines.pop() ?? "";

        for (const line of lines) {
          const message = parseSerialLine(line);

          if (message) {
            this.dispatchMessage(message);
          }
        }
      }
    } catch {
      if (this.isReading) {
        this.dispatchMessage({
          type: "error",
          error: "serial_read_failed",
        });
      }
    }
  }
}
