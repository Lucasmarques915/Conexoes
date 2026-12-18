#!/bin/bash
# Sobe os servidores de teste se não estiverem respondendo.
curl -s -o /dev/null localhost:8766/index.html || (setsid nohup python3 -m http.server 8766 -d /home/claude/conexoes/dev >/tmp/srv8766.log 2>&1 &)
curl -s -o /dev/null localhost:8797/index.html || (setsid nohup python3 -m http.server 8797 -d /tmp/prodchk >/tmp/srv8797.log 2>&1 &)
sleep 1
