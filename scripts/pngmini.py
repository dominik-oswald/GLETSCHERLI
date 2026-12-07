"""PNG lesen und schreiben ohne Bibliothek (V10): 8 bit, Farbtypen 0, 2, 3, 4, 6, ohne Interlace.

decode(data) → (w, h, lum, alpha): Helligkeit und Deckkraft je Pixel als bytearray.
write_gray(path, w, h, gray): Graustufen-PNG schreiben.
"""

import struct
import zlib


def decode(data):
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('kein PNG')
    i, idat, plte, trns = 8, b'', None, None
    w = h = bd = ct = il = None
    while i < len(data):
        n = struct.unpack('>I', data[i:i + 4])[0]
        t = data[i + 4:i + 8]
        body = data[i + 8:i + 8 + n]
        if t == b'IHDR':
            w, h, bd, ct, _, _, il = struct.unpack('>IIBBBBB', body)
        elif t == b'PLTE':
            plte = body
        elif t == b'tRNS':
            trns = body
        elif t == b'IDAT':
            idat += body
        i += 12 + n
    if bd != 8 or il:
        raise ValueError(f'nicht unterstützt: Bittiefe {bd}, Interlace {il}')
    bpp = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ct]
    raw = zlib.decompress(idat)
    stride = w * bpp
    lum = bytearray(w * h)
    alpha = bytearray(b'\xff' * (w * h))
    prev = bytearray(stride)
    pos = 0
    for y in range(h):
        f = raw[pos]
        line = bytearray(raw[pos + 1:pos + 1 + stride])
        pos += 1 + stride
        if f == 1:
            for x in range(bpp, stride):
                line[x] = (line[x] + line[x - bpp]) & 255
        elif f == 2:
            for x in range(stride):
                line[x] = (line[x] + prev[x]) & 255
        elif f == 3:
            for x in range(stride):
                a = line[x - bpp] if x >= bpp else 0
                line[x] = (line[x] + ((a + prev[x]) >> 1)) & 255
        elif f == 4:
            for x in range(stride):
                a = line[x - bpp] if x >= bpp else 0
                b = prev[x]
                c = prev[x - bpp] if x >= bpp else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        prev = line
        row = y * w
        if ct == 6:
            for x in range(w):
                k = x * 4
                lum[row + x] = (line[k] * 54 + line[k + 1] * 183 + line[k + 2] * 19) >> 8
                alpha[row + x] = line[k + 3]
        elif ct == 4:
            lum[row:row + w] = line[0::2]
            alpha[row:row + w] = line[1::2]
        elif ct == 2:
            for x in range(w):
                k = x * 3
                lum[row + x] = (line[k] * 54 + line[k + 1] * 183 + line[k + 2] * 19) >> 8
        elif ct == 3:
            for x in range(w):
                q = line[x]
                lum[row + x] = (plte[q * 3] * 54 + plte[q * 3 + 1] * 183 + plte[q * 3 + 2] * 19) >> 8
                if trns and q < len(trns):
                    alpha[row + x] = trns[q]
        else:
            lum[row:row + w] = line
    return w, h, lum, alpha


def write_gray(path, w, h, gray):
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        raw += gray[y * w:(y + 1) * w]

    def chunk(t, body):
        return struct.pack('>I', len(body)) + t + body + struct.pack('>I', zlib.crc32(t + body) & 0xffffffff)

    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        f.write(chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 0, 0, 0, 0)))
        f.write(chunk(b'IDAT', zlib.compress(bytes(raw), 9)))
        f.write(chunk(b'IEND', b''))
