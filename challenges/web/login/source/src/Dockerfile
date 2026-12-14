FROM php:8.2-apache

# 启用 URL 重写（路由需要）
RUN a2enmod rewrite

# 允许 .htaccess 覆盖（php:apache 默认 /var/www/ 为 AllowOverride None）
RUN sed -ri 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf

# 复制靶场源码
COPY . /var/www/html/

EXPOSE 80
