FROM php:8.2-apache

# 将题目源码复制到 Apache 文档根目录
COPY . /var/www/html/

# 用户注册数据目录需可写（运行时由 www-data 用户写入）
RUN mkdir -p /var/www/html/data \
    && chown -R www-data:www-data /var/www/html/data

# flag 通过环境变量注入，部署时可用 -e FLAG=flag{xxx} 覆盖
ENV FLAG="flag{change_me}"

EXPOSE 80
