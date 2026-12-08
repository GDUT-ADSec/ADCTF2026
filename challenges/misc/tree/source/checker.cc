#include <bits/stdc++.h>

using u32 = unsigned;

std::string_view next_token(std::string_view& line) {
    line.remove_prefix(std::min(line.size(), line.find_first_not_of(" \t")));
    const auto length = std::min(line.size(), line.find_first_of(" \t"));
    const auto token = line.substr(0, length);
    line.remove_prefix(length);
    return token;
}

bool read_vertex(std::string_view& line, int n, int& vertex) {
    const auto token = next_token(line);
    if (token.empty()) return false;
    u32 value;
    const auto end = token.data() + token.size();
    const auto res = std::from_chars(token.data(), end, value);
    if (res.ec != std::errc{} || res.ptr != end || value < 1 || value > (u32)n)
        return false;
    vertex = (int)value;
    return true;
}

int lca(int u, int v, const std::vector<int>& dep, const std::vector<std::vector<int>>& up) {
    if (dep[u] < dep[v]) std::swap(u, v);
    int diff = dep[u] - dep[v];
    for (int k = 0; diff; ++k, diff >>= 1)
        if (diff & 1) u = up[k][u];
    if (u == v) return u;
    for (int k = (int)up.size() - 1; k >= 0; --k) {
        if (up[k][u] == up[k][v]) continue;
        u = up[k][u];
        v = up[k][v];
    }
    return up[0][u];
}

int print_flag(const char* flag) {
    std::cout << flag << '\n' << std::flush;
    if (!std::cout) {
        std::cerr << "failed to write FLAG\n";
        return 2;
    }
    return 0;
}

int main(int argc, char** argv) {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

#if defined(SIGPIPE) && !defined(_WIN32)
    std::signal(SIGPIPE, SIG_IGN);
#endif

    if (argc != 2) {
        std::cerr << "usage: checker <private-input-file>\n";
        return 2;
    }
    const char* flag = std::getenv("FLAG");
    if (flag == nullptr || flag[0] == '\0') {
        std::cerr << "FLAG is not configured\n";
        return 2;
    }
    std::ifstream data(argv[1]);
    int tests;
    if (!(data >> tests) || tests < 1 || tests > 200000) {
        std::cerr << "invalid private input: test count\n";
        return 2;
    }
    std::cout << tests << std::endl;
    int tot = 0;

    for (int tc = 1; tc <= tests; ++tc) {
        auto invalid_data = [&](const char* reason) {
            std::cerr << "case " << tc << ": invalid private input: " << reason << '\n';
            return 2;
        };

        int n, rt;
        if (!(data >> n >> rt) || n < 1 || n > 100000 || rt < 1 || rt > n)
            return invalid_data("size or hidden vertex");
        tot += n;
        if (tot > 200000) return invalid_data("sum of sizes");

        std::vector<std::pair<int, int>> e;
        e.reserve(n - 1);
        std::vector<std::vector<int>> adj(n + 1);
        for (int i = 1; i < n; ++i) {
            int u, v;
            if (!(data >> u >> v) || u < 1 || u > n || v < 1 || v > n || u == v) {
                return invalid_data("edge");
            }
            adj[u].push_back(v);
            adj[v].push_back(u);
            if (adj[u].size() > 3 || adj[v].size() > 3) return invalid_data("degree");
            e.push_back({u, v});
        }
        if (tc == tests) {
            data >> std::ws;
            if (!data.eof() || data.bad()) return invalid_data("trailing data");
        }

        int lv = 1;
        while ((1 << lv) <= n) ++lv;
        std::vector<std::vector<int>> up(lv, std::vector<int>(n + 1));
        std::vector<int> dep(n + 1, -1), ord;
        ord.reserve(n);
        ord.push_back(rt);
        dep[rt] = 0;
        up[0][rt] = rt;
        for (int i = 0; i < (int)ord.size(); ++i) {
            int x = ord[i];
            for (int y : adj[x]) {
                if (dep[y] != -1) continue;
                dep[y] = dep[x] + 1;
                up[0][y] = x;
                ord.push_back(y);
            }
        }
        if ((int)ord.size() != n) return invalid_data("disconnected tree");
        for (int k = 1; k < lv; ++k) for (int v = 1; v <= n; ++v) 
            up[k][v] = up[k - 1][up[k - 1][v]];

        std::cout << n << '\n';
        for (const auto& [u, v] : e) std::cout << u << ' ' << v << '\n';
        std::cout << std::flush;

        int limit = 0, used = 0;
        for (int pw = 1; pw < n; pw *= 3) ++limit;
        auto WA = [&](const char* reason, bool resp = true) {
            if (resp) std::cout << -1 << std::endl;
            std::cerr << "case " << tc << ", queries " << used << '/' << limit << ": " << reason << '\n';
            return 1;
        };

        char buf[129];
        while (true) {
            if (!std::cout) return WA("closed output stream", false);
            std::cin.getline(buf, sizeof(buf));
            if (std::cin.fail()) {
                if (std::cin.eof()) return WA("unexpected EOF", false);
                return WA("line too long");
            }
            if (std::cin.eof()) return WA("unterminated command");
            std::string_view rest(buf, static_cast<std::size_t>(std::cin.gcount()) - 1);
            if (!rest.empty() && rest.back() == '\r') rest.remove_suffix(1);
            const auto op = next_token(rest);
            int u, v;
            if (op == "?") {
                if (!read_vertex(rest, n, u) || !read_vertex(rest, n, v) ||
                    !next_token(rest).empty()) return WA("invalid query");
                if (used == limit) return WA("query limit exceeded");
                ++used;
                std::cout << lca(u, v, dep, up) << std::endl;
            } else if (op == "!") {
                if (!read_vertex(rest, n, u) || !next_token(rest).empty()) {
                    return WA("invalid answer");
                }
                if (u != rt) return WA("wrong answer");
                std::cout << 1 << std::endl;
                if (!std::cout) return WA("closed output stream", false);
                break;
            } else return WA("invalid command");
        }
    }

    return print_flag(flag);
}
