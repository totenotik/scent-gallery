#!/bin/bash
set -euo pipefail
cd /root/scent-gallery/app/account/_bank
cat bank.mjs poll.mjs | docker exec -i scentory-app node --import ./scripts/database-url.mjs --input-type=module
