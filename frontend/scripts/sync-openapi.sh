#!/bin/sh
# Copies the OpenAPI files that `sbt smithy/compile` writes into frontend/openapi/.
set -e
cd "$(dirname "$0")/.."
cp ../smithy/target/scala-*/resource_managed/main/amicabet.service.*.json openapi/
echo "Copied: $(ls openapi)"
