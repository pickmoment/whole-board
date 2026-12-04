import brotliPromise from "brotli-wasm";
const MAX_BYTES = 10_000_000;
self.onmessage = async ({
  data,
}: MessageEvent<{
  operation: "compress" | "decompress";
  bytes: Uint8Array;
}>) => {
  try {
    const brotli = await brotliPromise;
    let output: Uint8Array;
    if (data.operation === "compress")
      output = brotli.compress(data.bytes, { quality: 11 });
    else {
      const stream = new brotli.DecompressStream(),
        chunks: Uint8Array[] = [];
      let offset = 0,
        length = 0;
      try {
        while (true) {
          const result = stream.decompress(data.bytes.subarray(offset), 65536);
          const { buf, code, input_offset } = result;
          result.free();
          offset += input_offset;
          length += buf.length;
          if (length > MAX_BYTES) throw Error("too-large");
          chunks.push(buf);
          if (code === brotli.BrotliStreamResultCode.ResultSuccess) {
            if (offset !== data.bytes.length) throw Error("invalid-link");
            break;
          }
          if (code !== brotli.BrotliStreamResultCode.NeedsMoreOutput)
            throw Error("invalid-link");
        }
      } finally {
        stream.free();
      }
      output = new Uint8Array(length);
      let cursor = 0;
      for (const chunk of chunks) {
        output.set(chunk, cursor);
        cursor += chunk.length;
      }
    }
    self.postMessage({ bytes: output }, { transfer: [output.buffer] });
  } catch {
    self.postMessage({ error: "share-codec-failed" });
  }
};
