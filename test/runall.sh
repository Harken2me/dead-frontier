#!/bin/bash
# regression suites one after another; results in /tmp/wt/r_*.txt, summary /tmp/wt/summary.txt
cd /home/user/tools; U=http://localhost:8765/index.html; : > /tmp/wt/summary.txt
(cd /home/user/df && node test/tpl-unit.mjs > /tmp/wt/r_unit.txt 2>&1; echo "unit exit $? $(grep -c '^ok' /tmp/wt/r_unit.txt) ok, $(grep -ci 'fail' /tmp/wt/r_unit.txt) fail" >> /tmp/wt/summary.txt)
for t in ${@:-smoke extra studio shapes build tpl}; do f=/home/user/df/test/$t.js; [ -f $f ] || f=/mnt/project-files/game/$t.js
  timeout 900 node gshot.mjs $U - 1280 720 0 $f > /tmp/wt/r_$t.txt 2>&1; echo "== $t: $(grep -v '^ERRORS' /tmp/wt/r_$t.txt | tail -c 1500)" >> /tmp/wt/summary.txt; grep '^ERRORS' /tmp/wt/r_$t.txt | grep -v '^ERRORS \["CONSOLE Failed to load resource: net::ERR_FAILED"\(,"CONSOLE Failed to load resource: net::ERR_FAILED"\)*\]$' >> /tmp/wt/summary.txt; done
[ -n "$NOMP" ] || GAME=/home/user/df timeout 900 node mp2.mjs /tmp/wt/mp > /tmp/wt/r_mp.txt 2>&1; echo "== mp: $(tail -c 1200 /tmp/wt/r_mp.txt)" >> /tmp/wt/summary.txt
echo DONE >> /tmp/wt/summary.txt
