import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { ALBUMS_ROOT, getAdminConfig } from "./config";
import {
	deleteFile as deleteGitHubFile,
	deleteAlbumPath as deleteGitHubAlbumPath,
	getRepositoryTree,
	readTextFile as readGitHubTextFile,
	writeFile as writeGitHubFile,
	type TreeItem,
} from "./github";
import { deleteImagesFromR2 } from "./r2";

export type AdminAlbumPhoto = {
	id: string;
	src: string;
	thumbnail?: string;
	alt?: string;
	title?: string;
	description?: string;
	tags?: string[];
	date?: string;
	location?: string;
	width?: number;
	height?: number;
	r2Key?: string;
	size?: number;
	mime?: string;
};

export type AdminAlbum = {
	id: string;
	title: string;
	description?: string;
	cover: string;
	date: string;
	location?: string;
	tags: string[];
	hidden?: boolean;
	password?: string;
	passwordHint?: string;
	layout?: string;
	columns?: number;
	mode?: string;
	photos: AdminAlbumPhoto[];
	path: string;
};

export type SaveAlbumInput = {
	id: string;
	originalId?: string;
	title: string;
	description?: string;
	cover?: string;
	date: string;
	location?: string;
	tags?: string[];
	hidden?: boolean;
	password?: string;
	passwordHint?: string;
	layout?: string;
	columns?: number;
	photos?: AdminAlbumPhoto[];
	deleteR2Keys?: string[];
};

const IMAGE_EXTENSIONS = new Set([
	".avif",
	".gif",
	".jpeg",
	".jpg",
	".png",
	".webp",
]);

function useLocalContent(): boolean {
	return getAdminConfig().contentSource === "local";
}

function albumPath(id: string): string {
	return `${ALBUMS_ROOT}/${assertAlbumId(id)}/info.json`;
}

function assertAlbumId(id: string): string {
	const normalized = id.trim();
	if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(normalized)) {
		throw new Error("Album id must use English letters, numbers, hyphen or underscore");
	}
	return normalized;
}

function normalizeAlbumPath(input: string): string {
	const normalized = input.replaceAll("\\", "/").replace(/^\/+/, "");
	if (
		normalized.includes("../") ||
		normalized.includes("..\\") ||
		!(normalized === ALBUMS_ROOT || normalized.startsWith(`${ALBUMS_ROOT}/`))
	) {
		throw new Error("Invalid album path");
	}
	return normalized;
}

function albumRootAbs(): string {
	return path.resolve(process.cwd(), ALBUMS_ROOT);
}

function resolveAlbumPath(input: string): string {
	const normalized = normalizeAlbumPath(input);
	const target = path.resolve(process.cwd(), normalized);
	const relative = path.relative(albumRootAbs(), target);
	if (relative.startsWith("..") || path.isAbsolute(relative)) {
		throw new Error("Invalid album path");
	}
	return target;
}

function toRepoPath(absolutePath: string): string {
	return path.relative(process.cwd(), absolutePath).replaceAll(path.sep, "/");
}

async function walkAlbumDirectory(directory: string): Promise<TreeItem[]> {
	const entries = await readdir(directory, { withFileTypes: true });
	const items = await Promise.all(
		entries.map(async (entry) => {
			const absolutePath = path.join(directory, entry.name);
			const repoPath = toRepoPath(absolutePath);
			if (entry.isDirectory()) {
				return [
					{ path: repoPath, type: "tree" as const, sha: repoPath },
					...(await walkAlbumDirectory(absolutePath)),
				];
			}

			const stats = await stat(absolutePath);
			return [
				{
					path: repoPath,
					type: "blob" as const,
					sha: `${repoPath}:${stats.mtimeMs}`,
					size: stats.size,
				},
			];
		}),
	);

	return items.flat().sort((a, b) => a.path.localeCompare(b.path));
}

async function getAlbumTree(token: string): Promise<TreeItem[]> {
	if (!useLocalContent()) {
		const tree = await getRepositoryTree(token);
		return tree.filter(
			(item) => item.path === ALBUMS_ROOT || item.path.startsWith(`${ALBUMS_ROOT}/`),
		);
	}

	try {
		return await walkAlbumDirectory(albumRootAbs());
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
		throw error;
	}
}

async function readAlbumInfo(path: string, token: string): Promise<string | null> {
	const normalized = normalizeAlbumPath(path);
	if (!useLocalContent()) {
		return (await readGitHubTextFile(normalized, token))?.content ?? null;
	}

	try {
		return await readFile(resolveAlbumPath(normalized), "utf8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
		throw error;
	}
}

async function writeAlbumInfo(filePath: string, content: string, token: string): Promise<void> {
	const normalized = normalizeAlbumPath(filePath);
	if (!useLocalContent()) {
		await writeGitHubFile(
			normalized,
			Buffer.from(content, "utf8").toString("base64"),
			`chore(admin): update album ${normalized.split("/").at(-2) ?? "info"}`,
			token,
		);
		return;
	}

	const target = resolveAlbumPath(normalized);
	await mkdir(path.dirname(target), { recursive: true });
	await writeFile(target, content, "utf8");
}

async function deleteAlbumMetadata(path: string, token: string): Promise<void> {
	const normalized = normalizeAlbumPath(path);
	if (!useLocalContent()) {
		await deleteGitHubFile(
			normalized,
			token,
			`chore(admin): delete album ${normalized.split("/").at(-2) ?? "info"}`,
		);
		return;
	}

	await rm(resolveAlbumPath(normalized), { force: true });
}

async function deleteAlbumFolder(id: string, token: string): Promise<number> {
	const target = `${ALBUMS_ROOT}/${assertAlbumId(id)}`;
	if (!useLocalContent()) {
		return deleteGitHubAlbumPath(target, token);
	}

	const absolutePath = resolveAlbumPath(target);
	const stats = await stat(absolutePath).catch(() => null);
	if (!stats) return 0;
	await rm(absolutePath, { recursive: true, force: true });
	return 1;
}

function toStringArray(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value.map((item) => String(item).trim()).filter(Boolean);
}

function optionalString(value: unknown): string | undefined {
	const text = String(value ?? "").trim();
	return text || undefined;
}

function optionalNumber(value: unknown): number | undefined {
	const numberValue = Number(value);
	return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : undefined;
}

function normalizePhoto(photo: Record<string, unknown>, index: number, albumId: string): AdminAlbumPhoto | null {
	const src = optionalString(photo.src);
	if (!src) return null;

	return {
		id: optionalString(photo.id) ?? `${albumId}-photo-${index + 1}`,
		src,
		thumbnail: optionalString(photo.thumbnail),
		alt: optionalString(photo.alt),
		title: optionalString(photo.title),
		description: optionalString(photo.description),
		tags: toStringArray(photo.tags),
		date: optionalString(photo.date),
		location: optionalString(photo.location),
		width: optionalNumber(photo.width),
		height: optionalNumber(photo.height),
		r2Key: optionalString(photo.r2Key),
		size: optionalNumber(photo.size),
		mime: optionalString(photo.mime),
	};
}

function compactObject<T extends Record<string, unknown>>(input: T): Partial<T> {
	return Object.fromEntries(
		Object.entries(input).filter(([, value]) => {
			if (value === undefined || value === null) return false;
			if (typeof value === "string") return value.trim() !== "";
			if (Array.isArray(value)) return value.length > 0;
			return true;
		}),
	) as Partial<T>;
}

function parseAlbumInfo(content: string, id: string): AdminAlbum {
	const info = JSON.parse(content || "{}") as Record<string, unknown>;
	const photos = Array.isArray(info.photos)
		? info.photos
				.map((photo, index) =>
					normalizePhoto(photo as Record<string, unknown>, index, id),
				)
				.filter((photo): photo is AdminAlbumPhoto => Boolean(photo))
		: [];
	const cover = optionalString(info.cover) ?? photos[0]?.src ?? "";

	return {
		id,
		title: optionalString(info.title) ?? id,
		description: optionalString(info.description),
		cover,
		date: optionalString(info.date) ?? new Date().toISOString().slice(0, 10),
		location: optionalString(info.location),
		tags: toStringArray(info.tags),
		hidden: Boolean(info.hidden),
		password: optionalString(info.password),
		passwordHint: optionalString(info.passwordHint),
		layout: optionalString(info.layout) ?? "masonry",
		columns: optionalNumber(info.columns) ?? 3,
		mode: optionalString(info.mode) ?? (photos.length > 0 ? "external" : undefined),
		photos,
		path: albumPath(id),
	};
}

function albumInfoFromInput(input: SaveAlbumInput): string {
	const id = assertAlbumId(input.id);
	const photos = (input.photos ?? [])
		.map((photo, index) =>
			normalizePhoto(photo as unknown as Record<string, unknown>, index, id),
		)
		.filter((photo): photo is AdminAlbumPhoto => Boolean(photo))
		.map((photo) =>
			compactObject({
				id: photo.id,
				src: photo.src,
				thumbnail: photo.thumbnail,
				alt: photo.alt,
				title: photo.title,
				description: photo.description,
				tags: photo.tags ?? [],
				date: photo.date,
				location: photo.location,
				width: photo.width,
				height: photo.height,
				r2Key: photo.r2Key,
				size: photo.size,
				mime: photo.mime,
			}),
		);

	const album = compactObject({
		mode: "external",
		hidden: Boolean(input.hidden),
		title: input.title.trim(),
		description: input.description,
		date: input.date,
		location: input.location,
		tags: toStringArray(input.tags),
		layout: input.layout || "masonry",
		columns: optionalNumber(input.columns) ?? 3,
		password: input.password,
		passwordHint: input.passwordHint,
		cover: input.cover || photos[0]?.src || "",
		photos,
	});

	return `${JSON.stringify(album, null, "\t")}\n`;
}

function collectR2Keys(album: AdminAlbum | null | undefined): string[] {
	if (!album) return [];
	const keys = album.photos.map((photo) => photo.r2Key).filter(Boolean) as string[];
	for (const photo of album.photos) {
		if (photo.thumbnail && photo.thumbnail !== photo.src) {
			const thumbnail = album.photos.find((item) => item.src === photo.thumbnail);
			if (thumbnail?.r2Key) keys.push(thumbnail.r2Key);
		}
	}
	return Array.from(new Set(keys));
}

function collectInputR2Keys(input: SaveAlbumInput): string[] {
	return Array.from(
		new Set((input.photos ?? []).map((photo) => photo.r2Key).filter(Boolean) as string[]),
	);
}

function extractAlbumIdFromInfoPath(infoPath: string): string | null {
	const parts = normalizeAlbumPath(infoPath).split("/");
	const fileName = parts.at(-1);
	const id = parts.at(-2);
	return fileName === "info.json" && id ? id : null;
}

function buildLocalAlbumPhotos(tree: TreeItem[], album: AdminAlbum): AdminAlbum {
	if (album.mode === "external" || album.photos.length > 0) return album;
	const folder = `${ALBUMS_ROOT}/${album.id}`;
	const photos = tree
		.filter((item) => {
			const fileName = item.path.split("/").pop() ?? "";
			return (
				item.type === "blob" &&
				item.path.startsWith(`${folder}/`) &&
				fileName !== "cover.jpg" &&
				fileName !== "cover.webp" &&
				IMAGE_EXTENSIONS.has(path.extname(item.path).toLowerCase())
			);
		})
		.map((item, index) => {
			const fileName = item.path.split("/").pop() ?? `photo-${index + 1}`;
			const title = fileName.replace(/\.[^.]+$/, "");
			return {
				id: `${album.id}-local-photo-${index + 1}`,
				src: `/images/albums/${album.id}/${fileName}`,
				alt: title,
				title,
			};
		});
	const cover =
		album.cover ||
		(tree.some((item) => item.path === `${folder}/cover.webp`)
			? `/images/albums/${album.id}/cover.webp`
			: tree.some((item) => item.path === `${folder}/cover.jpg`)
				? `/images/albums/${album.id}/cover.jpg`
				: photos[0]?.src || "");

	return { ...album, cover, photos };
}

export async function listAlbums(token: string): Promise<{ albums: AdminAlbum[] }> {
	const tree = await getAlbumTree(token);
	const infoFiles = tree.filter(
		(item) => item.type === "blob" && item.path.endsWith("/info.json"),
	);
	const albums = await Promise.all(
		infoFiles.map(async (file) => {
			const id = extractAlbumIdFromInfoPath(file.path);
			if (!id) return null;
			const content = await readAlbumInfo(file.path, token);
			if (!content) return null;
			return buildLocalAlbumPhotos(tree, parseAlbumInfo(content, id));
		}),
	);

	return {
		albums: albums
			.filter((album): album is AdminAlbum => Boolean(album))
			.sort((a, b) => b.date.localeCompare(a.date)),
	};
}

export async function readAlbum(id: string, token: string): Promise<AdminAlbum> {
	const normalizedId = assertAlbumId(id);
	const content = await readAlbumInfo(albumPath(normalizedId), token);
	if (!content) throw new Error("Album not found");
	const tree = await getAlbumTree(token);
	return buildLocalAlbumPhotos(tree, parseAlbumInfo(content, normalizedId));
}

export async function saveAlbum(
	input: SaveAlbumInput,
	token: string,
): Promise<{ id: string; path: string; deletedR2: number }> {
	const id = assertAlbumId(input.id);
	if (!input.title?.trim()) throw new Error("Album title is required");
	if (!input.date) throw new Error("Album date is required");

	const originalId = input.originalId ? assertAlbumId(input.originalId) : id;
	const existing = await readAlbumInfo(albumPath(originalId), token);
	const existingAlbum = existing ? parseAlbumInfo(existing, originalId) : null;
	const nextKeys = collectInputR2Keys(input);
	const removedKeys = [
		...collectR2Keys(existingAlbum),
		...(input.deleteR2Keys ?? []),
	].filter((key) => !nextKeys.includes(key));
	const deletedR2 = await deleteImagesFromR2(removedKeys);

	await writeAlbumInfo(albumPath(id), albumInfoFromInput(input), token);
	if (originalId !== id && existing) {
		await deleteAlbumMetadata(albumPath(originalId), token);
	}

	return { id, path: albumPath(id), deletedR2 };
}

export async function deleteAlbum(
	id: string,
	token: string,
): Promise<{ deleted: number; deletedR2: number }> {
	const normalizedId = assertAlbumId(id);
	const existing = await readAlbumInfo(albumPath(normalizedId), token);
	const album = existing ? parseAlbumInfo(existing, normalizedId) : null;
	const deletedR2 = await deleteImagesFromR2(collectR2Keys(album));
	const deleted = await deleteAlbumFolder(normalizedId, token);

	return { deleted, deletedR2 };
}
