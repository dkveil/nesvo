#!/usr/bin/env bash
set -euo pipefail

release_dir="${1:?Usage: verify-macos-release.sh <release directory> <Apple Developer Team ID>}"
team_id="${2:-}"

fail() {
  printf 'macOS release gate: %s\n' "$1" >&2
  exit 1
}

[[ "$team_id" =~ ^[A-Z0-9]{10}$ ]] ||
  fail 'a published release requires Developer ID signing. Configure the Apple signing and notarization secrets.'

requirement="=anchor apple generic and certificate leaf[field.1.2.840.113635.100.6.1.13] exists and certificate leaf[subject.OU] = \"$team_id\""
work="$(mktemp -d "${RUNNER_TEMP:-/tmp}/nesvo-release-gate.XXXXXX")"
volume=''
cleanup() {
  if [[ -n "$volume" ]]; then hdiutil detach -quiet "$volume" || true; fi
  rm -rf "$work"
}
trap cleanup EXIT

assess() {
  local kind="$1" path="$2" output status=0
  if [[ "$kind" == execute ]]; then
    output="$(LC_ALL=C spctl --assess --type execute -vv "$path" 2>&1)" || status=$?
  else
    output="$(LC_ALL=C spctl --assess --type open --context context:primary-signature -vv "$path" 2>&1)" || status=$?
  fi
  sed '/^origin=/d' <<< "$output"
  [[ "$status" == 0 ]] && grep -Fxq 'source=Notarized Developer ID' <<< "$output" ||
    fail "Gatekeeper did not accept $path as notarized Developer ID."
}

verify_app() {
  local app="$1" binary
  [[ -d "$app" ]] || fail "missing app bundle $app."
  codesign --verify --deep --strict -R "$requirement" "$app" ||
    fail "$app is not signed with the expected Developer ID."
  while IFS= read -r -d '' binary; do
    if [[ "$(file -b "$binary")" == Mach-O* ]]; then
      codesign --verify --strict -R "$requirement" "$binary" ||
        fail "$binary is not signed with the expected Developer ID."
    fi
  done < <(find "$app/Contents" -type f -print0)
  xcrun stapler validate "$app" || fail "$app has no stapled notarization ticket."
  assess execute "$app"
}

for arch in arm64 x64; do
  dmg="$release_dir/Nesvo-macOS-$arch.dmg"
  zip="$release_dir/Nesvo-macOS-$arch.zip"
  [[ -s "$dmg" ]] || fail "missing disk image $dmg."
  [[ -s "$zip" ]] || fail "missing update archive $zip."
  built="$release_dir/mac-arm64/Nesvo.app"
  [[ "$arch" == x64 ]] && built="$release_dir/mac/Nesvo.app"
  verify_app "$built"

  codesign --verify --strict -R "$requirement" "$dmg" ||
    fail "$dmg is not signed with the expected Developer ID."
  xcrun stapler validate "$dmg" || fail "$dmg has no stapled notarization ticket."
  assess open "$dmg"

  volume="$work/$arch-volume"
  mkdir -p "$volume"
  hdiutil attach -quiet -readonly -nobrowse -mountpoint "$volume" "$dmg"
  ditto "$volume/Nesvo.app" "$work/$arch-dmg/Nesvo.app"
  hdiutil detach -quiet "$volume"
  volume=''
  verify_app "$work/$arch-dmg/Nesvo.app"

  ditto -x -k "$zip" "$work/$arch-zip"
  verify_app "$work/$arch-zip/Nesvo.app"
done

printf 'macOS release gate passed: apps, disk images and update archives are signed, notarized and stapled.\n'
