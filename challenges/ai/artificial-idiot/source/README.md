# Artificial Idiot

本题直接使用 Docker 构建即可

```bash
docker buildx build --platform linux/amd64 -t artificial-idiot .
```

运行时，需要占用两个端口，且需要配置的变量有点多，可以通过如下的命令快速启用

```bash
docker run -d \
    --name artificial-idiot \
    -p 8088:8000 \
    -p 8089:8081 \
    -e SECRET_KEY="$(openssl rand -hex 32)" \
    -e ADMIN_TOKEN="<ANY_TOKEN_HERE>" \
    -e ADMIN_SECRET="$(openssl rand -hex 32)" \
    -e IDENTITY_SERVER="https://ctf.xeed.ink" \
    -e LLM_BASE_URL="<BASE_URL_HERE>" \
    -e LLM_API_KEY="<LLM_KEY_HERE>" \
    -e LLM_MODEL="<MODEL_HERE_PLEASE_USE_DEEPSEEK_V4.1_FLASH>" \
    -e FLAG="flag{TEST_FLAG_ONLY_CONTACT_ADMIN}" \
    -e LEET_KEY="<ANY_KEY_HERE>" \
    -e USER_BUDGET_NANO_USD=5000000000 \
    -e ASSET_VERSION=1 \
    -e START_WORKER=1 \
    -e START_ADMIN=1 \
    -e ADMIN_PORT=8081 \
    -e ADMIN_BIND=0.0.0.0 \
    -e PORT=8000 \
    -e HOST=0.0.0.0 \
    -e DATA_DIR=/data \
    -e LLM_MAX_TOKENS=128000 \
    -e LLM_TIMEOUT=300 \
    -v "$(pwd)/data:/data" \
    artificial-idiot
```

此处的 8088 端口为选手端，8089 端口为管理端
