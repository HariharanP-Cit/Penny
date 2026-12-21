#!/bin/sh
cd "$(dirname "$0")" || exit 1
exec node --use-env-proxy local.mjs
