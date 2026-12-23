#!/bin/sh
# Eight thumb drives at once, four at a time: sh scripts/thumbs.sh [seconds] [help] [car] [gas]
D=$(mktemp -d); for b in "1 2 3 4" "5 6 7 8"; do for i in $b; do node scripts/thumb.mjs "${1:-45}" $i "${2:-1}" "${3:-familia}" "${4:-0}" > "$D/$i" 2>&1 & done; wait; done; cat "$D"/*
grep -h ^help "$D"/* | awk '{for(i=1;i<=NF;i++){if($i=="km/h")v+=$(i-1);if($i=="crashes")c+=$(i-1);if($i=="hard),"){h=$(i-1);sub("\\(","",h);b+=h}if($i=="standing"){s+=$(i+1)}if($i=="hit"){p+=$(i+1)}}}END{printf "average: %.0f km/h, %.1f crashes a km, %.1f hard, standing %.0f%%, people hit %.1f\n",v/NR,c/NR,b/NR,s/NR,p/NR}'
