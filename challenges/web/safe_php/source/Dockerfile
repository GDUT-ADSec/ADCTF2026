FROM php:7.4-apache

# 只复制运行所需的文件，避免 README / Dockerfile 等部署文件进入 web 目录
COPY index.php migrate.php config.inc.php /var/www/html/
COPY admin/ /var/www/html/admin/
COPY database/ /var/www/html/database/
COPY install/ /var/www/html/install/
COPY tools/ /var/www/html/tools/

# 赛时 flag 优先级：运行时 -e FLAG=... > 构建时 --build-arg FLAG=... > 占位值
ARG FLAG=flag{please_change_me}
ENV FLAG=${FLAG}

# 启动时把 FLAG 写入 /flag，再交还给官方镜像的入口
COPY docker-entrypoint.sh /usr/local/bin/challenge-entrypoint.sh
RUN chmod +x /usr/local/bin/challenge-entrypoint.sh

ENTRYPOINT ["/usr/local/bin/challenge-entrypoint.sh"]
CMD ["apache2-foreground"]

EXPOSE 80
