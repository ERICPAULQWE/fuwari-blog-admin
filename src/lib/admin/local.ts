import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { POSTS_ROOT, SPEC_ROOT } from "./config";
import { parseMarkdownFile, stringifyMarkdownFile } from "./frontmatter";
import type { AdminPost, TreeItem } from "./github";
import { deleteImagesFromR2, extractR2KeysFromContent } from "./r2";

type ContentRoot = typeof POSTS_ROOT | typeof SPEC_ROOT;
type LocalTreeItem = TreeItem & {
	absolutePath: string;
};

const MANAGED_ROOTS: ContentRoot[] = [POSTS_ROOT, SPEC_ROOT];

const MIME_TYPES: Record<string, string> = {
	".avif": "image/avif",
	".gif": "image/gif",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".png": "image/png",
	".svg": "image/svg+xml",
	".webp": "image/webp",
};

function rootAbs(root: ContentRoot): string {
	return path.resolve(process.cwd(), root);
}

function toRepoPath(absolutePath: string): string {
	return path.relative(process.cwd(), absolutePath).replaceAll(path.sep, "/");
}

function normalizePath(input: string, roots = MANAGED_ROOTS): string {
	const normalized = input.replaceAll("\\", "/").replace(/^\/+/, "");
	if (
		normalized.includes("../") ||
		normalized.includes("..\\") ||
		!roots.some((root) => normalized === root || normalized.startsWith(`${root}/`))
	) {
		throw new Error("Invalid content path");
	}
	return normalized;
}

function normalizePostsPath(input: string): string {
	const normalized = normalizePath(input, [POSTS_ROOT]);
	if (normalized === POSTS_ROOT) {
		throw new Error("Refusing to delete the posts root");
	}
	return normalized;
}

function resolveManagedPath(input: string, roots = MANAGED_ROOTS): string {
	const normalized = normalizePath(input, roots);
	const target = path.resolve(process.cwd(), normalized);
	const root = roots.find((item) => normalized === item || normalized.startsWith(`${item}/`));
	if (!root) throw new Error("Invalid content path");

	const relative = path.relative(rootAbs(root), target);
	if (relative.startsWith("..") || path.isAbsolute(relative)) {
		throw new Error("Invalid content path");
	}
	return target;
}

function assertFileName(fileName: string): string {
	const normalized = fileName.trim();
	if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(normalized)) {
		throw new Error("File name must use English letters, numbers, hyphen or underscore");
	}
	return normalized;
}

function contentRoot(filePath: string): ContentRoot {
	return filePath.startsWith(`${SPEC_ROOT}/`) ? SPEC_ROOT : POSTS_ROOT;
}

function collectionName(filePath: string): "posts" | "spec" {
	return contentRoot(filePath) === SPEC_ROOT ? "spec" : "posts";
}

function toTreeItem(item: LocalTreeItem): TreeItem {
	return {
		path: item.path,
		type: item.type,
		sha: item.sha,
		size: item.size,
	};
}

async function walkDirectory(directory: string): Promise<LocalTreeItem[]> {
	const entries = await readdir(directory, { withFileTypes: true });
	const items = await Promise.all(
		entries.map(async (entry) => {
			const absolutePath = path.join(directory, entry.name);
			const repoPath = toRepoPath(absolutePath);
			if (entry.isDirectory()) {
				return [
					{
						path: repoPath,
						type: "tree" as const,
						sha: repoPath,
						absolutePath,
					},
					...(await walkDirectory(absolutePath)),
				];
			}

			const stats = await stat(absolutePath);
			return [
				{
					path: repoPath,
					type: "blob" as const,
					sha: `${repoPath}:${stats.mtimeMs}`,
					size: stats.size,
					absolutePath,
				},
			];
		}),
	);

	return items.flat().sort((a, b) => a.path.localeCompare(b.path));
}

async function getLocalTree(root: ContentRoot): Promise<LocalTreeItem[]> {
	try {
		return await walkDirectory(rootAbs(root));
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
		throw error;
	}
}

async function readTextFile(filePath: string): Promise<string | null> {
	try {
		return await readFile(resolveManagedPath(filePath), "utf8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
		throw error;
	}
}

async function readAssetDataUrl(filePath: string): Promise<string | undefined> {
	const extension = path.extname(filePath).toLowerCase();
	const mime = MIME_TYPES[extension];
	if (!mime) return undefined;

	try {
		const content = await readFile(resolveManagedPath(filePath));
		return `data:${mime};base64,${content.toString("base64")}`;
	} catch {
		return undefined;
	}
}

function postDescriptor(file: LocalTreeItem, tree: LocalTreeItem[]): AdminPost {
	const parentFolder = file.path.replace(/\/[^/]+$/, "");
	const isIndexPost = file.path.endsWith("/index.md") || file.path.endsWith("/index.mdx");
	const root = contentRoot(file.path);
	const collection = collectionName(file.path);
	const fileName = isIndexPost
		? parentFolder.split("/").pop() ?? ""
		: file.path.split("/").pop()?.replace(/\.(md|mdx)$/i, "") ?? "";
	const assetFolder = isIndexPost ? parentFolder : collection === "posts" ? `${POSTS_ROOT}/${fileName}` : parentFolder;
	const assets = tree.filter(
		(item) =>
			item.type === "blob" &&
			item.path.startsWith(`${assetFolder}/`) &&
			!/\.(md|mdx)$/i.test(item.path),
	);

	return {
		title: fileName,
		path: file.path,
		folder: collection === "posts" && isIndexPost ? parentFolder : file.path,
		fileName,
		tags: [],
		assets: assets.map(toTreeItem),
		collection,
		root,
	};
}

export async function listPosts(): Promise<{
	posts: AdminPost[];
	items: TreeItem[];
}> {
	const postsTree = await getLocalTree(POSTS_ROOT);
	const specTree = await getLocalTree(SPEC_ROOT);
	const tree = [...postsTree, ...specTree];
	const markdownFiles = tree.filter(
		(item) => item.type === "blob" && /\.(md|mdx)$/i.test(item.path),
	);

	const posts = await Promise.all(
		markdownFiles.map(async (file) => {
			const markdown = await readTextFile(file.path);
			const parsed = parseMarkdownFile(markdown ?? "");
			const descriptor = postDescriptor(file, tree);

			return {
				...descriptor,
				title: String(parsed.frontmatter.title ?? descriptor.title),
				published: String(parsed.frontmatter.published ?? ""),
				updated: String(parsed.frontmatter.updated ?? ""),
				draft: Boolean(parsed.frontmatter.draft),
				tags: Array.isArray(parsed.frontmatter.tags)
					? parsed.frontmatter.tags.map(String)
					: [],
				description: String(parsed.frontmatter.description ?? ""),
			};
		}),
	);

	posts.sort((a, b) => {
		if (a.collection !== b.collection) return a.collection === "posts" ? -1 : 1;
		return String(b.published).localeCompare(String(a.published));
	});

	return {
		posts,
		items: [
			{ path: POSTS_ROOT, type: "tree", sha: POSTS_ROOT },
			...postsTree.map(toTreeItem),
		],
	};
}

export async function readPost(filePath: string) {
	const normalized = normalizePath(filePath);
	const file = await readTextFile(normalized);
	if (!file) {
		throw new Error("Post not found");
	}

	const parsed = parseMarkdownFile(file);
	const parentFolder = normalized.replace(/\/[^/]+$/, "");
	const isIndexPost = normalized.endsWith("/index.md") || normalized.endsWith("/index.mdx");
	const collection = collectionName(normalized);
	const fileName = isIndexPost
		? parentFolder.split("/").pop()
		: normalized.split("/").pop()?.replace(/\.(md|mdx)$/i, "");
	const assetFolder = isIndexPost ? parentFolder : collection === "posts" ? `${POSTS_ROOT}/${fileName}` : parentFolder;
	const tree = await getLocalTree(contentRoot(normalized));
	const assets = await Promise.all(
		tree
			.filter(
				(item) =>
					item.type === "blob" &&
					item.path.startsWith(`${assetFolder}/`) &&
					!/\.(md|mdx)$/i.test(item.path),
			)
			.map(async (item) => ({
				...toTreeItem(item),
				name: item.path.split("/").pop() ?? item.path,
				relativePath: `./${item.path.slice(assetFolder.length + 1)}`,
				downloadUrl: await readAssetDataUrl(item.path),
			})),
	);

	return {
		path: normalized,
		folder: assetFolder,
		fileName,
		collection,
		frontmatter: parsed.frontmatter,
		body: parsed.body,
		assets,
	};
}

export async function savePost(input: {
	fileName: string;
	originalPath?: string;
	frontmatter: Record<string, unknown>;
	body: string;
	uploads?: { name: string; contentBase64: string }[];
	deleteAssets?: string[];
}): Promise<{ path: string }> {
	const originalPath = input.originalPath ? normalizePath(input.originalPath) : "";
	const isSpecEdit = originalPath.startsWith(`${SPEC_ROOT}/`);
	const fileName = isSpecEdit
		? (originalPath.split("/").pop()?.replace(/\.(md|mdx)$/i, "") ?? "")
		: assertFileName(input.fileName);
	const folder = isSpecEdit ? originalPath.replace(/\/[^/]+$/, "") : `${POSTS_ROOT}/${fileName}`;
	const filePath = isSpecEdit ? originalPath : `${folder}/index.md`;
	const existingSpec = isSpecEdit ? await readTextFile(filePath) : "";

	if (isSpecEdit && existingSpec === null) {
		throw new Error("Spec content can only be edited in place");
	}

	await mkdir(path.dirname(resolveManagedPath(filePath)), { recursive: true });
	await writeFile(
		resolveManagedPath(filePath),
		stringifyMarkdownFile(input.frontmatter, input.body),
		"utf8",
	);

	for (const upload of input.uploads ?? []) {
		const cleanName = upload.name.replaceAll("\\", "/").split("/").pop();
		if (!cleanName || cleanName.includes("..")) continue;
		await writeFile(
			resolveManagedPath(`${folder}/${cleanName}`),
			Buffer.from(upload.contentBase64, "base64"),
		);
	}

	for (const assetPath of input.deleteAssets ?? []) {
		const normalizedAsset = isSpecEdit ? normalizePath(assetPath) : normalizePostsPath(assetPath);
		await rm(resolveManagedPath(normalizedAsset), { force: true });
	}

	if (!isSpecEdit && input.originalPath) {
		const original = normalizePath(input.originalPath);
		if (original !== filePath && /\.(md|mdx)$/i.test(original)) {
			await rm(resolveManagedPath(original), { force: true });
		}
	}

	return { path: filePath };
}

async function collectMarkdownFiles(absolutePath: string): Promise<string[]> {
	const stats = await stat(absolutePath).catch(() => null);
	if (!stats) return [];
	if (stats.isFile()) return /\.(md|mdx)$/i.test(absolutePath) ? [absolutePath] : [];

	const entries = await readdir(absolutePath, { withFileTypes: true });
	const children = await Promise.all(
		entries.map((entry) => collectMarkdownFiles(path.join(absolutePath, entry.name))),
	);
	return children.flat();
}

export async function deletePath(targetPath: string): Promise<{ deleted: number; deletedR2: number }> {
	const normalized = normalizePostsPath(targetPath);
	const absolutePath = resolveManagedPath(normalized, [POSTS_ROOT]);
	const stats = await stat(absolutePath).catch(() => null);
	if (!stats) return { deleted: 0, deletedR2: 0 };

	const markdownFiles = await collectMarkdownFiles(absolutePath);
	const r2Keys = (
		await Promise.all(
			markdownFiles.map(async (filePath) =>
				extractR2KeysFromContent(await readFile(filePath, "utf8")),
			),
		)
	).flat();
	const deletedR2 = await deleteImagesFromR2(r2Keys);

	await rm(absolutePath, { recursive: stats.isDirectory(), force: true });
	return { deleted: 1, deletedR2 };
}
