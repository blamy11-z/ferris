#!/bin/sh
# Unrolls and reads every test can, six at a time. sh eval/all.sh CANS OUT RESULT
ls $1/*.mp4 | xargs -P 6 -n 2 node eval/unroll.mjs $2 >/dev/null
mkdir -p $2/read; ls $1/*.mp4 | sed 's|.*/||; s|.mp4||' | xargs -P 6 -n 2 sh -c 'node eval/read.mjs '$1' '$2' '$2'/read/$0.json "$0" "$@" >/dev/null 2>&1'
python eval/sum.py $3 $2/read/*.json
