FROM python:3.14.10-slim

COPY . /app
WORKDIR /app

RUN apt update
RUN apt install socat -y
RUN apt clean

RUN pip install -r requirements.txt
RUN pip install .
RUN pip cache purge

ENV FLAG=flag{INVALID_FLAG_CONTACT_ADMIN}
EXPOSE 1337

CMD ["socat", "TCP-LISTEN:1337,reuseaddr,fork", "EXEC:python3 -u -m automatic_cafe"]
