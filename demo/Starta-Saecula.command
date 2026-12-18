#!/bin/zsh
cd -- "$(dirname -- "$0")" || exit 1
if [[ "$(uname -m)" != "arm64" ]]; then
  print 'Det här demopaketet är för Mac med Apple-chip (M1 eller senare).'
  print 'Be om ett paket för din dator. Tryck Enter för att stänga.'
  read
  exit 1
fi
./runtime/node ./server.mjs "$@"
if [[ $? -ne 0 ]]; then
  print '\nStarten avbröts. Läs meddelandet ovan och hjalp.html.'
  print 'Tryck Enter för att stänga.'
  read
fi
