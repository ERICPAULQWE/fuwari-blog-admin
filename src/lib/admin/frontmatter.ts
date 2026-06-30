export type PostFrontmatter = Record<string, unknown>;

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
const INLINE_ARRAY_FIELDS = new Set(["tags"]);
const ALWAYS_QUOTED_FIELDS = new Set([
	"category",
	"licenseName",
	"sourceLink",
	"password",
	"passwordHint",
	"alias",
]);

function parseScalar(value: string): unknown {
	const trimmed = value.trim();
	if (trimmed === "true") return true;
	if (trimmed === "false") return false;
	if (trimmed === "null") return null;
	if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
	if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
		return trimmed
			.slice(1, -1)
			.split(",")
			.map((item) => item.trim().replace(/^["']|["']$/g, ""))
			.filter(Boolean);
	}
	return trimmed.replace(/^["']|["']$/g, "");
}

export function parseMarkdownFile(markdown: string): {
	frontmatter: PostFrontmatter;
	body: string;
} {
	const match = markdown.match(FRONTMATTER_RE);
	if (!match) {
		return { frontmatter: {}, body: markdown };
	}

	const frontmatter: PostFrontmatter = {};
	const lines = match[1].split(/\r?\n/);

	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index];
		if (!line || line.trim().startsWith("#")) continue;

		const pair = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
		if (!pair) continue;

		const [, key, rawValue] = pair;
		if (rawValue === "") {
			const list: string[] = [];
			while (lines[index + 1]?.match(/^\s*-\s+/)) {
				index += 1;
				list.push(lines[index].replace(/^\s*-\s+/, "").trim());
			}
			frontmatter[key] = list;
			continue;
		}

		frontmatter[key] = parseScalar(rawValue);
	}

	return {
		frontmatter,
		body: markdown.slice(match[0].length),
	};
}

function quoteString(value: string): string {
	if (!value) return '""';
	if (/^[A-Za-z0-9_./:@%+-]+$/.test(value)) return value;
	return JSON.stringify(value);
}

function yamlString(key: string, value: unknown): string {
	const text = String(value ?? "");
	if (ALWAYS_QUOTED_FIELDS.has(key)) {
		return JSON.stringify(text);
	}
	return quoteString(text);
}

function yamlValue(key: string, value: unknown): string[] {
	if (Array.isArray(value)) {
		if (value.length === 0) return ["[]"];
		const items = value.map((item) =>
			INLINE_ARRAY_FIELDS.has(key) ? String(item ?? "") : quoteString(String(item ?? "")),
		);
		return [`[${items.join(", ")}]`];
	}
	if (typeof value === "boolean" || typeof value === "number") {
		return [String(value)];
	}
	if (value === null) {
		return ["null"];
	}
	return [yamlString(key, value)];
}

const FIELD_ORDER = [
	"title",
	"published",
	"updated",
	"draft",
	"description",
	"image",
	"tags",
	"category",
	"lang",
	"pinned",
	"comment",
	"priority",
	"author",
	"sourceLink",
	"licenseName",
	"licenseUrl",
	"encrypted",
	"password",
	"passwordHint",
	"hideHomeContent",
	"alias",
	"permalink",
];

export function stringifyMarkdownFile(
	frontmatter: PostFrontmatter,
	body: string,
): string {
	const keys = [
		...FIELD_ORDER.filter((key) => frontmatter[key] !== undefined),
		...Object.keys(frontmatter).filter((key) => !FIELD_ORDER.includes(key)),
	];

	const yaml = keys.flatMap((key) => {
		const lines = yamlValue(key, frontmatter[key]);
		if (lines.length === 1) return [`${key}: ${lines[0]}`];
		return [`${key}:`, ...lines.slice(1)];
	});

	return `---\n${yaml.join("\n")}\n---\n\n${body.trimStart()}`;
}
