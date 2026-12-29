#!/bin/sh
set -e

PORT="${PORT:-10000}"

sed -i "s/^Listen 80$/Listen ${PORT}/" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:80>/<VirtualHost *:${PORT}>/" \
    /etc/apache2/sites-available/000-default.conf

mkdir -p storage/framework/cache storage/framework/sessions \
    storage/framework/views storage/app/public storage/app/private \
    storage/logs bootstrap/cache

chown -R www-data:www-data storage bootstrap/cache

php artisan storage:link --force

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
    php artisan migrate --force
fi

php artisan config:cache

exec apache2-foreground