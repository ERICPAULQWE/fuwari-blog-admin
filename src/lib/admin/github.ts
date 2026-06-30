import {
	type Dispatcher,
	getGlobalDispatcher,
	ProxyAgent,
	setGlobalDispatcher,
} from "undici";
import {
	ALBUMS_ROOT,
	ANNOUNCEMENT_CONFIG_PATH,
	DIARY_DATA_PATH,
	FRIENDS_DATA_PATH,
	MUSIC_ASSET_ROOT,
	MUSIC_PLAYLIST_PATH,
	PROJECTS_DATA_PATH,
	PROFILE_CONFIG_PATH,
	SITE_CONFIG_PATH,
	SKILLS_DATA_PATH,
	TIMELINE_DATA_PATH,
	POSTS_ROOT,
	SPEC_ROOT,
	getAdminConfig,
} from "./config";
import { parseMarkdownFile, stringifyMarkdownFile } from "./frontmatter";
import { deleteImagesFromR2, extractR2KeysFromContent } from "./r2";

export type GitHubUser = {
	login: string;
	name?: string;
	avatar_url?: string;
};

export type TreeItem = {
	path: string;
	type: "blob" | "tree";
	sha: string;
	size?: number;
};

export type AdminPost = {
	title: string;
	path: string;
	folder: string;
	fileName: string;
	collection: "posts" | "spec";
	root: string;
	published?: string;
	updated?: string;
	draft?: boolean;
	tags: string[];
	description?: string;
	assets: TreeItem[];
};

const MANAGED_ROOTS = [
	POSTS_ROOT,
	SPEC_ROOT,
	ALBUMS_ROOT,
	DIARY_DATA_PATH,
	FRIENDS_DATA_PATH,
	PROJECTS_DATA_PATH,
	SKILLS_DATA_PATH,
	TIMELINE_DATA_PATH,
	SITE_CONFIG_PATH,
	PROFILE_CONFIG_PATH,
	ANNOUNCEMENT_CONFIG_PATH,
	MUSIC_PLAYLIST_PATH,
	MUSIC_ASSET_ROOT,
] as const;
const CONTENT_ROOTS = [POSTS_ROOT, SPEC_ROOT] as const;

const jsonHeaders = {
	Accept: "application/vnd.github+json",
	"X-GitHub-Api-Version": "2022-11-28",
};

let proxyAgent: Dispatcher | undefined;
let proxyAgentUrl = "";
const defaultDispatcher = getGlobalDispatcher();

function configureProxyDispatcher(): void {
	const proxyUrl = getAdminConfig().httpProxy;
	if (!proxyUrl) {
		if (proxyAgentUrl) {
			setGlobalDispatcher(defaultDispatcher);
			proxyAgent = undefined;
			proxyAgentUrl = "";
		}
		return;
	}
	if (proxyAgent && proxyAgentUrl === proxyUrl) return;

	proxyAgent = new ProxyAgent(proxyUrl);
	proxyAgentUrl = proxyUrl;
	setGlobalDispatcher(proxyAgent);
}

async function adminFetch(url: string, init: RequestInit = {}): Promise<Response> {
	configureProxyDispatcher();
	return fetch(url, init);
}

function repoApi(path: string): string {
	const config = getAdminConfig();
	return `https://api.github.com/repos/${config.repoOwner}/${config.repoName}${path}`;
}

function encodeRepoPath(path: string): string {
	return path.split("/").map(encodeURIComponent).join("/");
}

function normalizePath(input: string, roots: readonly string[] = MANAGED_ROOTS): string {
	const normalized = input.replaceAll("\\", "/").replace(/^\/+/, "");
	if (
		!roots.some((root) => normalized === root || normalized.startsWith(`${root}/`)) ||
		normalized.includes("../") ||
		normalized.includes("..\\")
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

function normalizeAlbumsPath(input: string): string {
	const normalized = normalizePath(input, [ALBUMS_ROOT]);
	if (normalized === ALBUMS_ROOT) {
		throw new Error("Refusing to delete the albums root");
	}
	return normalized;
}

function contentRoot(filePath: string): typeof POSTS_ROOT | typeof SPEC_ROOT {
	return filePath.startsWith(`${SPEC_ROOT}/`) ? SPEC_ROOT : POSTS_ROOT;
}

function collectionName(filePath: string): "posts" | "spec" {
	return contentRoot(filePath) === SPEC_ROOT ? "spec" : "posts";
}

function assertFileName(fileName: string): string {
	const normalized = fileName.trim();
	if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(normalized)) {
		throw new Error("File name must use English letters, numbers, hyphen or underscore");
	}
	return normalized;
}

async function githubFetch<T>(
	path: string,
	token: string,
	init: RequestInit = {},
): Promise<T> {
	const response = await adminFetch(path.startsWith("http") ? path : repoApi(path), {
		...init,
		headers: {
			...jsonHeaders,
			Authorization: `Bearer ${token}`,
			...(init.headers ?? {}),
		},
	});

	if (!response.ok) {
		const details = await response.text();
		throw new Error(`GitHub API ${response.status}: ${details}`);
	}

	return (await response.json()) as T;
}

export async function exchangeCodeForToken(
	code: string,
	redirectUri: string,
): Promise<string> {
	const config = getAdminConfig();
	const response = await adminFetch(
		"https://github.com/login/oauth/access_token",
		{
			method: "POST",
			headers: {
				Accept: "application/json",
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				client_id: config.clientId,
				client_secret: config.clientSecret,
				code,
				redirect_uri: redirectUri,
			}),
		},
	);

	const data = (await response.json()) as {
		access_token?: string;
		error?: string;
		error_description?: string;
	};

	if (!response.ok || !data.access_token) {
		throw new Error(data.error_description ?? data.error ?? "GitHub OAuth failed");
	}

	return data.access_token;
}

export async function getGitHubUser(token: string): Promise<GitHubUser> {
	return githubFetch<GitHubUser>("https://api.github.com/user", token);
}

export async function getRepositoryTree(token: string): Promise<TreeItem[]> {
	const config = getAdminConfig();
	const data = await githubFetch<{
		tree: TreeItem[];
		truncated: boolean;
	}>(`/git/trees/${encodeURIComponent(config.branch)}?recursive=1`, token);

	if (data.truncated) {
		throw new Error("GitHub tree response was truncated");
	}

	return data.tree.filter((item) =>
		MANAGED_ROOTS.some((root) => item.path === root || item.path.startsWith(`${root}/`)),
	);
}

export async function readTextFile(
	path: string,
	token: string,
): Promise<{ content: string; sha: string; downloadUrl?: string } | null> {
	const config = getAdminConfig();
	const normalized = normalizePath(path);
	const response = await adminFetch(
		repoApi(
			`/contents/${encodeRepoPath(normalized)}?ref=${encodeURIComponent(config.branch)}`,
		),
		{
			headers: {
				...jsonHeaders,
				Authorization: `Bearer ${token}`,
			},
		},
	);

	if (response.status === 404) {
		return null;
	}
	if (!response.ok) {
		throw new Error(`GitHub API ${response.status}: ${await response.text()}`);
	}

	const data = (await response.json()) as {
		content: string;
		sha: string;
		download_url?: string;
	};

	return {
		content: Buffer.from(data.content.replaceAll("\n", ""), "base64").toString(
			"utf8",
		),
		sha: data.sha,
		downloadUrl: data.download_url,
	};
}

export async function writeFile(
	path: string,
	contentBase64: string,
	message: string,
	token: string,
): Promise<void> {
	const config = getAdminConfig();
	const normalized = normalizePath(path);
	const existing = await readTextFile(normalized, token);

	await githubFetch(`/contents/${encodeRepoPath(normalized)}`, token, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			message,
			content: contentBase64,
			branch: config.branch,
			sha: existing?.sha,
		}),
	});
}

export async function deleteFile(
	path: string,
	token: string,
	message = "chore(admin): delete blog file",
): Promise<void> {
	const config = getAdminConfig();
	const normalized = normalizePath(path);
	const existing = await readTextFile(normalized, token);
	if (!existing) return;

	await githubFetch(`/contents/${encodeRepoPath(normalized)}`, token, {
		method: "DELETE",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			message,
			sha: existing.sha,
			branch: config.branch,
		}),
	});
}

export async function deletePath(
	path: string,
	token: string,
): Promise<{ deleted: number; deletedR2: number }> {
	const normalized = normalizePostsPath(path);
	const tree = await getRepositoryTree(token);
	const files =
		tree.find((item) => item.path === normalized)?.type === "blob"
			? [normalized]
			: tree
					.filter(
						(item) =>
							item.type === "blob" && item.path.startsWith(`${normalized}/`),
					)
					.map((item) => item.path)
					.sort((a, b) => b.localeCompare(a));
	const r2Keys = (
		await Promise.all(
			files
				.filter((file) => /\.(md|mdx)$/i.test(file))
				.map(async (file) =>
					extractR2KeysFromContent((await readTextFile(file, token))?.content ?? ""),
				),
		)
	).flat();
	const deletedR2 = await deleteImagesFromR2(r2Keys);

	for (const file of files) {
		await deleteFile(file, token);
	}

	return { deleted: files.length, deletedR2 };
}

export async function deleteAlbumPath(path: string, token: string): Promise<number> {
	const normalized = normalizeAlbumsPath(path);
	const tree = await getRepositoryTree(token);
	const files =
		tree.find((item) => item.path === normalized)?.type === "blob"
			? [normalized]
			: tree
					.filter(
						(item) =>
							item.type === "blob" && item.path.startsWith(`${normalized}/`),
					)
					.map((item) => item.path)
					.sort((a, b) => b.localeCompare(a));

	for (const file of files) {
		await deleteFile(file, token, `chore(admin): delete album asset`);
	}

	return files.length;
}

export async function listPosts(token: string): Promise<{
	posts: AdminPost[];
	items: TreeItem[];
}> {
	const tree = await getRepositoryTree(token);
	const markdownFiles = tree.filter(
		(item) =>
			item.type === "blob" &&
			CONTENT_ROOTS.some((root) => item.path.startsWith(`${root}/`)) &&
			/\.(md|mdx)$/i.test(item.path),
	);

	const posts = await Promise.all(
		markdownFiles.map(async (file) => {
			const markdown = await readTextFile(file.path, token);
			const parsed = parseMarkdownFile(markdown?.content ?? "");
			const parentFolder = file.path.replace(/\/[^/]+$/, "");
			const isIndexPost =
				file.path.endsWith("/index.md") || file.path.endsWith("/index.mdx");
			const collection = collectionName(file.path);
			const root = contentRoot(file.path);
			const fileName = isIndexPost
				? parentFolder.split("/").pop() ?? ""
				: file.path.split("/").pop()?.replace(/\.(md|mdx)$/i, "") ?? "";
			const assetFolder =
				isIndexPost ? parentFolder : collection === "posts" ? `${POSTS_ROOT}/${fileName}` : parentFolder;
			const assets = tree.filter(
				(item) =>
					item.type === "blob" &&
					item.path.startsWith(`${assetFolder}/`) &&
					!/\.(md|mdx)$/i.test(item.path),
			);

			return {
				title: String(parsed.frontmatter.title ?? fileName),
				path: file.path,
				folder: isIndexPost ? parentFolder : file.path,
				fileName,
				published: String(parsed.frontmatter.published ?? ""),
				updated: String(parsed.frontmatter.updated ?? ""),
				draft: Boolean(parsed.frontmatter.draft),
				tags: Array.isArray(parsed.frontmatter.tags)
					? parsed.frontmatter.tags.map(String)
					: [],
				description: String(parsed.frontmatter.description ?? ""),
				assets,
				collection,
				root,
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
			...tree.filter((item) => item.path.startsWith(`${POSTS_ROOT}/`)),
		],
	};
}

export async function readPost(path: string, token: string) {
	const normalized = normalizePath(path, CONTENT_ROOTS);
	const file = await readTextFile(normalized, token);
	if (!file) {
		throw new Error("Post not found");
	}

	const parsed = parseMarkdownFile(file.content);
	const parentFolder = normalized.replace(/\/[^/]+$/, "");
	const isIndexPost =
		normalized.endsWith("/index.md") || normalized.endsWith("/index.mdx");
	const collection = collectionName(normalized);
	const fileName = isIndexPost
		? parentFolder.split("/").pop()
		: normalized.split("/").pop()?.replace(/\.(md|mdx)$/i, "");
	const assetFolder =
		isIndexPost ? parentFolder : collection === "posts" ? `${POSTS_ROOT}/${fileName}` : parentFolder;
	const tree = await getRepositoryTree(token);
	const assets = tree
		.filter(
			(item) =>
				item.type === "blob" &&
				item.path.startsWith(`${assetFolder}/`) &&
				!/\.(md|mdx)$/i.test(item.path),
		)
		.map((item) => ({
			...item,
			name: item.path.split("/").pop() ?? item.path,
			relativePath: `./${item.path.slice(assetFolder.length + 1)}`,
			downloadUrl: `https://raw.githubusercontent.com/${getAdminConfig().repoOwner}/${getAdminConfig().repoName}/${getAdminConfig().branch}/${item.path}`,
		}));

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

export async function savePost(
	input: {
		fileName: string;
		originalPath?: string;
		frontmatter: Record<string, unknown>;
		body: string;
		uploads?: { name: string; contentBase64: string }[];
		deleteAssets?: string[];
	},
	token: string,
): Promise<{ path: string }> {
	const originalPath = input.originalPath
		? normalizePath(input.originalPath, CONTENT_ROOTS)
		: "";
	const isSpecEdit = originalPath.startsWith(`${SPEC_ROOT}/`);
	const fileName = isSpecEdit
		? (originalPath.split("/").pop()?.replace(/\.(md|mdx)$/i, "") ?? "")
		: assertFileName(input.fileName);
	const folder = isSpecEdit ? originalPath.replace(/\/[^/]+$/, "") : `${POSTS_ROOT}/${fileName}`;
	const path = isSpecEdit ? originalPath : `${folder}/index.md`;
	const markdown = stringifyMarkdownFile(input.frontmatter, input.body);

	if (isSpecEdit && !(await readTextFile(path, token))) {
		throw new Error("Spec content can only be edited in place");
	}

	await writeFile(
		path,
		Buffer.from(markdown, "utf8").toString("base64"),
		isSpecEdit
			? `chore(admin): update ${fileName}`
			: `chore(admin): publish ${fileName}`,
		token,
	);

	for (const upload of input.uploads ?? []) {
		const cleanName = upload.name.replaceAll("\\", "/").split("/").pop();
		if (!cleanName || cleanName.includes("..")) continue;
		await writeFile(
			`${folder}/${cleanName}`,
			upload.contentBase64,
			`chore(admin): upload ${cleanName}`,
			token,
		);
	}

	for (const assetPath of input.deleteAssets ?? []) {
		await deleteFile(assetPath, token, `chore(admin): delete ${fileName} asset`);
	}

	if (!isSpecEdit && input.originalPath) {
		const original = normalizePath(input.originalPath);
		if (original !== path && /\.(md|mdx)$/i.test(original)) {
			await deleteFile(original, token, `chore(admin): migrate ${fileName}`);
		}
	}

	return { path };
}
