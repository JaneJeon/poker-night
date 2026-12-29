#!/bin/bash
# Puts a new version on a running table. First set SERVER and PAGE on Railway to the fingerprints build.ts printed, then:
#   send.sh https://your-address
u=$1; put() { curl -sS -X PUT --data-binary @"$2" "$u/files/$1"; echo " $1"; }
if [ "$(curl -s -o /dev/null -w '%{http_code}' -X PUT --data-binary @dist/index.tsx "$u/files/server")" = 200 ]; then echo "kept server"; sleep 3; fi # only a table that is waiting for its server takes one
put page dist/page.html; put art art/courts.webp; put door art/door.jpg
