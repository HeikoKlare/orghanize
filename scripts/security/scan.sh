#!/usr/bin/env bash
# Scans for secrets, vulnerable code and vulnerable dependencies. Runs every scan even if
# one fails. All tools are pinned; they are downloaded once
# into node_modules/.cache or, in CI, into SECURITY_TOOLS outside of the checkout, so that a
# PR cannot bring its own.
set -euo pipefail
cd "$(dirname "$0")/../.."

gitleaks_version=8.30.1
rules_commit=8e3789bcfc99d0a602e2a3537819476adeeca843 # semgrep/semgrep-rules, branch release
tools=${SECURITY_TOOLS:-$PWD/node_modules/.cache/security}
mkdir -p "$tools"

install_gitleaks() {
  local platform checksum
  case "$(uname -s)-$(uname -m)" in
    Linux-x86_64) platform=linux_x64 checksum=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb ;;
    Linux-aarch64) platform=linux_arm64 checksum=e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080 ;;
    Darwin-arm64) platform=darwin_arm64 checksum=b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5 ;;
    *) echo "No pinned Gitleaks for this platform" >&2; return 1 ;;
  esac
  local archive=$tools/gitleaks.tar.gz
  curl -sSfL --retry 3 -o "$archive" \
    "https://github.com/gitleaks/gitleaks/releases/download/v$gitleaks_version/gitleaks_${gitleaks_version}_$platform.tar.gz"
  echo "$checksum  $archive" | shasum -a 256 -c - > /dev/null
  mkdir -p "$1"
  tar -xzf "$archive" -C "$1" gitleaks
}

install_semgrep() {
  python3 -m venv "$1"
  "$1/bin/pip" install --quiet --disable-pip-version-check --timeout 30 --retries 3 --require-hashes \
    -r scripts/security/requirements.txt
}

install_rules() {
  git init --quiet "$1"
  git -C "$1" fetch --quiet --depth 1 https://github.com/semgrep/semgrep-rules "$rules_commit"
  git -C "$1" checkout --quiet FETCH_HEAD
}

# Marks finished installations, so that an aborted one is not reused.
ensure() { # install function, target folder
  [[ -e $2/.complete ]] && return
  rm -rf "$2"
  "$1" "$2"
  touch "$2/.complete"
}

gitleaks=$tools/gitleaks-$gitleaks_version
semgrep=$tools/semgrep-$(cksum < scripts/security/requirements.txt | cut -d' ' -f1)
rules=$tools/rules-$rules_commit
ensure install_gitleaks "$gitleaks"
ensure install_semgrep "$semgrep"
ensure install_rules "$rules"

failed=()
scan() { # name, command
  echo "== $1"
  "${@:2}" || failed+=("$1")
}

# The history of this branch, not of others, including merge commits (-m) and files that
# .gitattributes hides from diffs (--text). Findings are redacted, as logs are kept.
scan "secrets in commits" "$gitleaks/gitleaks" git --no-banner --verbose --redact \
  --ignore-gitleaks-allow --log-opts="-m --text HEAD" .
# Only the security rules, not those on style or correctness.
configs=(--config "$rules/generic/unicode")
folders=$(find "$rules"/{javascript,typescript,html,bash,yaml/github-actions} -type d -name security)
while IFS= read -r folder; do configs+=(--config "$folder"); done <<< "$folders"
scan "vulnerable code" "$semgrep/bin/semgrep" scan --error --strict --disable-nosem \
  --metrics=off --disable-version-check --quiet "${configs[@]}" .
scan "vulnerable dependencies" npm audit --audit-level=high

if ((${#failed[@]})); then
  printf 'FAILED: %s\n' "${failed[@]}"
  exit 1
fi
echo "No findings."
