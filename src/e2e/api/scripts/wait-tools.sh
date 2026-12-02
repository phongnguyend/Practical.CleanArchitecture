#!/usr/bin/env bash
set -euo pipefail

wait_for() {
    local description="$1"
    shift
    echo "Waiting for $description..."
    for attempt in {1..120}; do
        if "$@" > /dev/null 2>&1; then
            echo "$description is ready."
            return 0
        fi
        if [ -f artifacts/apphost.pid ] && ! kill -0 "$(cat artifacts/apphost.pid)" 2>/dev/null; then
            echo "AppHost exited before readiness. See artifacts/apphost.log."
            return 1
        fi
        sleep 5
    done
    echo "Timed out waiting for $description."
    return 1
}

wait_for "SQL Server" docker compose -p e2e-mssql -f tools/mssqlserver/docker-compose.yml exec -T db \
    /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'sqladmin123!@#' -C -l 5 -b -Q 'SELECT 1'
wait_for "RabbitMQ" docker compose -p e2e-rabbitmq -f tools/rabbitmq/docker-compose.yml exec -T rabbitmq rabbitmq-diagnostics -q check_running
wait_for "HTML to PDF" curl --fail --silent --max-time 10 http://localhost:8130/playwright/health
