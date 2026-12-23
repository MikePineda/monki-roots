// SPDX-License-Identifier: AGPL-3.0-only
//
// A picture made of two tones, as a lossless WebP that a browser can decode:
// one bit chooses the tone of each pixel, so no encoder is needed.
import { webpChunk, webpFile } from '../apps/api/tests/support/webp_image.ts'

/** `isInk(x, y)` chooses between the two tones, `[red, green, blue]` each. */
export function patternedWebp({ width, height, ink, paper, isInk }) {
  const bits = new BitWriter()
  bits.write(0x2f, 8)
  bits.write(width - 1, 14)
  bits.write(height - 1, 14)
  // No alpha, version 0, no transform, no colour cache, one group of codes.
  bits.write(0, 1 + 3 + 1 + 1 + 1)
  // The format keeps green first, and gives the bit 0 to the lower value of each code.
  const channels = [1, 0, 2].map((channel) => {
    const values = [...new Set([ink[channel], paper[channel]])].sort((a, b) => a - b)
    writeCode(bits, values)
    return { channel, values }
  })
  writeCode(bits, [255])
  writeCode(bits, [0])
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tone = isInk(x, y) ? ink : paper
      for (const { channel, values } of channels) {
        if (values.length === 2) bits.write(values.indexOf(tone[channel]), 1)
      }
    }
  }
  return webpFile(webpChunk('VP8L', bits.bytes()))
}

/** A "simple" code: one value that takes no bits, or two of one bit each. */
function writeCode(bits, values) {
  bits.write(1, 1)
  bits.write(values.length - 1, 1)
  // The first value has 8 bits, like the second.
  bits.write(1, 1)
  for (const value of values) bits.write(value, 8)
}

/** Least significant bit first, as the format reads them. */
class BitWriter {
  #bytes = []
  #used = 0

  write(value, count) {
    for (let bit = 0; bit < count; bit++) {
      if (this.#used % 8 === 0) this.#bytes.push(0)
      this.#bytes[this.#bytes.length - 1] |= ((value >> bit) & 1) << (this.#used % 8)
      this.#used++
    }
  }

  bytes() {
    return Uint8Array.from(this.#bytes)
  }
}
