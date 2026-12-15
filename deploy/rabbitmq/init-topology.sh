#!/bin/sh
set -eu

ready_marker=/tmp/lantern-topology-ready
leaderboard_definitions=/etc/lantern-leaderboard-definitions.json
leaderboard_user=lantern-leaderboard
rm -f "$ready_marker"
if [ ! -f "$leaderboard_definitions" ] || [ ! -r "$leaderboard_definitions" ]; then
  echo "Cannot read the Leaderboard RabbitMQ definitions mounted at $leaderboard_definitions" >&2
  exit 1
fi

# A post_start hook can run before the Erlang node exists. Bound the wait.
attempt=0
until rabbitmq-diagnostics -q --timeout 5 check_running >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 60 ]; then
    echo "RabbitMQ did not become ready for topology import" >&2
    exit 1
  fi
  sleep 2
done

# The broker definitions are shared with GitOps and contain no credentials.
rabbitmqctl import_definitions "$leaderboard_definitions"
rabbitmqctl import_definitions /etc/lantern-rabbitmq/definitions.json

# Scope the collector to consumption. Refresh its password when the local environment changes.
: "${LEADERBOARD_RABBITMQ_PASSWORD:?Leaderboard RabbitMQ password is required}"
users=$(rabbitmqctl -q list_users)
if ! printf '%s\n' "$users" | cut -f1 | grep -Fxq "$leaderboard_user"; then
  rabbitmqctl -q add_user "$leaderboard_user" "$LEADERBOARD_RABBITMQ_PASSWORD"
elif ! rabbitmqctl -q authenticate_user "$leaderboard_user" "$LEADERBOARD_RABBITMQ_PASSWORD" >/dev/null 2>&1; then
  rabbitmqctl -q change_password "$leaderboard_user" "$LEADERBOARD_RABBITMQ_PASSWORD"
fi
rabbitmqctl -q set_permissions -p / "$leaderboard_user" '^$' '^$' '^leaderboard[.]raw-events$'

# The import can complete asynchronously; do not release dependent APIs early.
attempt=0
while :; do
  queue_names=$(rabbitmqctl -q --timeout 5 list_queues name)
  all_ready=true
  for queue in player.events.v1 player.events.v1.dead rewards.events.v1 rewards.events.v1.dead leaderboard.raw-events leaderboard.raw-events.dead; do
    if ! printf '%s\n' "$queue_names" | grep -Fxq "$queue"; then
      all_ready=false
    fi
  done
  if [ "$all_ready" = true ]; then
    break
  fi
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 60 ]; then
    echo "RabbitMQ topology import did not finish" >&2
    exit 1
  fi
  sleep 2
done
touch "$ready_marker"
