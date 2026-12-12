#!/bin/sh
# Removes the relay completely: container, image, and this folder (including .env).
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"
sudo docker compose down --rmi all
cd /
rm -rf "$DIR"
echo "ardoise-bus removed."
