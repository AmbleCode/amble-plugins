// Reads what a submitter typed. Adapted from getpaseo/plugins (MIT), see THIRD_PARTY_NOTICES.md.

/** A problem the submitter can fix by editing their issue. */
export class AuthorError extends Error {}

const NPM = /^((?:@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*)(?:@([^\s/:@]+))?$/u;
const NAME = "[A-Za-z0-9_.-]+";

function invalid(why) {
  return new AuthorError(`The Source field is invalid: ${why}`);
}

export function isPluginPath(path) {
  if (!path || /^[\\/]|^[A-Za-z]:|:/u.test(path)) return false;
  return path.split(/[\\/]/u).every((part) => part !== "" && part !== "." && part !== "..");
}

/**
 * A GitHub repository or folder URL, an npm package page or name, or a `git:`, `github:` or `npm:`
 * source. Intake keeps the submitted revision; it does not choose a release.
 */
export function parseSource(input) {
  let text = input.trim();
  let ref;
  let pluginPath;
  const hash = text.indexOf("#");
  if (hash !== -1) {
    ref = text.slice(hash + 1);
    text = text.slice(0, hash);
    if (!ref) throw invalid("the Git reference after # is empty.");
  }
  const page = /^https:\/\/(?:www\.)?npmjs\.com\/package\/((?:@[^/]+\/)?[^/]+)(?:\/v\/([^/]+))?\/?$/u.exec(text);
  if (page) text = `npm:${page[1]}${page[2] ? `@${page[2]}` : ""}`;

  const tree = new RegExp(`^https://github\\.com/(${NAME}/${NAME})/tree/([^/]+)(?:/(.*?))?/?$`, "u").exec(text);
  if (tree) {
    if (ref) throw invalid("supply one Git reference.");
    ref = tree[2];
    pluginPath = tree[3] || undefined;
    text = `https://github.com/${tree[1]}`;
  }
  if (ref && (/[\s\x00-\x1f?#]/u.test(ref) || ref.startsWith("-") || ref.includes("..")))
    throw invalid("that is not a Git reference.");

  const prefix = /^(npm:|github:|git:(?!\/\/))/u.exec(text)?.[0] ?? "";
  let rest = text.slice(prefix.length);
  // `owner/repo:path/to/plugin`
  const folder = /^(.*[^/:]\/[^:]+):([^:]+)$/u.exec(rest);
  if (folder && prefix !== "npm:") {
    rest = folder[1];
    pluginPath = folder[2];
  }
  if (pluginPath && !isPluginPath(pluginPath)) throw invalid("the plugin folder must stay inside the repository.");

  const github = new RegExp(`^(?:(?:https://)?github\\.com/|git@github\\.com:)(${NAME})/(${NAME}?)(?:\\.git)?/?$`, "u").exec(rest)
    ?? (prefix === "git:" || prefix === "github:" || pluginPath
      ? new RegExp(`^(${NAME})/(${NAME}?)(?:\\.git)?$`, "u").exec(rest)
      : null);
  if (github && prefix !== "npm:") {
    return {
      kind: "git",
      source: `https://github.com/${github[1]}/${github[2]}`,
      ...(ref ? { ref } : {}),
      ...(pluginPath ? { pluginPath } : {}),
    };
  }

  // Without a prefix, `name/name` is a registry ID, not a package.
  const npm = NPM.exec(rest);
  if (npm && (prefix === "npm:" || prefix === "")) {
    if (ref) throw invalid("use @version for an npm package.");
    return { kind: "npm", package: npm[1], ...(npm[2] ? { version: npm[2] } : {}) };
  }
  throw invalid("paste a public GitHub repository URL or an npm package. Plugin IDs and local folders cannot be submitted.");
}

function sections(body) {
  const found = new Map();
  let current = null;
  for (const line of body.split(/\r?\n/u)) {
    const heading = /^(?:###\s+(.+)|([A-Za-z ]+):)\s*$/u.exec(line);
    if (heading) {
      current = (heading[1] ?? heading[2]).trim().toLowerCase();
      found.set(current, "");
    } else if (current) found.set(current, `${found.get(current)}${line}\n`);
  }
  return found;
}

export function isSubmissionIssue(body) {
  return /^(?:###\s+Source\s*|Source:)\s*$/imu.test(body ?? "");
}

/** The body GitHub renders from .github/ISSUE_TEMPLATE/submit-plugin.yml. */
export function parseSubmissionIssue(body, categories) {
  const found = sections(body);
  const text = (name) => {
    const value = found.get(name)?.trim() ?? "";
    return value === "_No response_" ? "" : value;
  };
  const source = text("source");
  if (!source) throw new AuthorError("The issue has no plugin source. Fill in Source with the public npm package or GitHub repository URL.");
  const token =
    /^\[[^\]]+\]\(\s*<?([^\s)>]+)/u.exec(source)?.[1] ?? /^[<`]?([^\s`<>]+)/u.exec(source)?.[1] ?? "";
  const slugs = new Map(categories.map((entry) => [entry.label.toLowerCase(), entry.slug]));
  const checked = [...text("categories").matchAll(/^- \[[xX]\] (.+)$/gmu)]
    .map((match) => slugs.get(match[1].trim().toLowerCase()))
    .filter(Boolean);
  return { source: parseSource(token), categories: checked };
}
