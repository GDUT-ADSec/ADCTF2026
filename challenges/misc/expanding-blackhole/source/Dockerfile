FROM alpine:3.20 AS build

RUN apk add --no-cache gcc musl-dev
COPY writer.c /tmp/writer.c
COPY watchd.c /tmp/watchd.c
RUN gcc -O2 -s -Wall -Wextra -o /tmp/writer /tmp/writer.c \
 && gcc -O2 -s -Wall -Wextra -o /tmp/watchd /tmp/watchd.c


FROM alpine:3.20

RUN apk add --no-cache openssh-server bash libcap

COPY --from=build /tmp/writer /usr/sbin/writer
COPY --from=build /tmp/watchd /usr/local/sbin/watchd

COPY entrypoint.sh /usr/local/sbin/entrypoint.sh
COPY guard.sh /usr/local/sbin/guard.sh
COPY motd /etc/motd
COPY flag /flag

RUN chmod 0755 /usr/sbin/writer \
             /usr/local/sbin/watchd \
             /usr/local/sbin/entrypoint.sh \
             /usr/local/sbin/guard.sh

COPY ps /tmp/ps
RUN rm -f /bin/ps && install -m 0755 /tmp/ps /bin/ps && rm -f /tmp/ps

RUN sed -i 's|^root:x:0:0:root:/root:/bin/sh$|root:x:0:0:root:/root:/bin/bash|' /etc/passwd \
 && grep '^root' /etc/passwd

RUN sed -i \
      -e 's/^#*PermitRootLogin.*/PermitRootLogin yes/' \
      -e 's/^#*PasswordAuthentication.*/PasswordAuthentication yes/' \
      /etc/ssh/sshd_config

EXPOSE 22

ENTRYPOINT ["/usr/local/sbin/guard.sh"]
