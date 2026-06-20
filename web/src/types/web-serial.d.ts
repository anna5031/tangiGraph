interface SerialPortOpenOptions {
  baudRate: number;
}

interface Serial extends EventTarget {
  requestPort(): Promise<SerialPort>;
}

interface SerialPort extends EventTarget {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open(options: SerialPortOpenOptions): Promise<void>;
  close(): Promise<void>;
}

interface Navigator {
  serial: Serial;
}
