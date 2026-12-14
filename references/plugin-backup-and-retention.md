# Plugin backup and per-computer retention

Read for skills/plugins backup, GitHub upload, restore, or cleanup. Editing this skill alone does not run a backup. The standing retention preference is **one latest verified snapshot per computer, in GitHub and locally**; it applies when a requested backup has been successfully uploaded.

## 1. Establish ownership and the backup set

- Use the computer name as a stable logical host label, sanitized to a directory slug. Store OS/version as metadata rather than as part of the identity, so an OS update does not create a new computer. Check for collisions and require an explicit alias when two computers share the label. Do not use usernames, hardware identifiers, or installation IDs.
- Bind the local registry to this host label, the exact `owner/repository`, branch, and managed local backup root. Match host ownership exactly; prefix, substring, filename age, and similar OS names are insufficient.
- Reuse the configured backup root, or create `backups/<host-slug>/` under the user's current working folder. Do not register the whole workspace, home directory, skill installation root, plugin cache, or repository root as a cleanup target.
- Keep local ownership/restore paths in a local registry outside the snapshot. Uploaded manifests contain relative paths only. Registry entries identify each managed local snapshot, host label, snapshot ID, remote path, payload hashes, verification status, and intended retention set.
- Existing `archives/skill-inventory/<host-and-os-slug>/` files and unregistered local ZIPs are legacy backups. Read their metadata and establish the exact host and scope before explicitly adopting them into the retention set. Unknown ownership stays excluded; ask for a mapping only if adopting those files is needed. Do not infer that every old ZIP in the working folder is a backup to delete.

## 2. Inventory plugins from installation evidence

Use supported plugin-management capabilities first; read local configuration/manifests when needed. Record the evidence source and distinguish:

| Kind | What the backup preserves | Restore route |
|---|---|---|
| Official/marketplace plugin | Stable plugin ID, marketplace/source, selected version or revision, enabled state, supported reinstall link | Supported plugin manager; reauthorize external services |
| User-authored local plugin | Above metadata plus selected source files, dependencies/lockfiles and necessary assets when upload is authorized | Inspect files, restore source to its documented destination, then register through the supported manager |
| Cloud/account integration | Provider/plugin ID and connection required, without account details | Reconnect through the provider's sign-in flow |
| Cached version without installation evidence | Optional count or explicitly marked `cached-only` note | Excluded from the installed/reinstall set |

An entry in the active runtime/installation registry or an explicit enabled/disabled configuration is installation evidence. A directory under `plugins/cache` alone is not. For explicit configuration, preserve disabled plugins as disabled; do not silently reinstall everything as enabled. If several cached versions exist and no active version can be established, mark the installed version `unknown` instead of selecting the newest folder. Avoid copying a complete configuration file just to preserve a few plugin flags.

Use an allowlist for plugin metadata fields: `plugin_id`, `name`, `kind`, `marketplace`, `public_source`, `version`, `revision`, `enabled`, `install_evidence`, `backup_mode`, `payload_relative_path`, `reinstall_reference`, `requires_reauthorization`, and `limitations`. Extract values explicitly. Do not dump arbitrary manifest fields, MCP environment blocks, server arguments, permissions, OAuth grants, or account/connection records. Source URLs must be public, credential-free, and have no query strings; private sources remain local unless the private backup scope explicitly includes them.

Do not execute install hooks or bundled plugin code to inventory it. Do not package managed plugin caches, authenticated app databases, `auth.json`, cookies, tokens, `.env`, raw `config.toml`, browser profiles, executable caches, or machine-specific sockets. Plugin-bundled skills remain part of their plugin's reinstall record; do not duplicate them into personal skill installs.

## 3. Build a restore-aware snapshot

Use one timestamped ID with local timezone, for example `20261211T230000+0800`, adding a suffix if it already exists. A portable layout is:

```text
backups/<host-slug>/
  latest.json
  <snapshot-id>/
    snapshot.json
    skills-manifest.json
    skill-sources-and-routing.json  # Private snapshots with personal skills
    plugins-manifest.json
    INSTALL.md
    SHA256SUMS
    payload/                 # Only when this destination may receive source files
```

`snapshot.json` identifies schema version, exact host label, snapshot ID/time/timezone, OS, requested scope, actual included items, backup modes, and completeness. `plugins-manifest.json` contains the allowlisted reinstall/payload entries. Reuse the migration checklist for personal skill payloads. Preserve local modifications and required shared references.

For personal skills in a private snapshot, follow [skill-source-and-routing.md](skill-source-and-routing.md). Generate the manifest from the same selected `SKILL.md` files used for the backup, include it in `SHA256SUMS`, and list its role and restore procedure in `INSTALL.md`. Check that its skill names, descriptions, and `SKILL.md` hashes agree with the selected files before upload.

- Check the repository's real visibility; a README saying “private” is not evidence. In a public repository, upload the sanitized inventory and reinstall instructions. Upload source payloads there only after explicit approval of the exact selected files; otherwise use a verified private destination when full backup was requested.
- A reinstall manifest is a useful plugin backup, but does not guarantee offline recovery or availability of an old marketplace release. State this in `backup_mode` and `INSTALL.md`. If full/offline recovery was requested and the manager cannot export a package, the run is incomplete; keep old backups and report the missing capability.
- Local custom plugins require an authorized source payload or an equally complete approved restoration source. Omitting an in-scope custom plugin does not count as a completed backup.
- Inspect selected files and archive entries before upload, scan for credentials, and verify relative paths cannot escape the snapshot. Strip local absolute paths and unrelated account/project information. A private repository still does not receive credentials.
- Hash every content file inside `<snapshot-id>/` with SHA-256, including restoration instructions. Put the exact content hashes in that directory's `SHA256SUMS`, excluding `SHA256SUMS` itself. The parent-level `latest.json` is outside this checksum set: it records the checksum file's digest and identifies this snapshot's complete scope and backup modes. Neither file hashes the other in a cycle.

## 4. Publish, verify, then rotate

This sequence is required because the operation removes the previous recovery point:

1. Capture the current remote head and existing host pointer. Build the complete local candidate, validate its payloads/manifests/hashes, and record the exact old-snapshot candidates for this host. Compare scope and backup modes before changing the pointer: if the candidate omits previously backed-up items or replaces source payloads with reinstall-only records, it is a supplemental snapshot until the user explicitly accepts the reduced recovery coverage. Finish a candidate even if no old backups exist.
2. Upload the new snapshot using authenticated GitHub tools or Git. For complete replacements, also upload the host's `latest.json`; for supplemental snapshots, leave the broader latest pointer unchanged and record the supplemental snapshot's exact restore path in the result. Never put credentials in URLs/logs. Use Git blobs/Git LFS/a suitable private release asset where file size requires it; do not silently omit large payloads. Preserve all old backups at this stage.
3. Read back the committed remote files from the exact uploaded revision. Verify host/snapshot identity, included scope, file set and SHA-256 content hashes. For a complete replacement verify the pointer's checksum digest; for a supplemental snapshot verify that the broader latest pointer is unchanged, verify the supplemental checksum file directly, and finish with no cleanup. For binary assets, actually retrieve and hash the uploaded object through a supported authenticated channel; an HTTP success or a browser page alone is insufficient. Verify the local snapshot too. Failure or unavailable verification stops here, with no cleanup.
4. Recheck the branch head and host pointer before deleting anything. If either changed since verification, stop cleanup and reconcile; another machine/run may have uploaded a newer backup. Never overwrite that newer pointer. Use an expected-parent commit or a normal fast-forward Git push so concurrent changes cannot be lost.
5. Delete older remote snapshots only from this host's precomputed, ownership-verified retention set, in a follow-up commit that preserves the new snapshot and all other hosts. For APIs, use current blob SHAs or an expected-head update; for Git use a normal fast-forward push. Read back the resulting tree and pointer to verify the old paths are gone and the latest backup remains intact. Never force-push or rewrite history. “Delete” means removal from the current branch tree; earlier Git commits may still contain them.
6. Only after remote verification and successful remote cleanup, recheck that the remote pointer still identifies the verified candidate. If a concurrent update invalidates this check, stop and reconcile before any local deletion. Then remove this host's older registered local snapshots. Resolve every absolute deletion path immediately before the operation; it must be a strict child of the approved local backup root, have matching host ownership, and differ from the current snapshot. Reject symlinks/junctions or path traversal that could redirect deletion; check every recursive target remains inside that root. Use one shell end-to-end on Windows, with native literal-path operations. Never delete the root, active installations, working downloads, the current snapshot, or another host's content.
7. Verify local removals and the retained snapshot, then update the local registry. Upload/verification failure deletes nothing. Remote cleanup failure leaves local old backups intact; local cleanup failure is reported separately and may be retried against the same verified ownership set.

Retention covers registered backup snapshots, not every rollback archive made while editing a skill. Adopt a specific older rollback archive only when its ownership and role are confirmed. A second run for the same already-verified snapshot is idempotent: do not delete or replace the current snapshot as though it were old. A run with reduced scope must not prune a broader older recovery point; retain it unless the user explicitly accepts dropping the omitted items.

## 5. Restore and report

Read `latest.json`, verify the referenced manifest/checksum, compare destinations, and back up overwritten local files. If the user selected a supplemental snapshot, use its reported exact path and checksum; keep the broader snapshot available for omitted items and explain which snapshot supplies each requested item. Restore personal skill payloads and custom plugin sources with their dependencies. Reinstall official plugins with the supported manager at the recorded version if available, preserve enabled/disabled choices, and reconnect cloud services through normal sign-in. Never overwrite a live plugin cache to simulate installation. Report missing versions, unavailable plugins and manual authorization steps.

If the snapshot has `skill-sources-and-routing.json`, use [the source and routing restore procedure](skill-source-and-routing.md#restore) to verify the descriptions and restore the source mappings. Older snapshots without this file retain the restore procedures for their payloads and original manifests.

Report the snapshot ID/repository/revision, backed-up skills and plugins, payload versus reinstall-only coverage, verification evidence, exact remote/local snapshots removed, the retained latest copy, and any failures. Do not claim an upload, cleanup, or restoration succeeded unless its result was checked.
