#!/usr/bin/env python3
"""A patch that turns one APK into the next one, so the phone downloads the difference.

The format is deliberately simple enough to apply in a few lines of Kotlin with nothing but
java.util.zip, because the apply side must never be able to produce a file that is subtly
wrong: whatever it produces is checked against the published sha256 before the installer sees
it, and Android refuses anything not signed with the same key.

  magic   b'ATREESP1'
  base    sha256 of the old file, 32 bytes
  target  sha256 of the new file, 32 bytes
  size    8 bytes, little endian, size of the new file
  count   4 bytes, little endian, number of instructions
  then, per instruction:
    b'C' offset(8) length(4)   copy from the old file
    b'L' length(4)             literal, followed by that many bytes
  everything after the header is deflated (zlib), so a changed region costs what it costs.

Boundaries come from a rolling hash over the content, not from a fixed grid, so an unchanged
region produces the same chunks even when everything before it shifted.
"""
import hashlib, struct, sys, zlib

MIN, MAX, MASK = 4 * 1024, 64 * 1024, (1 << 13) - 1


def chunks(data: bytes):
    """Content-defined boundaries: same bytes, same cuts, wherever they sit in the file."""
    i, n = 0, len(data)
    while i < n:
        h = 0
        j = i
        while j < n and j - i < MAX:
            h = ((h << 1) + data[j]) & 0xFFFFFFFF
            j += 1
            if j - i >= MIN and (h & MASK) == 0:
                break
        yield i, data[i:j]
        i = j


def make(old: bytes, new: bytes) -> bytes:
    index = {}
    for off, blk in chunks(old):
        index.setdefault(hashlib.sha256(blk).digest(), off)
    ops = []
    literal = bytearray()

    def flush():
        if literal:
            ops.append(b'L' + struct.pack('<I', len(literal)) + bytes(literal))
            literal.clear()

    for off, blk in chunks(new):
        hit = index.get(hashlib.sha256(blk).digest())
        if hit is not None and old[hit:hit + len(blk)] == blk:
            flush()
            ops.append(b'C' + struct.pack('<QI', hit, len(blk)))
        else:
            literal += blk
            if len(literal) > 1 << 20:
                flush()
    flush()
    body = zlib.compress(b''.join(ops), 9)
    head = b'ATREESP1' + hashlib.sha256(old).digest() + hashlib.sha256(new).digest() + struct.pack('<QI', len(new), len(ops))
    return head + body


if __name__ == '__main__':
    old_path, new_path, out_path = sys.argv[1:4]
    old, new = open(old_path, 'rb').read(), open(new_path, 'rb').read()
    patch = make(old, new)
    open(out_path, 'wb').write(patch)
    print(f"{len(new)} bytes -> patch {len(patch)} bytes ({100 * len(patch) / len(new):.1f}% of the download)")
