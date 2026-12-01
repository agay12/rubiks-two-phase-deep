#!/bin/sh
# usage: ./runlocal.sh <repo>  -> runs bot on practice and scores with kit scorer
KIT=/root/work/rubiks/rubiks-cube-solver-01-run-20261129-kit
REPO="$1"
rm -rf /tmp/out /tmp/scores && mkdir -p /tmp/out /tmp/scores
start=$(date +%s)
MAKEFUN_INPUT_DIR=$KIT/practice/input MAKEFUN_OUTPUT_DIR=/tmp/out node "$REPO/main.ts" || exit 1
end=$(date +%s)
echo "solver wall: $((end-start))s"
MAKEFUN_OUTPUT_DIR=/tmp/out MAKEFUN_REFERENCE_DIR=$KIT/practice/reference MAKEFUN_SCORES_DIR=/tmp/scores node $KIT/program/scorer/score.ts
cat /tmp/scores/scores.json
