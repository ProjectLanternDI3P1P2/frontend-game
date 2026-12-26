#!/bin/sh
set -eu

rm -f /tmp/lantern-topology-ready

# The image still starts and stops RabbitMQ normally. Provisioning waits for the broker.
if [ "$(id -u)" -eq 0 ]; then
  su-exec rabbitmq /bin/sh /etc/lantern-rabbitmq/init-topology.sh &
else
  /bin/sh /etc/lantern-rabbitmq/init-topology.sh &
fi

exec docker-entrypoint.sh "$@"
