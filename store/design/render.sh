#!/bin/bash
# Renders the 8 store frames with headless Chrome at 3x:
#   App Store 6.9": store/appstore/screenshots/en-US/0N-6.9.png (1320×2868)
#   Google Play:    store/play/en-US/images/phoneScreenshots/0N.png (1080×1920)
set -euo pipefail
cd "$(dirname "$0")"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TMP=$(mktemp -d)
shot() { # frame size w h out
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=3 \
    --allow-file-access-from-files --virtual-time-budget=3000 --window-size="$3,$4" \
    --screenshot="$TMP/out.png" "file://$PWD/frames.html?f=$1&s=$2" >/dev/null 2>&1
  # Chrome's PNG has alpha; the stores want opaque 24-bit RGB.
  magick "$TMP/out.png" -crop "$(($3 * 3))x$(($4 * 3))+0+0" +repage -background '#17375C' -alpha remove -alpha off -depth 8 "$5"
}
for i in 1 2 3 4 5 6 7 8; do
  shot $i ios 440 956 "../appstore/screenshots/en-US/0$i-6.9.png"
  shot $i play 360 640 "../play/en-US/images/phoneScreenshots/0$i.png"
done
rm -r "$TMP"
