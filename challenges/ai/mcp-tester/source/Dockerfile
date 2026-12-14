FROM python:3.14-bookworm

COPY src /app/src
COPY static /app/static
COPY templates /app/templates
COPY requirements.txt /app
COPY pyproject.toml /app
COPY entrypoint.sh /app
WORKDIR /app

RUN pip install -r requirements.txt
RUN pip install .
RUN pip cache purge
ENV FLAG=flag{INVALID_FLAG_CONTACT_ADMIN}
ENV PYTHONPATH=/app/src

RUN chmod +x /app/entrypoint.sh && sed -i 's/\r$//' /app/entrypoint.sh

EXPOSE 8080
ENTRYPOINT ["./entrypoint.sh"]
