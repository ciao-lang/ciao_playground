#!/bin/sh

# Execute the y-webrtc signaling server (required for collaborative edition)
# This server is part of https://github.com/yjs/y-webrtc (bin/server.js file)
# ---------------------------------------------------------------------------

# Physical directory where the script is located
_base=$(e=$0;while test -L "$e";do d=$(dirname "$e");e=$(readlink "$e");\
      cd "$d";done;cd "$(dirname "$e")";pwd -P)

set -e

# ---------------------------------------------------------------------------

ciaoroot=$_base/../../.. # TODO: only works for monorepo!
npmbin="$ciaoroot"/third-party/3rd-npm/node_modules/.bin
if [ ! -x "$npmbin"/y-webrtc-signaling ]; then
    echo "ERROR: y-webrtc-signaling is not available, have you installed this bundle with Yjs support?"
    exit 1
fi
exec "$npmbin"/y-webrtc-signaling "$@"

