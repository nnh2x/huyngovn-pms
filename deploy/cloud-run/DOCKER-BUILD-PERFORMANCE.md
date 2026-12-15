# Docker Build & Cloud Build Performance — review, changes, benchmark

Scope: backend image for Cloud Run (`deploy/cloud-run/Dockerfile`, `./Dockerfile`,
`backend/Dockerfile` for Render) and both Cloud Build configs
(`.cloudbuild.yaml` for the `qa` trigger, `deploy/cloud-run/cloudbuild.yaml`
for `deploy.sh`). No application code, routes, env vars, migration behavior or
entrypoints were changed. API and worker keep using one image; the worker
overrides the command (`node backend/dist/worker-main.js`, sets
`PMS_ROLE=worker` in-process — see `backend/src/worker-main.ts`).

## Bottlenecks found (before)

1. **No cache survived between Cloud Build runs.** `.cloudbuild.yaml` used the
   legacy `gcr.io/cloud-builders/docker` builder with plain `docker build` and
   no `--cache-from`. Cloud Build workers are ephemeral, so every push to `qa`
   re-ran `apt-get`, both `npm ci` installs and native builds from scratch.
2. **Dependencies installed twice per cold build.** The build stage ran full
   `npm ci`; the runtime stage ran a second `npm ci --omit=dev` after
   installing and then purging `python3/make/g++`. That purge left ~79 MB of
   residue in the final layer (measured: 258 MB runtime install layer vs
   179 MB of actual production `node_modules`).
3. **`npm ci` without `--no-audit --no-fund`** — extra registry round-trips on
   every install, twice.
4. **Build context included everything not excluded by a minimal
   `.dockerignore`** — frontend, tools, docs and backend test/scripts were
   uploaded on every build even though the Dockerfile only reads the root +
   backend manifests and `backend/src`. `COPY backend backend` in the build
   stage also dragged test/scripts/seed artifacts into the builder layer.
5. **Two separate build/push steps against legacy GCR**
   (`gcr.io/$PROJECT_ID/...`), while `deploy.sh` already uses Artifact
   Registry — two image homes, and no shared cache location.
6. **Only the API service was deployed by the pipeline.** `pms-worker` (see
   README) was a manual step, so API and worker could drift to different
   image versions.
7. **No `.gcloudignore`** — `gcloud builds submit` (the `deploy.sh` path)
   uploaded the working tree minus whatever `.gitignore` handling applied.

Already-good parts kept: multi-stage build, manifests copied before source
(dependency layer only invalidates when lockfiles change), `node:22-slim`
(Debian/glibc is the right call — `bcrypt`/`better-sqlite3` prebuilds are
glibc; Alpine would need musl builds), non-root `USER node`, deterministic
`npm ci` from the root lockfile, image tagged with `$COMMIT_SHA`.

## Changes

| File | Change | Why |
|---|---|---|
| `Dockerfile`, `deploy/cloud-run/Dockerfile` | 5 stages: `base → native-tools → deps → builder`, `native-tools → prod-deps`, `base → runtime`. Runtime copies production `node_modules` + `dist` only — no apt/purge in the final image. `npm ci` gets `--no-audit --no-fund` (deliberately **no** `--mount=type=cache`: BuildKit-only syntax that breaks classic-builder / Cloud Run source-deploy builds — hit in practice, see below; cross-build reuse comes from the registry layer cache). Builder copies only `tsconfig*.json`, `nest-cli.json`, `src/`. | One shared native-tools layer; prod deps cache independently of dev deps; ~86 MB smaller image (below). |
| `backend/Dockerfile` | Same stages (Render copy; keeps its no-`PORT`/`EXPOSE` delta). | Prevents the three copies drifting apart again. |
| `.dockerignore`, `deploy/cloud-run/Dockerfile.dockerignore` | Exclude frontend/tools/docs/scripts, backend test/scripts/skills, logs, IDE/agent dirs, all `.env*`, seed artifacts, uploads. Verified `npm ci --workspace=backend` works with only root+backend manifests present. | Context 1.51 MB → 58 KB locally; unrelated changes can't invalidate backend layers; secrets can't enter the image. |
| `.gcloudignore` (new) | Mirrors `.dockerignore` for `gcloud builds submit`. | `deploy.sh` uploads stay lean. (GitHub triggers ignore this file — see trigger note below.) |
| `.cloudbuild.yaml` | Buildx (`docker-container` driver — the default docker driver cannot export registry cache) with `--cache-from/--cache-to type=registry,ref=<image>:buildcache,mode=max` and `--push` in the build step; image moved to Artifact Registry (`${_REGION}-docker.pkg.dev/$PROJECT_ID/${_AR_REPO}/pms-api`, overridable via the existing `_IMAGE` trigger substitution); idempotent ensure-repo step; API deploy and worker deploy run in parallel (`waitFor`); worker step updates the image **only if `pms-worker` exists** and otherwise warns (never creates a service that would boot the API entrypoint). Machine type left at the Cloud Build default on purpose. | Cache persists across ephemeral workers and includes intermediate stages (`mode=max`) — this is what actually skips `npm ci` on source-only pushes. One build + one push serve both services; deploy steps only swap `--image`, preserving each service's own cpu/memory/env/secrets/command. |
| `deploy/cloud-run/cloudbuild.yaml` | Same Buildx + registry-cache build/push for the `deploy.sh` path. | Manual deploys get the same cache instead of a cold build. |

Startup/deploy behavior is unchanged: same `CMD`, same env contract,
migrations still run only where `MIGRATIONS_RUN=true` (API), worker still
only loads queue processors via `PMS_ROLE=worker`.

## Benchmark

Local measurements on the dev machine (Apple Silicon, Docker Desktop):
indicative, not a substitute for Cloud Build numbers — measure those on the
next two `qa` pushes (first = cold/cache-fill, second = cache hit) via
`gcloud builds list` / the build history UI.

| Metric | Before | After | Improvement |
|---|---|---|---|
| Docker build context (transferred) | 1.51 MB | 58 KB | −96% |
| Cold build, local (`--no-cache`, BuildKit) | 83.9 s | 68.7 s | −18% |
| Cold build, local (classic builder, serial stages) | — | 115.5 s | classic builder has no stage parallelism; works, just slower — use Buildx path in `.cloudbuild.yaml` |
| Source-only rebuild (cache hit) | n/a — Cloud Build had no cross-run cache; locally ~all layers except build script | 16.8 s (deps + prod-deps `CACHED`; only `nest build` ~15 s reruns) | npm installs skipped entirely |
| Cross-builder cache import (`mode=max`, fresh BuildKit container + exported cache) | not possible with old builder | deps + prod-deps `CACHED` (38.2 s incl. fresh builder startup on this machine) | mechanism verified = what Cloud Build now does via Artifact Registry |
| `npm ci` full / `--omit=dev` (cold) | 54.2 s / 29.9 s | ~21–24 s / ~16–19 s across runs (parallel stages under BuildKit) | `--no-audit --no-fund`; network-dependent |
| Production image size | 520 MB | 434 MB | −86 MB (−17%): no apt/purge residue in runtime |
| Image push time | TBD on Cloud Build | TBD | smaller image + single push (buildx `--push`) |
| Cloud Run startup time | TBD | TBD | smaller image pulls faster; no startup logic changed |
| Total Cloud Build duration | TBD from build history | TBD after 2nd run with cache | measure per instructions above |

Verified after the change (local): fresh-container builder reuses exported
deps/prod-deps layers; `bcrypt` native module hashes/compares correctly in
the runtime image; both `dist/main.js` and `dist/worker-main.js` boot to Nest
initialization (local smoke stops only at the expected missing-S3-config
error, no module-resolution failures); workspace symlink
`node_modules/backend` survives the `COPY --from`; no python/make/g++ in the
final image; API prefix/routes/boot logic untouched.

## One-time setup / follow-ups

1. **Artifact Registry + IAM (new prerequisite for the trigger path).** The
   trigger previously pushed to GCR. The Cloud Build service account now
   needs `roles/artifactregistry.writer` on the `pms` repository (and
   `roles/artifactregistry.admin` once, or let the ensure-repo step create
   it), plus its existing Cloud Run deploy rights. If the repo can't be
   created the build fails at the first step with a clear message. Rollback
   without code changes: override the trigger's `_IMAGE` substitution back
   to the old `gcr.io/...` ref — the cache tag derives from `_IMAGE`.
   Note the naming inconsistency predating this change: `deploy.sh`/README
   say service `pms-api`, the trigger deploys `pms-dev`. Left as-is.
2. **Cache housekeeping.** `:buildcache` is a normal tag rewritten every
   build (`mode=max`); older cache digests accumulate untagged. Add an
   Artifact Registry cleanup policy for the `pms-api` image (e.g. keep
   `:buildcache` + commit-SHA tags from the last N days) to bound storage.
3. **Trigger file filters (console config, not in YAML).** To avoid building
   on frontend/docs-only pushes, set the `qa` trigger's *Included files* to
   the backend surface — e.g. `backend/, package.json, package-lock.json,
   deploy/cloud-run/, .cloudbuild.yaml` — and leave *Ignored files* empty
   (included-files already scopes it). `.gcloudignore` only affects
   `gcloud builds submit`, not GitHub triggers.
4. **Machine type:** deliberately unchanged. The bottleneck was cache misses
   and double installs, not CPU; re-evaluate only if `nest build` (~15 s
   locally) dominates after caching is warm.
5. **Remaining image weight (optional, needs its own change):** production
   `node_modules` is 179 MB — `@aws-sdk/*`, swagger-ui-dist assets and a
   transitive `typescript` (~23 MB, pulled by `@nestjs/*` packages per the
   lockfile) dominate. `dist/*.d.ts` (~1.5 MB) and `dist/*.map` (~3.5 MB)
   could be stripped in the builder stage; maps were kept because they make
   production stack traces readable. Base image digest pinning for
   `node:22-slim` is also a possible hardening step.
6. **Not adopted:** Kaniko (upstream unmaintained/archived), `--mount`
   cache mounts / GCS-backed npm cache (BuildKit-only syntax breaks the
   classic builder and Cloud Run source-deploy paths — a real build failed
   with `the --mount option requires BuildKit` on 2026-12-15 when the
   legacy docker builder was used; the Dockerfile now avoids BuildKit-only
   syntax entirely and was re-verified with `DOCKER_BUILDKIT=0`), splitting
   the Docker context to a backend-only directory (would break the
   root-workspace lockfile flow for little gain now that the context is
   58 KB).

## Builder compatibility note

Two ways this image gets built, both must work:

- **Buildx + registry cache** (`.cloudbuild.yaml`, trigger/manual submit):
  full cross-build layer reuse. The log shows `[deps] RUN npm ci` /
  `CACHED` lines from BuildKit.
- **Classic builder** (legacy `docker build`, Cloud Run `--source` deploy,
  some Render paths): prints `Step N/26`. No `--mount`, no heredocs, no
  other BuildKit-only syntax allowed in the Dockerfile. It builds
  correctly but serially (~115 s locally) and without cross-run cache
  unless the caller passes `--cache-from` itself. If a build log shows
  `Step ...` + `build step 0 "gcr.io/cloud-builders/docker"`, it is **not**
  running the new `.cloudbuild.yaml` Buildx step — check which config /
  trigger actually submitted the build.

