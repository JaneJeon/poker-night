#!/bin/bash
# Follows the chips through several tables at once, three at a time: B=webkit test/seeds.sh 1 2 3 4 5 6
printf '%s\n' "$@" | xargs -P 3 -I{} sh -c 'SEED={} PIC=things-{}.png node test/things.mjs > seed-{}.log 2>&1 || touch seed-{}.bad; cat seed-{}.log'
! ls seed-*.bad 2>/dev/null
