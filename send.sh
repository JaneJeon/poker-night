#!/bin/bash
# After deploying dist/index.tsx: send.sh https://your-address
for f in page=dist/page.html art=art/courts.webp door=art/door.jpg; do curl -sS -X PUT --data-binary @"${f#*=}" "$1/files/${f%%=*}"; echo " ${f%%=*}"; done
