// Community records live in community/<owner>/<slug>.json, with an optional <slug>.md overview.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/u;
/** Namespaces for Amble's own entries, which come from addons.json. */
export const RESERVED = new Set(["amble", "amblecode"]);

export function readCommunity(root) {
  const base = join(root, "community");
  if (!existsSync(base)) return [];
  return readdirSync(base, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((owner) =>
      readdirSync(join(base, owner.name))
        .filter((name) => name.endsWith(".json"))
        .map((name) => {
          const slug = name.slice(0, -5);
          const overview = join(base, owner.name, `${slug}.md`);
          return {
            file: `community/${owner.name}/${name}`,
            id: `${owner.name}/${slug}`,
            record: JSON.parse(readFileSync(join(base, owner.name, name), "utf8")),
            overview: existsSync(overview) ? readFileSync(overview, "utf8").replace(/\r\n/gu, "\n") : null,
          };
        }),
    )
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** What a record needs before apps can list and install it. Returns the problems. */
export function recordProblems({ id, record }, categories) {
  const problems = [];
  const check = (ok, message) => ok || problems.push(message);
  const artifact = record.artifact ?? {};
  check(ID.test(id) && record.id === id, "id must match the path community/<owner>/<slug>.json");
  check(!RESERVED.has(id.split("/")[0]), "the amble and amblecode namespaces are reserved");
  if (artifact.kind === "npm") {
    check(/^(?:@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*$/u.test(artifact.package ?? ""), "artifact.package");
    check(/^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/u.test(artifact.version ?? ""), "artifact.version");
    check(/^https:\/\//u.test(artifact.resolved ?? ""), "artifact.resolved");
    check(/^sha512-[A-Za-z0-9+/]+=*$/u.test(artifact.integrity ?? ""), "artifact.integrity");
  } else if (artifact.kind === "git") {
    check(/^https:\/\//u.test(artifact.remote ?? ""), "artifact.remote");
    check(/^[0-9a-f]{40,64}$/u.test(artifact.commit ?? ""), "artifact.commit");
  } else check(false, "artifact.kind must be npm or git");
  check(/^https:\/\//u.test(record.repository?.url ?? ""), "repository.url");
  check(Boolean(record.listing?.name), "listing.name");
  check(Boolean(record.listing?.description), "listing.description");
  const known = new Set(categories.map((entry) => entry.slug));
  check(
    Array.isArray(record.categories) &&
      record.categories.length > 0 &&
      record.categories.every((slug) => known.has(slug) && slug !== "amble"),
    "categories must name community categories from categories.json",
  );
  for (const key of ["submittedAt", "publishedAt", "reviewedAt"])
    check(!Number.isNaN(Date.parse(record[key] ?? "")), key);
  return problems.map((problem) => `${id}: ${problem}`);
}
