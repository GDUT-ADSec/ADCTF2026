FROM python:3.11-slim@sha256:db20d8506e2f15b6db39b40b6015ca46bae855dec6dd326d462cfe79ae972893

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*

RUN groupadd --gid 10001 aichan \
    && useradd --uid 10001 --gid aichan --create-home --shell /usr/sbin/nologin aichan

WORKDIR /app
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY app /app/app
COPY aios-system /opt/aios
ENV AIOS_SYSTEM_ROOT=/opt/aios \
    AIOS_SPOOL_ROOT=/opt/aios/spool \
    SESSION_ROOT=/srv/sessions \
    PORT=18080
RUN mkdir -p /srv/sessions /opt/aios/perm-x /opt/aios/spool \
    && chown -R aichan:aichan /app /srv/sessions /opt/aios/perm-x /opt/aios/spool \
    && chmod -R a+rX /app /opt/aios \
    && chmod a+w /opt/aios/perm-x

USER 10001:10001
EXPOSE 18080

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "18080", "--proxy-headers"]
