# Back up skill sources and local descriptions

For a private snapshot with personal skills, keep `skill-sources-and-routing.json` beside `skills-manifest.json`. Each entry pairs the registered GitHub repository, subdirectory, branch or tag, and recorded upstream revision with the actual YAML `description` and SHA-256 of the selected local `SKILL.md`. Preserve every selected description, including locally narrowed triggers. Leave `source` as `null` for a missing or unconfirmed GitHub source and report those skills by name. A recorded revision identifies the upstream baseline and may differ from the backed-up local content.

## Generate and verify

Run [the exporter](../scripts/export-skill-routes.cjs) after preparing the selected skills and before generating `SHA256SUMS`. Use the staged skill root before creating the payload archive, or use the selected local files for a metadata-only backup. The root contains one direct directory per selected skill. For a subset, stage only the selected directories. Read the existing source registry, normally `~/.agents/skill-sources.json`.

```text
node scripts/export-skill-routes.cjs --skills-root <selected-skill-root> --source-registry <skill-sources.json> --output <snapshot>/skill-sources-and-routing.json
```

The command uses Node.js and the `yaml` package (v2). If the package is already installed outside Node's module search path, pass its absolute package path with `--yaml-module`. For example, the installed `skills` CLI may already provide `skills/node_modules/yaml` under the global npm root. If the exporter cannot run, resolve the error or assemble and verify the same fields with an available YAML parser. Record missing coverage when an entry cannot be verified.

Check every selected name appears once. Compare each `description` with the parsed description from that `SKILL.md`, and verify each file hash against the staged file. Inspect the descriptions and URLs for private information and credentials before upload. Include the generated file in the private snapshot's `SHA256SUMS` and verify its bytes from the uploaded revision. Keep the manifest out of public repositories. The manifest is a metadata record and can accompany a full payload or a reinstall-only snapshot.

## Restore

Verify the snapshot checksums and review any local differences before replacing active skills. With a payload, restore the complete skill and check its `SKILL.md` hash and description against this manifest. With only metadata, recover the skill from its recorded repository, subdirectory, and revision when available, and reapply the saved description to the `description` field only. Validate the restored frontmatter. That operation restores the trigger text and may produce a different file hash when other local edits are unavailable.

Merge the confirmed source fields into the destination's source registry by skill name. Preserve newer entries and other local fields, map `revision` to `current_revision`, and recompute `skill_md_sha256` from the restored file. Leave an existing source mapping intact when the backup has `source: null`. If the original repo or revision is unavailable, report which skill still needs a source. For pre-existing snapshots without this manifest, recover descriptions from any available `SKILL.md` payload and sources from the original inventory or registry backup.
