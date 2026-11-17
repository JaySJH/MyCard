#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

MODE="all"
if [[ $# -gt 0 ]]; then MODE="$1"; fi
case "$MODE" in
  build|unit|e2e|all) ;;
  *) echo "Usage: bash scripts/verify.sh build|unit|e2e|all" >&2; exit 2 ;;
esac

# 專案實際參數預設值（可透過環境變數覆寫）
APP_CONTAINER="${APP_CONTAINER:-ASCIIFlashCards/ASCIIFlashCards.xcodeproj}"
SCHEME="${SCHEME:-ASCIIFlashCards}"
UNIT_TARGET="${UNIT_TARGET:-ASCIIFlashCardsTests}"
UI_TARGET="${UI_TARGET:-ASCIIFlashCardsUITests}"

# 若未顯式指定 SIMULATOR_UDID，自動自可用列表中選取符合條件之 iOS 模擬器
if [[ -z "${SIMULATOR_UDID:-}" ]]; then
  if command -v xcrun >/dev/null 2>&1; then
    SIMULATOR_UDID="$(xcrun simctl list devices available | grep -E "iPhone" | head -n 1 | grep -oE "[0-9A-F-]{36}" || true)"
  fi
fi

: "${APP_CONTAINER:?Set APP_CONTAINER to your .xcodeproj or .xcworkspace}"
: "${SCHEME:?Set SCHEME to your shared scheme}"
: "${SIMULATOR_UDID:?Set SIMULATOR_UDID to an existing compatible device}"
: "${UNIT_TARGET:?Set UNIT_TARGET to your unit test target}"
: "${UI_TARGET:?Set UI_TARGET to your UI test target}"

case "$APP_CONTAINER" in
  *.xcworkspace) container=(-workspace "$APP_CONTAINER") ;;
  *.xcodeproj) container=(-project "$APP_CONTAINER") ;;
  *) echo "Expected .xcworkspace or .xcodeproj" >&2; exit 2 ;;
esac

args=("${container[@]}" -scheme "$SCHEME" -configuration Debug
      -destination "platform=iOS Simulator,id=$SIMULATOR_UDID")

mkdir -p artifacts
RUN_DIR="$(mktemp -d "$ROOT/artifacts/verify-XXXXXX")"

{
  date -u
  git rev-parse HEAD 2>/dev/null || echo "No git HEAD"
  git status --short 2>/dev/null || echo "No git status"
  if command -v xcodebuild >/dev/null 2>&1; then
    xcodebuild -version
  else
    echo "xcodebuild not installed in this environment"
  fi
  printf 'container=%s\nscheme=%s\ndevice=%s\nmode=%s\n' \
    "$APP_CONTAINER" "$SCHEME" "$SIMULATOR_UDID" "$MODE"
} > "$RUN_DIR/context.txt"

echo "Results will be stored in: $RUN_DIR"

build_for_testing() {
  echo "==> [build-for-testing] Building App and test targets..."
  xcodebuild "${args[@]}" \
    -resultBundlePath "$RUN_DIR/build.xcresult" \
    build-for-testing 2>&1 | tee "$RUN_DIR/build.log"
}

run_tests() {
  local target="$1"
  local label="$2"
  echo "==> [test-without-building] Running $label tests ($target)..."
  xcodebuild "${args[@]}" \
    -parallel-testing-enabled NO \
    -only-testing:"$target" \
    -resultBundlePath "$RUN_DIR/$label.xcresult" \
    test-without-building 2>&1 | tee "$RUN_DIR/$label.log"
}

# 執行流程
build_for_testing

case "$MODE" in
  build)
    # 僅建置 App 與測試 bundle，不執行測試
    ;;
  unit)
    run_tests "$UNIT_TARGET" unit
    ;;
  e2e)
    run_tests "$UI_TARGET" e2e
    ;;
  all)
    run_tests "$UNIT_TARGET" unit
    run_tests "$UI_TARGET" e2e
    ;;
esac

echo "Finished mode: $MODE. Check actual test counts and results in $RUN_DIR."
