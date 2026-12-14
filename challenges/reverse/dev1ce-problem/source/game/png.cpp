#include "png.h"

#include <zlib.h>

#include <cstdlib>
#include <cstring>

namespace {

std::uint32_t be32(const std::uint8_t* p) {
    return (static_cast<std::uint32_t>(p[0]) << 24) | (static_cast<std::uint32_t>(p[1]) << 16) |
           (static_cast<std::uint32_t>(p[2]) << 8) | static_cast<std::uint32_t>(p[3]);
}

int paeth(int a, int b, int c) {
    int p = a + b - c;
    int pa = std::abs(p - a);
    int pb = std::abs(p - b);
    int pc = std::abs(p - c);
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
}

}  // namespace

bool decode_png(const std::uint8_t* data, std::size_t size, ImageRGBA& out, std::string* err) {
    static const std::uint8_t kSig[8] = {0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};
    if (size < 8 || std::memcmp(data, kSig, 8) != 0) {
        if (err) *err = "not a png";
        return false;
    }

    int w = 0, h = 0, depth = 0, color = 0, interlace = 0;
    std::vector<std::uint8_t> idat;
    std::size_t pos = 8;

    while (pos + 12 <= size) {
        const std::uint32_t len = be32(data + pos);
        const std::uint8_t* type = data + pos + 4;
        const std::uint8_t* body = data + pos + 8;
        if (pos + 12ull + len > size) break;

        if (std::memcmp(type, "IHDR", 4) == 0 && len >= 13) {
            w = static_cast<int>(be32(body));
            h = static_cast<int>(be32(body + 4));
            depth = body[8];
            color = body[9];
            interlace = body[12];
        } else if (std::memcmp(type, "IDAT", 4) == 0) {
            idat.insert(idat.end(), body, body + len);
        } else if (std::memcmp(type, "IEND", 4) == 0) {
            break;
        }
        pos += 12ull + len;
    }

    int channels = 0;
    switch (color) {
        case 0: channels = 1; break;
        case 2: channels = 3; break;
        case 4: channels = 2; break;
        case 6: channels = 4; break;
        default:
            if (err) *err = "unsupported color type";
            return false;
    }
    if (w <= 0 || h <= 0 || depth != 8 || interlace != 0 || idat.empty()) {
        if (err) *err = "unsupported png layout";
        return false;
    }

    const std::size_t stride = static_cast<std::size_t>(w) * channels;
    const std::size_t raw_size = (stride + 1) * static_cast<std::size_t>(h);
    std::vector<std::uint8_t> raw(raw_size);

    uLongf dest_len = static_cast<uLongf>(raw_size);
    if (uncompress(raw.data(), &dest_len, idat.data(), static_cast<uLong>(idat.size())) != Z_OK ||
        dest_len != raw_size) {
        if (err) *err = "inflate failed";
        return false;
    }

    std::vector<std::uint8_t> flat(stride * static_cast<std::size_t>(h));
    for (int y = 0; y < h; ++y) {
        const std::uint8_t* line = raw.data() + static_cast<std::size_t>(y) * (stride + 1);
        const int filter = line[0];
        const std::uint8_t* src = line + 1;
        std::uint8_t* dst = flat.data() + static_cast<std::size_t>(y) * stride;
        const std::uint8_t* prev = y > 0 ? flat.data() + static_cast<std::size_t>(y - 1) * stride : nullptr;

        for (std::size_t x = 0; x < stride; ++x) {
            const int a = x >= static_cast<std::size_t>(channels) ? dst[x - channels] : 0;
            const int b = prev ? prev[x] : 0;
            const int c = (prev && x >= static_cast<std::size_t>(channels)) ? prev[x - channels] : 0;
            int v = src[x];
            switch (filter) {
                case 0: break;
                case 1: v += a; break;
                case 2: v += b; break;
                case 3: v += (a + b) / 2; break;
                case 4: v += paeth(a, b, c); break;
                default:
                    if (err) *err = "bad filter type";
                    return false;
            }
            dst[x] = static_cast<std::uint8_t>(v & 0xFF);
        }
    }

    out.w = w;
    out.h = h;
    out.px.resize(static_cast<std::size_t>(w) * h * 4);
    for (int y = 0; y < h; ++y) {
        for (int x = 0; x < w; ++x) {
            const std::uint8_t* s = flat.data() + static_cast<std::size_t>(y) * stride +
                                    static_cast<std::size_t>(x) * channels;
            std::uint8_t* d = out.px.data() + (static_cast<std::size_t>(y) * w + x) * 4;
            switch (channels) {
                case 1: d[0] = d[1] = d[2] = s[0]; d[3] = 255; break;
                case 2: d[0] = d[1] = d[2] = s[0]; d[3] = s[1]; break;
                case 3: d[0] = s[0]; d[1] = s[1]; d[2] = s[2]; d[3] = 255; break;
                default: d[0] = s[0]; d[1] = s[1]; d[2] = s[2]; d[3] = s[3]; break;
            }
        }
    }
    return true;
}
