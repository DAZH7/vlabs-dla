// ----------------------------------------------------
// "InfoSafe, v.20241230" — чистый JavaScript, без библиотек
// ----------------------------------------------------
(function (global) {
  "use strict";

  const MODE_ECB = "ECB";
  const MODE_CBC = "CBC";

  // ---------- SHA-256 ----------
  // Константы: дробные части корней из первых простых чисел
  const H0 = [], K = [];
  for (let n = 2; K.length < 64; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
    if (!prime) continue;
    const frac = (x) => ((x - Math.floor(x)) * 4294967296) >>> 0;
    if (H0.length < 8) H0.push(frac(Math.sqrt(n)));
    K.push(frac(Math.cbrt(n)));
  }

  const rotr = (x, n) => (x >>> n) | (x << (32 - n));

  function sha256(data) {
    const len = data.length;
    const buf = new Uint8Array(((len + 8) >> 6) * 64 + 64);
    buf.set(data);
    buf[len] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(buf.length - 8, Math.floor(len / 0x20000000));
    view.setUint32(buf.length - 4, (len * 8) >>> 0);

    const h = H0.slice();
    const w = new Int32Array(64);
    for (let off = 0; off < buf.length; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getInt32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const x = w[i - 15], y = w[i - 2];
        const s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
        const s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
        w[i] = w[i - 16] + s0 + w[i - 7] + s1;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      [a, b, c, d, e, f, g, hh].forEach((v, i) => { h[i] = (h[i] + v) >>> 0; });
    }
    const out = new Uint8Array(32);
    const ov = new DataView(out.buffer);
    h.forEach((v, i) => ov.setUint32(i * 4, v));
    return out;
  }

  // ---------- AES-256 ----------
  // Умножение в поле GF(2^8)
  const xtime = (a) => ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 0xff;
  function mul(a, b) {
    let r = 0;
    for (; b; b >>= 1, a = xtime(a)) if (b & 1) r ^= a;
    return r;
  }

  // Таблицы подстановки (вычисляются, а не вписаны вручную)
  const SBOX = new Uint8Array(256), INV_SBOX = new Uint8Array(256);
  for (let x = 0; x < 256; x++) {
    let inv = 0;
    for (let y = 1; x && y < 256; y++) if (mul(x, y) === 1) { inv = y; break; }
    let s = inv;
    for (let i = 1; i < 5; i++) s ^= ((inv << i) | (inv >> (8 - i))) & 0xff;
    SBOX[x] = s ^ 0x63;
    INV_SBOX[SBOX[x]] = x;
  }

  function expandKey(key) {
    const w = new Uint8Array(240); // 15 раундовых ключей по 16 байт
    w.set(key);
    let rcon = 1;
    for (let i = 32; i < 240; i += 4) {
      let t = Array.from(w.subarray(i - 4, i));
      if (i % 32 === 0) {
        t = [SBOX[t[1]] ^ rcon, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]];
        rcon = xtime(rcon);
      } else if (i % 32 === 16) {
        t = t.map((v) => SBOX[v]);
      }
      for (let j = 0; j < 4; j++) w[i + j] = w[i - 32 + j] ^ t[j];
    }
    return w;
  }

  function addRoundKey(s, w, round) {
    for (let i = 0; i < 16; i++) s[i] ^= w[round * 16 + i];
  }

  function subShift(s, box, dir) {
    const t = s.slice();
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++)
        s[c * 4 + r] = box[t[((c + dir * r + 4) % 4) * 4 + r]];
  }

  function mixColumns(s, m) {
    for (let c = 0; c < 16; c += 4) {
      const col = s.slice(c, c + 4);
      for (let r = 0; r < 4; r++)
        s[c + r] = mul(col[0], m[(4 - r) % 4]) ^ mul(col[1], m[(5 - r) % 4]) ^
                   mul(col[2], m[(6 - r) % 4]) ^ mul(col[3], m[(7 - r) % 4]);
    }
  }

  function encryptBlock(s, w) {
    addRoundKey(s, w, 0);
    for (let round = 1; round <= 14; round++) {
      subShift(s, SBOX, 1);
      if (round < 14) mixColumns(s, [2, 3, 1, 1]);
      addRoundKey(s, w, round);
    }
  }

  function decryptBlock(s, w) {
    addRoundKey(s, w, 14);
    for (let round = 13; round >= 0; round--) {
      subShift(s, INV_SBOX, -1);
      addRoundKey(s, w, round);
      if (round > 0) mixColumns(s, [14, 11, 13, 9]);
    }
  }

  // ---------- Основной класс ----------
  class AESPkcs5 {
    constructor(key, mode = MODE_ECB, ivector = new Uint8Array(0), blockSize = 16) {
      if (mode !== MODE_ECB && mode !== MODE_CBC) throw new Error("Неизвестный режим: " + mode);
      if (mode === MODE_CBC && ivector.length !== 16) throw new Error("Для CBC нужен IV длиной 16 байт");
      this.fullkey = this.setKey(key, ivector);
      this.mode = mode;
      this.blockSize = blockSize;
      this.iv = Uint8Array.from(ivector);
    }

    setKey(key, ivector) {
      const joined = new Uint8Array(key.length + ivector.length);
      joined.set(key);
      joined.set(ivector, key.length);
      return sha256(joined);
    }

    pad(bytes) {
      const padLen = this.blockSize - (bytes.length % this.blockSize);
      const out = new Uint8Array(bytes.length + padLen).fill(padLen);
      out.set(bytes);
      return out;
    }

    unpad(bytes) {
      const padLen = bytes[bytes.length - 1];
      if (!padLen || padLen > this.blockSize || !bytes.slice(-padLen).every((b) => b === padLen))
        throw new Error("Неверный ключ или повреждённые данные");
      return bytes.slice(0, -padLen);
    }

    encryptBlob(message) {
      const data = this.pad(message); // blockSize должен быть 16
      const w = expandKey(this.fullkey);
      let prev = this.iv;
      for (let off = 0; off < data.length; off += 16) {
        const block = data.subarray(off, off + 16);
        if (this.mode === MODE_CBC) for (let i = 0; i < 16; i++) block[i] ^= prev[i];
        encryptBlock(block, w);
        prev = block;
      }
      return data;
    }

    decryptBlob(message) {
      if (!message.length || message.length % 16) throw new Error("Длина данных должна быть кратна 16");
      const data = Uint8Array.from(message);
      const w = expandKey(this.fullkey);
      let prev = this.iv;
      for (let off = 0; off < data.length; off += 16) {
        const block = data.subarray(off, off + 16);
        const saved = block.slice();
        decryptBlock(block, w);
        if (this.mode === MODE_CBC) for (let i = 0; i < 16; i++) block[i] ^= prev[i];
        prev = saved;
      }
      return this.unpad(data);
    }
  }

  global.InfoSafe = { AESPkcs5, MODE_ECB, MODE_CBC, sha256 };
})(globalThis);
