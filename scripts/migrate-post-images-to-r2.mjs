#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const IMAGE_EXTENSIONS = new Set([".avif", ".gif", ".jpeg", ".jpg", ".png", ".webp"]);
const POSTS_DIR = path.resolve(process.cwd(), "src", "content", "posts");
const OUT_DIR = path.resolve(process.cwd(), ".image-migration");
const MAP_FILE = path.join(OUT_DIR, "r2-post-image-map.json");

await loadDotenvLocal();

const args = new Set(process.argv.slice(2));
const shouldUpload = args.has("--upload");
const shouldRewrite = args.has("--rewrite");
const shouldDryRun = args.has("--dry-run") || (!shouldUpload && !shouldRewrite);

const uploadEndpoint = process.env.R2_UPLOAD_ENDPOINT;
const uploadToken = process.env.R2_UPLOAD_TOKEN;
const publicBaseUrl = process.env.R2_PUBLIC_BASE_URL?.replace(/\/+$/, "");
const keyPrefix = process.env.R2_IMAGE_KEY_PREFIX || "blog";

if (shouldUpload && (!uploadEndpoint || !uploadToken || !publicBaseUrl)) {
	fail("Missing R2_UPLOAD_ENDPOINT, R2_UPLOAD_TOKEN, or R2_PUBLIC_BASE_URL.");
}

if (shouldRewrite && !(await exists(MAP_FILE))) {
	fail(`Missing migration map: ${path.relative(process.cwd(), MAP_FILE)}. Run with --upload first.`);
}

const markdownFiles = await walk(POSTS_DIR, (file) => /\.(md|mdx)$/i.test(file));
const existingMap = await readJsonMap(MAP_FILE);
const found = [];
const missing = [];
const skippedRemote = [];
const plannedByKey = new Map();

for (const markdownFile of markdownFiles) {
	const source = await fs.readFile(markdownFile, "utf8");
	const refs = collectImageRefs(source);

	for (const ref of refs) {
		if (isRemoteOrDataUrl(ref.target) || ref.target.startsWith("/")) {
			skippedRemote.push({ markdownFile, raw: ref.raw, target: ref.target });
			continue;
		}

		const resolved = await resolveImageFile(markdownFile, ref.target);
		if (!resolved) {
			missing.push({ markdownFile, raw: ref.raw, target: ref.target });
			continue;
		}

		const localKey = toPosix(path.relative(process.cwd(), resolved));
		const hash = await sha256File(resolved);
		const stat = await fs.stat(resolved);
		const uploadPrefix = makeUploadPrefix(markdownFile);
		const r2Key = makeR2Key(uploadPrefix, resolved, hash);
		const url = `${publicBaseUrl ?? "https://img.example.com"}/${r2Key.split("/").map(encodeURIComponent).join("/")}`;
		const entry = {
			localPath: localKey,
			sha256: hash,
			size: stat.size,
			r2Key,
			url,
			uploadedAt: existingMap[localKey]?.uploadedAt,
		};

		found.push({ markdownFile, ref, resolved, entry });
		plannedByKey.set(`${localKey}:${hash}`, entry);
	}
}

let nextMap = { ...existingMap };

if (shouldUpload) {
	await fs.mkdir(OUT_DIR, { recursive: true });

	const uploadEntries = [...plannedByKey.values()];
	const uploadProgress = createProgress("Upload", uploadEntries.length);
	let uploadedCount = 0;
	let skippedExistingCount = 0;

	for (const entry of uploadEntries) {
		const current = existingMap[entry.localPath];
		if (current?.sha256 === entry.sha256 && current.url) {
			nextMap[entry.localPath] = current;
			skippedExistingCount += 1;
			uploadProgress.tick(`skipped ${toPosix(entry.localPath)}`);
			continue;
		}

		const uploaded = await uploadImage(entry.localPath, entry.r2Key);
		nextMap[entry.localPath] = {
			...entry,
			url: uploaded.url || entry.url,
			r2Key: uploaded.key || entry.r2Key,
			uploadedAt: new Date().toISOString(),
		};
		uploadedCount += 1;
		uploadProgress.tick(`uploaded ${toPosix(entry.localPath)}`);
	}

	uploadProgress.done(`Upload complete: ${uploadedCount} uploaded, ${skippedExistingCount} skipped`);
	await fs.writeFile(MAP_FILE, `${JSON.stringify(sortObject(nextMap), null, 2)}\n`, "utf8");
}

if (shouldRewrite) {
	nextMap = await readJsonMap(MAP_FILE);
	const touched = new Set();
	const rewriteProgress = createProgress("Rewrite", markdownFiles.length);

	for (const markdownFile of markdownFiles) {
		const source = await fs.readFile(markdownFile, "utf8");
		const rewritten = await rewriteMarkdown(markdownFile, source, nextMap);
		if (rewritten !== source) {
			await fs.writeFile(markdownFile, rewritten, "utf8");
			touched.add(markdownFile);
		}
		rewriteProgress.tick(toPosix(path.relative(process.cwd(), markdownFile)));
	}

	rewriteProgress.done(`Rewrite complete: ${touched.size} markdown files changed`);
}

printSummary();

async function walk(dir, predicate) {
	const entries = await fs.readdir(dir, { withFileTypes: true });
	const files = [];

	for (const entry of entries) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) files.push(...await walk(full, predicate));
		else if (entry.isFile() && predicate(full)) files.push(full);
	}

	return files;
}

function collectImageRefs(markdown) {
	const refs = [];
	let inFence = false;
	let offset = 0;

	for (const line of markdown.split(/(\r?\n)/)) {
		if (line === "\n" || line === "\r\n") {
			offset += line.length;
			continue;
		}

		if (/^\s*(```|~~~)/.test(line)) {
			inFence = !inFence;
			offset += line.length;
			continue;
		}

		if (!inFence) {
			collectMarkdownRefs(line, offset, refs);
			collectHtmlImageRefs(line, offset, refs);
			collectFrontmatterImageRef(line, offset, refs);
		}

		offset += line.length;
	}

	return refs.sort((a, b) => a.start - b.start);
}

function collectMarkdownRefs(line, offset, refs) {
	const regex = /!\[([^\]\n]*)\]\(([^)\n]+?)\)/g;
	let match;

	while ((match = regex.exec(line)) !== null) {
		if (isInsideInlineCode(line, match.index)) continue;

		const parsed = splitTargetAndWidth(stripAngleBrackets(match[2].trim()));
		refs.push({
			kind: "markdown",
			raw: match[0],
			start: offset + match.index,
			end: offset + match.index + match[0].length,
			target: parsed.target,
			width: parsed.width,
			alt: match[1],
		});
	}
}

function collectHtmlImageRefs(line, offset, refs) {
	const regex = /<img\b[^>]*\bsrc=(["'])(.*?)\1[^>]*>/gi;
	let match;

	while ((match = regex.exec(line)) !== null) {
		if (isInsideInlineCode(line, match.index)) continue;

		refs.push({
			kind: "html",
			raw: match[0],
			start: offset + match.index,
			end: offset + match.index + match[0].length,
			target: match[2],
		});
	}
}

function collectFrontmatterImageRef(line, offset, refs) {
	const match = line.match(/^image:\s*(.*?)\s*$/);
	if (!match) return;
	const target = stripWrappingQuotes(match[1].trim());
	if (!target) return;

	refs.push({
		kind: "frontmatter",
		raw: line,
		start: offset,
		end: offset + line.length,
		target,
	});
}

function splitTargetAndWidth(value) {
	const trimmed = value.trim();
	const match = trimmed.match(/^(.*)\|(\d{1,4})$/);
	if (!match) return { target: trimmed };
	return { target: match[1].trim(), width: match[2] };
}

function stripAngleBrackets(value) {
	return value.startsWith("<") && value.endsWith(">") ? value.slice(1, -1) : value;
}

function stripWrappingQuotes(value) {
	if (
		(value.startsWith('"') && value.endsWith('"')) ||
		(value.startsWith("'") && value.endsWith("'"))
	) {
		return value.slice(1, -1);
	}

	return value;
}

function isInsideInlineCode(line, index) {
	const before = line.slice(0, index);
	const ticks = before.match(/(?<!\\)`/g);
	return Boolean(ticks && ticks.length % 2 === 1);
}

async function resolveImageFile(markdownFile, target) {
	const cleanTarget = decodeURIComponent(target).replace(/\\/g, "/").replace(/^\/+/, "");
	if (!cleanTarget || cleanTarget.split("/").some((part) => part === "..")) return null;

	const candidate = path.resolve(path.dirname(markdownFile), cleanTarget);
	if (!isInside(candidate, POSTS_DIR)) return null;
	if (!IMAGE_EXTENSIONS.has(path.extname(candidate).toLowerCase())) return null;

	return (await exists(candidate)) ? candidate : null;
}

function makeUploadPrefix(markdownFile) {
	const relative = toPosix(path.relative(POSTS_DIR, markdownFile)).replace(/\.(md|mdx)$/i, "");
	return `${normalizeKeyPart(keyPrefix, "blog")}/posts/${slugPath(relative)}`;
}

function makeR2Key(prefix, filePath, hash) {
	const parsed = path.parse(filePath);
	const basename = slugPath(parsed.name).replaceAll("/", "-") || "image";
	return `${prefix}/${basename}-${hash.slice(0, 12)}${parsed.ext.toLowerCase()}`;
}

function normalizeKeyPart(value, fallback) {
	return (
		toPosix(value)
			.split("/")
			.map((part) => part.trim().replace(/\s+/g, "-").replace(/[^A-Za-z0-9._-]/g, "-"))
			.filter(Boolean)
			.join("/") || fallback
	);
}

function slugPath(value) {
	return toPosix(value)
		.split("/")
		.map((part) => part.trim().replace(/\s+/g, "-").replace(/[?#%&{}<>*:$!'"]/g, ""))
		.filter(Boolean)
		.join("/");
}

async function rewriteMarkdown(markdownFile, source, map) {
	const refs = collectImageRefs(source);
	let output = source;

	for (const ref of refs.reverse()) {
		if (isRemoteOrDataUrl(ref.target) || ref.target.startsWith("/")) continue;
		const resolved = await resolveImageFile(markdownFile, ref.target);
		if (!resolved) continue;

		const localPath = toPosix(path.relative(process.cwd(), resolved));
		const entry = map[localPath];
		if (!entry?.url) continue;

		let replacement = "";
		if (ref.kind === "frontmatter") {
			replacement = `image: ${entry.url}`;
		} else if (ref.kind === "html") {
			replacement = ref.raw.replace(ref.target, entry.url);
		} else {
			replacement = ref.width
				? `![${ref.alt || ""} w-${ref.width}%](${entry.url})`
				: `![${ref.alt || ""}](${entry.url})`;
		}

		output = `${output.slice(0, ref.start)}${replacement}${output.slice(ref.end)}`;
	}

	return output;
}

async function uploadImage(localPath, key) {
	const absolutePath = path.resolve(process.cwd(), localPath);
	const bytes = await fs.readFile(absolutePath);
	const form = new FormData();
	form.set("file", new Blob([bytes], { type: mimeFromExt(path.extname(localPath)) }), path.basename(localPath));
	form.set("key", key);

	const response = await fetch(uploadEndpoint, {
		method: "POST",
		headers: { Authorization: `Bearer ${uploadToken}` },
		body: form,
	});

	if (!response.ok) {
		const body = await response.text();
		throw new Error(`Upload failed for ${localPath}: ${response.status} ${body}`);
	}

	return response.json();
}

function mimeFromExt(ext) {
	switch (ext.toLowerCase()) {
		case ".avif": return "image/avif";
		case ".gif": return "image/gif";
		case ".jpeg":
		case ".jpg": return "image/jpeg";
		case ".png": return "image/png";
		case ".webp": return "image/webp";
		default: return "application/octet-stream";
	}
}

async function sha256File(filePath) {
	const buffer = await fs.readFile(filePath);
	return crypto.createHash("sha256").update(buffer).digest("hex");
}

function isRemoteOrDataUrl(value) {
	return /^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(value) || value.startsWith("data:");
}

function isInside(filePath, root) {
	const relative = path.relative(root, filePath);
	return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

async function exists(filePath) {
	try {
		await fs.access(filePath);
		return true;
	} catch {
		return false;
	}
}

async function readJsonMap(filePath) {
	if (!(await exists(filePath))) return {};
	return JSON.parse(await fs.readFile(filePath, "utf8"));
}

function sortObject(input) {
	return Object.fromEntries(Object.entries(input).sort(([a], [b]) => a.localeCompare(b)));
}

function toPosix(value) {
	return value.replace(/\\/g, "/");
}

function createProgress(label, total) {
	let current = 0;
	const isInteractive = Boolean(process.stdout.isTTY);
	const width = 28;

	const render = (message = "") => {
		if (!isInteractive) return;

		const ratio = total > 0 ? current / total : 1;
		const filled = Math.round(ratio * width);
		const bar = `${"#".repeat(filled)}${"-".repeat(width - filled)}`;
		const percent = String(Math.round(ratio * 100)).padStart(3, " ");
		const suffix = message ? ` ${truncateMiddle(message, 56)}` : "";
		process.stdout.write(`\r${label} [${bar}] ${current}/${total} ${percent}%${suffix}`);
	};

	render();

	return {
		tick(message) {
			current += 1;
			if (isInteractive) {
				render(message);
			} else if (total === 0 || current === total || current % 25 === 0) {
				console.log(`${label}: ${current}/${total}${message ? ` ${message}` : ""}`);
			}
		},
		done(message) {
			current = total;
			render();
			if (isInteractive) process.stdout.write("\n");
			console.log(message);
		},
	};
}

function truncateMiddle(value, maxLength) {
	const text = String(value);
	if (text.length <= maxLength) return text;

	const keep = Math.max(4, Math.floor((maxLength - 3) / 2));
	return `${text.slice(0, keep)}...${text.slice(-keep)}`;
}

function printSummary() {
	console.log(`Mode: ${shouldDryRun ? "dry-run" : [shouldUpload && "upload", shouldRewrite && "rewrite"].filter(Boolean).join("+")}`);
	console.log(`Markdown files: ${markdownFiles.length}`);
	console.log(`Local image refs resolved: ${found.length}`);
	console.log(`Unique local images planned: ${plannedByKey.size}`);
	console.log(`Remote/root/data image refs skipped: ${skippedRemote.length}`);
	console.log(`Missing image refs: ${missing.length}`);

	if (missing.length) {
		console.log("\nMissing image refs:");
		for (const item of missing.slice(0, 30)) {
			console.log(`- ${toPosix(path.relative(process.cwd(), item.markdownFile))}: ${item.raw}`);
		}
		if (missing.length > 30) console.log(`...and ${missing.length - 30} more`);
	}

	if (shouldDryRun) {
		console.log("\nDry run only. Add --upload to upload images, then --rewrite to update Markdown.");
	}
}

function fail(message) {
	console.error(message);
	process.exit(1);
}

async function loadDotenvLocal() {
	for (const name of [".env.local", ".env"]) {
		const envFile = path.resolve(process.cwd(), name);
		if (!(await exists(envFile))) continue;

		const content = await fs.readFile(envFile, "utf8");
		for (const line of content.split(/\r?\n/)) {
			const trimmed = line.trim();
			if (!trimmed || trimmed.startsWith("#")) continue;

			const index = trimmed.indexOf("=");
			if (index === -1) continue;

			const key = trimmed.slice(0, index).trim();
			const rawValue = trimmed.slice(index + 1).trim();
			if (!key || process.env[key] !== undefined) continue;

			process.env[key] = unquoteEnvValue(rawValue);
		}
	}
}

function unquoteEnvValue(value) {
	if (
		(value.startsWith('"') && value.endsWith('"')) ||
		(value.startsWith("'") && value.endsWith("'"))
	) {
		return value.slice(1, -1);
	}

	return value;
}
