/**
 * Globals the Nostr crypto libraries expect at load time. React Native's Hermes may lack
 * crypto.getRandomValues and TextDecoder; Node has both, so this is a no-op in tests.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const g = globalThis as unknown as {
  crypto?: { getRandomValues?: <T extends ArrayBufferView>(a: T) => T };
  TextDecoder?: unknown;
};

if (!g.crypto?.getRandomValues) {
  const { getRandomValues } = require('expo-crypto') as { getRandomValues: <T extends ArrayBufferView>(a: T) => T };
  g.crypto = { ...(g.crypto ?? {}), getRandomValues };
}

if (typeof g.TextDecoder === 'undefined') {
  /** Minimal UTF-8 TextDecoder (enough for decrypting JSON payloads). */
  class Utf8Decoder {
    readonly encoding = 'utf-8';
    decode(input?: ArrayBufferView | ArrayBuffer) {
      if (!input) return '';
      const b = input instanceof ArrayBuffer ? new Uint8Array(input) : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
      let out = '';
      for (let i = 0; i < b.length; ) {
        const c = b[i++];
        let cp: number;
        if (c < 0x80) cp = c;
        else if (c < 0xe0) cp = ((c & 0x1f) << 6) | (b[i++] & 0x3f);
        else if (c < 0xf0) cp = ((c & 0x0f) << 12) | ((b[i++] & 0x3f) << 6) | (b[i++] & 0x3f);
        else cp = ((c & 0x07) << 18) | ((b[i++] & 0x3f) << 12) | ((b[i++] & 0x3f) << 6) | (b[i++] & 0x3f);
        out += String.fromCodePoint(cp);
      }
      return out;
    }
  }
  g.TextDecoder = Utf8Decoder;
}

export {};
