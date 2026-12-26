#!/bin/sh
set -eu

ready_marker=/tmp/lantern-topology-ready
leaderboard_definitions=/etc/lantern-leaderboard-definitions.json
leaderboard_user=lantern-leaderboard
if [ ! -f "$leaderboard_definitions" ] || [ ! -r "$leaderboard_definitions" ]; then
  echo "Cannot read the Leaderboard RabbitMQ definitions mounted at $leaderboard_definitions" >&2
  exit 1
fi

# RabbitMQ initializes its node and virtual host before importing definitions.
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

# Leaderboard reads raw events, combat XP and Dungeon acceptances.
: "${LEADERBOARD_RABBITMQ_PASSWORD:?Leaderboard RabbitMQ password is required}"
users=$(rabbitmqctl -q list_users)
if ! printf '%s\n' "$users" | cut -f1 | grep -Fxq "$leaderboard_user"; then
  rabbitmqctl -q add_user "$leaderboard_user" "$LEADERBOARD_RABBITMQ_PASSWORD"
elif ! rabbitmqctl -q authenticate_user "$leaderboard_user" "$LEADERBOARD_RABBITMQ_PASSWORD" >/dev/null 2>&1; then
  rabbitmqctl -q change_password "$leaderboard_user" "$LEADERBOARD_RABBITMQ_PASSWORD"
fi
rabbitmqctl -q set_permissions -p / "$leaderboard_user" \
  '^$' '^progression[.]events$' '^leaderboard[.](raw-events|combat-xp|dungeon-acceptance)$'

# The import can complete asynchronously; do not release dependent APIs early.
attempt=0
while :; do
  queue_names=$(rabbitmqctl -q --timeout 5 list_queues name)
  missing=""
  for queue in player.events.v1 player.level-up rewards.events.v1 \
    reward.combat-resolved reward.account-deleted reward.dungeon-run-ended \
    combat.dungeon-acceptance combat.reward-confirmation \
    leaderboard.raw-events leaderboard.combat-xp leaderboard.dungeon-acceptance; do
    for name in "$queue" "$queue.dead"; do
      if ! printf '%s\n' "$queue_names" | grep -Fxq "$name"; then
        missing="$missing queue=$name"
      fi
    done
  done

  # A queue can exist before its binding. In particular a level-up also routes to
  # raw-events, so a publisher confirmation alone cannot prove Player received it.
  bindings=$(rabbitmqctl -q --timeout 5 list_bindings source_name destination_name routing_key)
  routes=$(printf '%s\n' "$bindings" | awk 'NF == 3 { print $1, $2, $3 }')
  for route in \
    'player.events reward.account-deleted player.account-deleted.v1' \
    'dungeon.events player.events.v1 dungeon.dungeon-run-ended.v1' \
    'combat.events rewards.events.v1 combat.consumable-used.v1' \
    'lantern.dead-letter player.events.v1.dead player.events.v1' \
    'lantern.dead-letter rewards.events.v1.dead rewards.events.v1' \
    'dungeon.progression reward.combat-resolved dungeon.combat-resolved.v1' \
    'dungeon.progression combat.dungeon-acceptance dungeon.combat-resolved.v1' \
    'dungeon.progression leaderboard.dungeon-acceptance dungeon.combat-resolved.v1' \
    'rewards.progression leaderboard.combat-xp rewards.combat-xp.v1' \
    'rewards.progression combat.reward-confirmation rewards.combat-confirmed.v1' \
    'dungeon.events reward.dungeon-run-ended dungeon.dungeon-run-started.v1' \
    'dungeon.events reward.dungeon-run-ended dungeon.dungeon-run-ended.v1' \
    'progression.events player.level-up progression.level-up.v1' \
    'player.events leaderboard.raw-events #' \
    'dungeon.events leaderboard.raw-events #' \
    'combat.events leaderboard.raw-events #' \
    'rewards.events leaderboard.raw-events #' \
    'progression.events leaderboard.raw-events #'; do
    if ! printf '%s\n' "$routes" | grep -Fxq "$route"; then
      missing="$missing binding=[$route]"
    fi
  done
  if [ -z "$missing" ]; then
    break
  fi
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 60 ]; then
    echo "Missing RabbitMQ topology:$missing" >&2
    exit 1
  fi
  sleep 2
done
touch "$ready_marker"
