#!/usr/bin/env bash
# Releases the image that was published for staging, without building it again.
# Usage: release-image.sh <image without tag> <commit> <version>
set -euo pipefail
image=${1:?} commit=${2:?} version=${3:?}
fail() { echo "::error::$1 Production stays as it is."; exit 1; }
digest() { docker buildx imagetools inspect "$1" --format '{{.Manifest.Digest}}'; }

# Other names could replace a tag with a meaning of its own, such as "staging".
[[ $version =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "The tag $version is not a version like v0.0.1."
if ! tested=$(digest "$image:sha-${commit:0:7}" 2>&1); then
  echo "$tested"
  [[ $tested == *"not found"* ]] || fail "The registry could not be asked for the staging image. Run this job again."
  fail "Found no staging image of commit ${commit:0:7}. Release a commit of main after its image workflow has succeeded."
fi

# The image does not know that it was released, as it stays the same. So an empty image next to
# it tells the server the version. It comes last: until then, nothing refers to the new version.
docker build --quiet --tag "$image:production-version" - <<DOCKERFILE
FROM scratch
LABEL org.opencontainers.image.source=https://github.com/HeikoKlare/orghanize
LABEL org.opencontainers.image.version=$version
DOCKERFILE

# Without an index around it, the image keeps its digest.
docker buildx imagetools create --prefer-index=false \
  --tag "$image:$version" --tag "$image:production" "$image@$tested"
for tag in "$version" production; do
  released=$(digest "$image:$tag")
  [[ $released == "$tested" ]] || { echo "::error::$tag is $released, but staging had $tested."; exit 1; }
done
docker push --quiet "$image:production-version" || {
  echo "::error::Production gets $version, but shows the previous version. Run this job again."
  exit 1
}
echo "Released $tested as $version."
