#!/usr/bin/env bash
set -euo pipefail

# Moda Global — Dual-Resolution WebP Frame Pipeline (FFmpeg)
# Usage: ./scripts/extract-frames.sh [fps] [quality]
# Defaults: fps=20, quality=72

FPS="${1:-20}"
QUALITY="${2:-72}"
COMPRESSION_LEVEL="6"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CLIPS_DIR="${ROOT_DIR}/assets-flow"
DESKTOP_DIR="${ROOT_DIR}/public/frames/desktop"
MOBILE_DIR="${ROOT_DIR}/public/frames/mobile"
MANIFEST_PATH="${ROOT_DIR}/public/frames/frames-manifest.json"
TMP_DIR="$(mktemp -d)"

cleanup() {
  rm -rf "${TMP_DIR}"
}
trap cleanup EXIT

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "Error: ffmpeg is not installed or not in PATH." >&2
  exit 1
fi

mapfile -t CLIPS < <(find "${CLIPS_DIR}" -maxdepth 1 -type f -name 'clip-*.mp4' | sort)

if [[ ${#CLIPS[@]} -eq 0 ]]; then
  echo "Error: No clip-*.mp4 files found in ${CLIPS_DIR}" >&2
  exit 1
fi

rm -rf "${DESKTOP_DIR}" "${MOBILE_DIR}"
mkdir -p "${DESKTOP_DIR}" "${MOBILE_DIR}"

extract_profile() {
  local profile="$1"
  local width="$2"
  local out_dir="$3"
  local counter=0

  for idx in "${!CLIPS[@]}"; do
    local clip="${CLIPS[$idx]}"
    local clip_tmp="${TMP_DIR}/${profile}_clip_${idx}"
    mkdir -p "${clip_tmp}"

    ffmpeg -y -hide_banner -loglevel error \
      -i "${clip}" \
      -vf "fps=${FPS},scale=${width}:-2:flags=lanczos" \
      -c:v libwebp -q:v "${QUALITY}" -compression_level "${COMPRESSION_LEVEL}" -an \
      "${clip_tmp}/raw_%04d.webp"

    mapfile -t FRAMES < <(find "${clip_tmp}" -maxdepth 1 -type f -name 'raw_*.webp' | sort)

    local start_index=0
    # Deduplicate splice boundary: drop first extracted frame of clip-02+
    if [[ "${idx}" -gt 0 && ${#FRAMES[@]} -gt 0 ]]; then
      start_index=1
    fi

    for ((i = start_index; i < ${#FRAMES[@]}; i++)); do
      counter=$((counter + 1))
      printf -v dest_name "frame_%04d.webp" "${counter}"
      mv "${FRAMES[$i]}" "${out_dir}/${dest_name}"
    done
  done

  echo "${counter}"
}

echo "Extracting desktop frames (1280px, fps=${FPS}, q=${QUALITY})..."
DESKTOP_COUNT="$(extract_profile "desktop" 1280 "${DESKTOP_DIR}")"

echo "Extracting mobile frames (720px, fps=${FPS}, q=${QUALITY})..."
MOBILE_COUNT="$(extract_profile "mobile" 720 "${MOBILE_DIR}")"

if [[ "${DESKTOP_COUNT}" -ne "${MOBILE_COUNT}" ]]; then
  echo "Error: Frame count mismatch (desktop=${DESKTOP_COUNT}, mobile=${MOBILE_COUNT})." >&2
  exit 1
fi

calc_mb() {
  local dir="$1"
  node -e "
    const fs = require('fs');
    const path = require('path');
    const dir = process.argv[1];
    const total = fs.readdirSync(dir)
      .filter(f => f.endsWith('.webp'))
      .reduce((acc, f) => acc + fs.statSync(path.join(dir, f)).size, 0);
    console.log((total / (1024 * 1024)).toFixed(2));
  " "${dir}"
}

DESKTOP_MB="$(calc_mb "${DESKTOP_DIR}")"
MOBILE_MB="$(calc_mb "${MOBILE_DIR}")"

cat > "${MANIFEST_PATH}" <<EOF
{
  "fps": ${FPS},
  "frameCount": ${DESKTOP_COUNT},
  "pattern": "frame_%04d.webp",
  "desktop": {
    "width": 1280,
    "path": "/frames/desktop",
    "totalMB": ${DESKTOP_MB}
  },
  "mobile": {
    "width": 720,
    "path": "/frames/mobile",
    "totalMB": ${MOBILE_MB}
  }
}
EOF

echo "Done: ${DESKTOP_COUNT} frames | Desktop: ${DESKTOP_MB} MB | Mobile: ${MOBILE_MB} MB"
