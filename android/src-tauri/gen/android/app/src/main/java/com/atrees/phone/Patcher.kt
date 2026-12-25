package com.atrees.phone

import java.io.BufferedOutputStream
import java.io.DataInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import java.io.RandomAccessFile
import java.security.MessageDigest
import java.util.zip.InflaterInputStream

/**
 * Turns the APK he already has into the new one from a small patch, so an update is a few
 * megabytes instead of forty. The result must be byte for byte the published file: the caller
 * checks its sha256, and Android refuses anything not signed with the same key, so a patch that
 * goes wrong can never install. scripts/make-patch.py writes the format; this reads it.
 *
 * The old file is read at random, never held in memory: the phone that runs this is exactly the
 * phone that cannot spare 90 MB of buffers.
 */
object Patcher {
    fun apply(base: File, patch: File, out: File) {
        DataInputStream(FileInputStream(patch).buffered()).use { input ->
            val magic = ByteArray(8).also { input.readFully(it) }
            require(String(magic, Charsets.US_ASCII) == "ATREESP1") { "not a patch" }
            val wantBase = ByteArray(32).also { input.readFully(it) }
            val wantOut = ByteArray(32).also { input.readFully(it) }
            val size = readLongLe(input)
            val count = readIntLe(input)
            require(hex(sha256(base)) == hex(wantBase)) { "base is not the file this patch is for" }

            RandomAccessFile(base, "r").use { old ->
                BufferedOutputStream(FileOutputStream(out), 1 shl 16).use { to ->
                    InflaterInputStream(input).use { ops ->
                        val buf = ByteArray(1 shl 16)
                        for (i in 0 until count) {
                            when (val kind = ops.read()) {
                                'C'.code -> {
                                    val at = readLongLe(ops)
                                    var left = readIntLe(ops).toLong()
                                    require(at >= 0 && at + left <= old.length()) { "copy outside the base" }
                                    old.seek(at)
                                    while (left > 0) {
                                        val n = old.read(buf, 0, minOf(left, buf.size.toLong()).toInt())
                                        require(n > 0) { "base ended early" }
                                        to.write(buf, 0, n)
                                        left -= n
                                    }
                                }
                                'L'.code -> {
                                    var left = readIntLe(ops)
                                    while (left > 0) {
                                        val n = ops.read(buf, 0, minOf(left, buf.size))
                                        require(n > 0) { "patch ended early" }
                                        to.write(buf, 0, n)
                                        left -= n
                                    }
                                }
                                else -> throw IllegalArgumentException("bad instruction $kind")
                            }
                        }
                    }
                }
            }
            require(out.length() == size) { "wrong size" }
            require(hex(sha256(out)) == hex(wantOut)) { "wrong result" }
        }
    }

    private fun readLongLe(i: InputStream): Long {
        var v = 0L
        for (k in 0..7) {
            val b = i.read()
            require(b >= 0) { "patch ended early" }
            v = v or ((b.toLong() and 0xFF) shl (8 * k))
        }
        return v
    }

    private fun readIntLe(i: InputStream): Int {
        var v = 0
        for (k in 0..3) {
            val b = i.read()
            require(b >= 0) { "patch ended early" }
            v = v or ((b and 0xFF) shl (8 * k))
        }
        return v
    }

    fun sha256(f: File): ByteArray {
        val d = MessageDigest.getInstance("SHA-256")
        FileInputStream(f).use { input ->
            val buf = ByteArray(1 shl 16)
            while (true) {
                val n = input.read(buf)
                if (n < 0) break
                d.update(buf, 0, n)
            }
        }
        return d.digest()
    }

    fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }
}
