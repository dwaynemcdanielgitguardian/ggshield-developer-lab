#!/bin/sh
# Rebuilds lab.html from the parts in src/. The lab is one self-contained HTML page.
cd "$(dirname "$0")"
cat src/p1_head.html src/p3a_clickdata.js src/p3b_click.js src/p3_sim.js src/_keep.js src/p4_steps.js src/p5_ui.js > lab.html
echo "built lab.html"
