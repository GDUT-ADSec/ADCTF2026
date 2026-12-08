FROM python:3.14-bookworm

RUN apt update
RUN apt install -y --no-install-recommends socat

COPY src /app/src
COPY pyproject.toml /app
COPY requirements.txt /app
WORKDIR /app

RUN pip install --no-cache-dir -r requirements.txt
RUN pip install --no-cache-dir .

EXPOSE 1337
CMD ["socat", "TCP-LISTEN:1337,reuseaddr,fork", "EXEC:python3 src/dns_master_server"]
