/**
 * Parses pasted text or a CSV file of reels. One reel per line:
 *   link[, variant][, title]
 * Comma or tab separated. "variant" may be "Any"/blank, "Nova Guitar",
 * "Nova · Guitar", "Nova - Guitar", or just "Guitar" when unique.
 * A first line without a link is treated as a header and skipped.
 */

export type VariantRef = { id: number; name: string; modelName: string };
export type ParsedReel = { referenceLink: string; variantId: number | null; title: string | null };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function splitLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === "," || c === "\t") {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

export function looksLikeLink(s: string) {
  return /^https?:\/\/\S+$/i.test(s.trim());
}

/**
 * The same reel can be pasted with different spellings of its link
 * (http/https, www, tracking query, trailing slash). This key matches them.
 */
export function linkKey(link: string): string {
  const s = link.trim();
  try {
    const u = new URL(s);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    // Instagram serves one post under /reel/, /reels/, /p/ and /tv/: the code identifies it.
    const ig = host.endsWith("instagram.com") && u.pathname.match(/^\/(?:[^/]+\/)?(?:reels?|p|tv)\/([^/]+)/);
    if (ig) return `instagram:${ig[1]}`;
    return `${host}${u.pathname.replace(/\/+$/, "")}`;
  } catch {
    return s.toLowerCase();
  }
}

export function resolveVariant(raw: string, variants: VariantRef[]): number | null | undefined {
  const key = norm(raw);
  if (key === "" || key === "any" || key === "nonspecified" || key === "notspecified") return null;
  const full = variants.filter((v) => norm(v.modelName + v.name) === key);
  if (full.length === 1) return full[0].id;
  const short = variants.filter((v) => norm(v.name) === key);
  if (short.length === 1) return short[0].id;
  // A model name alone works when that model has a single variant.
  const byModel = variants.filter((v) => norm(v.modelName) === key);
  if (byModel.length === 1) return byModel[0].id;
  return undefined;
}

export function parseReelImport(
  text: string,
  variants: VariantRef[],
): { reels: ParsedReel[]; errors: string[] } {
  const lines = text.split(/\r?\n/);
  const reels: ParsedReel[] = [];
  const errors: string[] = [];
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    const [link = "", variant = "", ...rest] = splitLine(line);
    if (!looksLikeLink(link)) {
      if (i === 0) return; // header row
      errors.push(`Line ${i + 1}: "${link.slice(0, 40)}" is not a link starting with http.`);
      return;
    }
    const variantId = resolveVariant(variant, variants);
    if (variantId === undefined) {
      errors.push(`Line ${i + 1}: no variant called "${variant}". Use "Any" or a name like "Nova Guitar".`);
      return;
    }
    const title = rest.join(", ").trim();
    reels.push({ referenceLink: link.trim(), variantId, title: title || null });
  });
  return { reels, errors };
}
