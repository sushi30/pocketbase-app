# Little list — PocketBase template experiment

A small todo app exploring how much of a UI can come from PocketBase collection metadata. Requires Go 1.27.2 (the Go toolchain can download it automatically).

```sh
npm install
npm run build
go run . serve --http=0.0.0.0:8090
```

Open http://127.0.0.1:8090 (publish port 8090 when running in a sandbox). For frontend development, run `npm run dev` alongside the Go server; Vite proxies `/api` to port 8090. The migration creates the collection on first run. Add, edit, complete and delete tasks; “Clear completed” exercises a custom action. Data lives in `pb_data/`. This is a local, single-user demo: collection rules and the custom action are public. Add authentication, ownership rules, and equivalent authorization inside every custom action before exposing it.

## Create a project from this template

Clone the template and run the creation script with a **new, nonexistent** destination directory:

```sh
git clone https://github.com/sushi30/pocketbase-app.git pocketbase-template
./pocketbase-template/scripts/create-project.sh my-app
cd my-app
git commit -m "Start app from PocketBase template"
npm install
npm run build
go run . serve --http=127.0.0.1:8090
```

Open http://127.0.0.1:8090. The script copies tracked files from the template's committed `HEAD`, initializes a separate Git repository on `main`, and stages the files. It does not copy local changes, database contents, dependencies, build output, Git history, or a remote. Commit after configuring your Git identity, then add a remote for the new project when ready. To use a different template version, check it out in `pocketbase-template` before running the script.

The result is a working todo example to adapt, rather than a fully generic application generator:

1. Replace or extend the collection migration in `migrations/`. For a database that has already run a migration, add a new migration instead of editing its history. For a fresh project you can start with an empty `pb_data/` directory.
2. Adapt the metadata endpoint and custom actions in `main.go`; regenerate Swagger with `go generate ./...` after changing annotations.
3. Adapt the collection name, field presentation overrides, form and list in `src/main.tsx`. The UI is currently tied to todos, and supports only the field types described below.
4. Add authentication, ownership rules, and authorization for custom actions before exposing the app. The example is public by default.
5. Update the application name, Go module, package metadata, and deployment settings for your project.

## What the experiment found

Intent2's `cmd/pbmodels` bootstraps a temporary migrated database to generate Go record proxies. `cmd/pbopenapi` derives CRUD contracts from those collections, merges a handwritten custom OpenAPI document, and generates Go and TypeScript types. Its frontend metadata script already extracts collection metadata from that contract. The remaining duplication is the separately maintained action contract and handler.

Here the migration is the source of truth. `/api/ui/todos` publishes its non-system fields to a generic React form and list. The form handles text, select, date, boolean, number, email and URL basics; page overrides control labels, a textarea and visibility. PocketBase validates the actual writes. This is a small proof of concept, not a complete field renderer: relations, files, rich text, multiple selects, nested JSON, pagination beyond 200 records, accessibility refinements and richer validation need explicit support. Only publish fields deliberately intended for the current user; hiding a control is not access control. A production template should use an allowlist and enforce collection rules independently.

## Custom actions and Swagger

Chi is mounted at `/api/actions/*` inside the PocketBase server; the example registers POST actions there. When adding another HTTP method, mount that method on the PocketBase router as well. Swaggo reads the comments and Go response types in `main.go` and generates `docs/swagger.json`. Run `go generate ./...` after changing annotations; the generated Swagger 2.0 document is embedded and served at `/api/actions-openapi.json`. The method and path in the annotation must be kept in sync with Chi registration. This document describes the custom action only; it is not yet merged with a generated PocketBase CRUD contract or used to generate a frontend client.

PocketBase's authenticated record is passed through the request context, but this demo does not require authentication or use it for authorization. Real applications must bind appropriate PocketBase authentication middleware and check ownership/permissions in every action. Native collection rules do not automatically apply to Chi handlers.

## Homelab deployment preparation

The Dockerfile builds the React frontend and Go server into a non-root image with persistent PocketBase data at `/pb_data`. `komodo/compose.yaml` follows intent2's Traefik network and `edge` entrypoint conventions. Configure a Komodo build from this repository and a stack using `komodo/compose.yaml`; set `TODO_IMAGE` to the built image, `TODO_HOST` to the chosen hostname, and optionally `TRAEFIK_NETWORK` (defaults to `edge-apps`). The external network and DNS/Traefik entrypoint must already exist. The Compose volume holds the database and must be backed up.

Configure a remote for your new project and a Komodo build/stack after choosing its repository and hostname. **Do not expose this demo on a public or untrusted network as-is:** all todo records and the destructive custom action are public, and the PocketBase dashboard needs its own superuser setup. Add authentication and owner-scoped rules and action authorization before deployment. The Compose file does not configure an authentication middleware or TLS itself; it relies on the existing edge proxy configuration.
