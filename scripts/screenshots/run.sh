#!/bin/bash
# Take the screenshots used in the CFP guide and the inviting speakers guide
# (src/content/docs/cfp-guide.md and invite-speakers.md), or record the
# videos that go with them.
#
#   scripts/screenshots/run.sh          the screenshots
#   scripts/screenshots/run.sh video    the videos
#   scripts/screenshots/run.sh up       only start the instance, and leave it
#                                       running, to work on a script
#
# Runs the summit's own Flashlights instance (the image its repository
# builds, with the summit preset) as a separate compose project on
# http://127.0.0.1:8017/, opens the 2027 call for proposals with
# cfp_open.py, and saves the screenshots into public/images/docs/,
# or the videos into public/videos/docs/.
# Every run starts from an empty database. Needs Docker, Node.js and
# ffmpeg. See README.md.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INSTANCE="${SUMMIT_FLASHLIGHTS:-$HOME/github/pycon-maintainer-summit/flashlights}"
export COMPOSE_PROJECT_NAME=summit-screenshots
export COMPOSE_FILE="$INSTANCE/compose.yml:$HERE/compose.shots.yml"
export BASE_URL="http://127.0.0.1:8017"
export MAILDEV_URL="http://127.0.0.1:9017"
TAKE="${1:-shots}"

case "$TAKE" in shots|video|up) ;; *) echo "usage: run.sh [shots|video|up]" >&2; exit 1 ;; esac

[ -f "$INSTANCE/compose.yml" ] || { echo "No summit instance at $INSTANCE: set SUMMIT_FLASHLIGHTS" >&2; exit 1; }
[ -d "$HERE/node_modules" ] || (cd "$HERE" && npm install)

manage() { docker compose run --rm -T web python manage.py "$@"; }

docker compose down -v --remove-orphans
# Whatever happens from here on, leave nothing running and no database behind.
trap 'docker compose down -v' EXIT
docker compose build web
manage createcachetable
manage migrate -v0
manage load_preset /community/presets/summit > /dev/null
# After the preset, which sets a domain of its own: the links in emails use it.
manage set_site_domain 127.0.0.1:8017
manage shell < "$HERE/cfp_open.py"
docker compose up -d web worker maildev
# Give the instance 2 minutes to answer, then say why we stopped.
for attempt in $(seq 1 120); do
  curl -sf -o /dev/null "$BASE_URL/speakers/propose/" \
    && curl -sf -o /dev/null "$MAILDEV_URL/email" && break
  if [ "$attempt" -eq 120 ]; then
    echo "No answer from $BASE_URL/speakers/propose/ and $MAILDEV_URL after 120 seconds:" >&2
    docker compose logs --tail 40 web maildev >&2
    exit 1
  fi
  sleep 1
done

if [ "$TAKE" = up ]; then
  trap - EXIT
  echo "Running at $BASE_URL, email at $MAILDEV_URL. The next run.sh replaces it."
  exit 0
fi

if [ "$TAKE" = video ]; then
  # shoot-cfp.js sends the proposal the first video starts from; its
  # screenshots are not wanted here.
  SHOTS="$HERE/out/unused" node "$HERE/shoot-cfp.js"
  rm -rf "$HERE/out/co-presenter" "$HERE/out/invite"
  # Different people and pages, so the two record at the same time.
  node "$HERE/rec-co-presenter.js" "$HERE/out/co-presenter" & first=$!
  node "$HERE/rec-invite.js" "$HERE/out/invite" & second=$!
  failed=0
  wait "$first" || failed=1
  wait "$second" || failed=1
  [ "$failed" -eq 0 ] || exit 1
  VIDEOS="$(cd "$HERE/../.." && pwd)/public/videos/docs"
  mkdir -p "$VIDEOS"
  # Each with the second its poster, the picture shown before it plays, is from.
  for take in co-presenter:40 invite:62; do
    video="${take%:*}"
    ffmpeg -v error -y -i "$HERE/out/$video"/*.webm -c:v libx264 -crf 24 -preset slow \
      -pix_fmt yuv420p -movflags +faststart -an "$VIDEOS/$video.mp4"
    ffmpeg -v error -y -ss "${take#*:}" -i "$VIDEOS/$video.mp4" -frames:v 1 -q:v 3 "$VIDEOS/$video.jpg"
    echo "wrote $VIDEOS/$video.mp4"
  done
  exit 0
fi

export SHOTS="$(cd "$HERE/../.." && pwd)/public/images/docs"
node "$HERE/shoot-cfp.js"
node "$HERE/shoot-co-presenter.js"
node "$HERE/shoot-invite.js"
# A grey border, so a screenshot reads as a picture of a page and not part of the guide.
for shot in "$SHOTS"/cfp-guide/*.png "$SHOTS"/invite-speakers/*.png; do
  # Left behind by a run that stopped halfway; never border a border.
  case "$shot" in *.bordered.png) rm -f "$shot"; continue ;; esac
  ffmpeg -v error -y -i "$shot" -vf "pad=iw+8:ih+8:4:4:color=0xaeb4bd" "$shot.bordered.png"
  mv "$shot.bordered.png" "$shot"
done
