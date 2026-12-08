// 内嵌资源访问：素材以 PE RCDATA 形式随 exe 分发。
#pragma once

#include <cstddef>

struct Blob {
    const unsigned char* data = nullptr;
    std::size_t size = 0;
    bool ok() const { return data != nullptr && size > 0; }
};

Blob load_resource(const char* name);
