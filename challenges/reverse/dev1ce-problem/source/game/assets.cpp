#include "assets.h"

#include <windows.h>

Blob load_resource(const char* name) {
    HRSRC info = FindResourceA(nullptr, name, reinterpret_cast<LPCSTR>(RT_RCDATA));
    if (!info) return {};
    HGLOBAL handle = LoadResource(nullptr, info);
    if (!handle) return {};
    void* ptr = LockResource(handle);
    const DWORD size = SizeofResource(nullptr, info);
    if (!ptr || size == 0) return {};
    return {static_cast<const unsigned char*>(ptr), static_cast<std::size_t>(size)};
}
