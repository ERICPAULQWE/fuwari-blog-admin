import { mkdir, rm, stat, writeFile as writeLocalFile } from "node:fs/promises";
import path from "node:path";
import { MUSIC_ASSET_ROOT, getAdminConfig } from "./config";
import {
	deleteFile as deleteGitHubFile,
	getRepositoryTree,
	readTextFile as readGitHubTextFile,
	writeFile as writeGitHubFile,
} from "./github";

const ALLOWED_AUDIO_EXTENSIONS = new Set([
	".mp3",
	".m4a",
	".aac",
	".ogg",
	".oga",
	".opus",
	".wav",
	".flac",
	".webm",
]);

const AUDIO_MIME_TYPES: Record<string, string> = {
	".mp3": "audio/mpeg",
	".m4a": "audio/mp4",
	".aac": "audio/aac",
	".ogg": "audio/ogg",
	".oga": "audio/ogg",
	".opus": "audio/ogg",
	".wav": "audio/wav",
	".flac": "audio/flac",
	".webm": "audio/webm",
};

export type UploadedMusicFile = {
	name: string;
	path: string;
	url: string;
	size: number;
	mime: string;
};

function useLocalContent(): boolean {
	return getAdminConfig().contentSource === "local";
}

function normalizeFileName(name: string): string {
	const parsed = path.posix.parse(name.replaceAll("\\", "/").split("/").pop() ?? "");
	const extension = parsed.ext.toLowerCase();
	if (!ALLOWED_AUDIO_EXTENSIONS.has(extension)) {
		throw new Error("Only mp3, m4a, aac, ogg, opus, wav, flac and webm audio files can be uploaded");
	}

	const baseName = parsed.name
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^A-Za-z0-9_-]+/g, "-")
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 80);
	const safeBaseName = baseName || `music-${Date.now()}`;
	const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
	return `${safeBaseName}-${suffix}${extension}`;
}

function normalizeMusicPath(input: string): string {
	const normalized = input.replaceAll("\\", "/").replace(/^\/+/, "");
	if (
		normalized.includes("../") ||
		normalized.includes("..\\") ||
		!normalized.startsWith(`${MUSIC_ASSET_ROOT}/`)
	) {
		throw new Error("Invalid music file path");
	}
	const fileName = normalized.slice(MUSIC_ASSET_ROOT.length + 1);
	if (!fileName || fileName.includes("/")) {
		throw new Error("Invalid music file path");
	}
	const extension = path.posix.extname(fileName).toLowerCase();
	if (!ALLOWED_AUDIO_EXTENSIONS.has(extension)) {
		throw new Error("Invalid music file type");
	}
	return normalized;
}

function publicUrlForPath(filePath: string): string {
	return filePath.replace(/^public\//, "");
}

function resolveLocalMusicPath(filePath: string): string {
	const normalized = normalizeMusicPath(filePath);
	const target = path.resolve(process.cwd(), normalized);
	const root = path.resolve(process.cwd(), MUSIC_ASSET_ROOT);
	const relative = path.relative(root, target);
	if (relative.startsWith("..") || path.isAbsolute(relative)) {
		throw new Error("Invalid music file path");
	}
	return target;
}

export function isManagedMusicPath(input: string): boolean {
	try {
		normalizeMusicPath(input);
		return true;
	} catch {
		return false;
	}
}

export function musicUrlToPath(url: string): string {
	const text = url.trim();
	if (!text) return "";
	if (text.startsWith("http://") || text.startsWith("https://")) return "";

	const withoutQuery = text.split(/[?#]/, 1)[0] ?? "";
	const normalized = withoutQuery.replace(/^\/+/, "");
	const withPublicPrefix = normalized.startsWith("public/")
		? normalized
		: `public/${normalized}`;
	return isManagedMusicPath(withPublicPrefix) ? normalizeMusicPath(withPublicPrefix) : "";
}

export function collectMusicFilePathsFromSongs(songs: { url: string }[]): string[] {
	return Array.from(
		new Set(songs.map((song) => musicUrlToPath(song.url)).filter(Boolean)),
	);
}

export async function getMusicFileSizes(urls: string[], token: string): Promise<Record<string, number>> {
	const paths = collectMusicFilePathsFromSongs(urls.map((url) => ({ url })));
	if (paths.length === 0) return {};

	const sizes: Record<string, number> = {};
	if (useLocalContent()) {
		await Promise.all(
			paths.map(async (filePath) => {
				const stats = await stat(resolveLocalMusicPath(filePath)).catch(() => null);
				if (stats?.isFile()) sizes[filePath] = stats.size;
			}),
		);
		return sizes;
	}

	const tree = await getRepositoryTree(token);
	for (const filePath of paths) {
		const item = tree.find((entry) => entry.path === filePath && entry.type === "blob");
		if (typeof item?.size === "number") sizes[filePath] = item.size;
	}
	return sizes;
}

export async function uploadMusicFile(file: File, token: string): Promise<UploadedMusicFile> {
	const fileName = normalizeFileName(file.name);
	const bytes = Buffer.from(await file.arrayBuffer());
	const filePath = `${MUSIC_ASSET_ROOT}/${fileName}`;
	const extension = path.posix.extname(fileName).toLowerCase();

	if (useLocalContent()) {
		const absolutePath = resolveLocalMusicPath(filePath);
		await mkdir(path.dirname(absolutePath), { recursive: true });
		await writeLocalFile(absolutePath, bytes);
	} else {
		await writeGitHubFile(
			filePath,
			bytes.toString("base64"),
			`chore(admin): upload music ${fileName}`,
			token,
		);
	}

	return {
		name: fileName,
		path: filePath,
		url: publicUrlForPath(filePath),
		size: bytes.byteLength,
		mime: file.type || AUDIO_MIME_TYPES[extension] || "application/octet-stream",
	};
}

export async function deleteMusicFiles(paths: string[], token: string): Promise<number> {
	const uniquePaths = Array.from(new Set(paths.map(normalizeMusicPath)));
	let deleted = 0;

	for (const filePath of uniquePaths) {
		if (useLocalContent()) {
			const absolutePath = resolveLocalMusicPath(filePath);
			const stats = await stat(absolutePath).catch(() => null);
			if (!stats || !stats.isFile()) continue;
			await rm(absolutePath, { force: true });
			deleted += 1;
		} else {
			if (!(await readGitHubTextFile(filePath, token))) continue;
			await deleteGitHubFile(
				filePath,
				token,
				`chore(admin): delete music ${filePath.split("/").pop() ?? "asset"}`,
			);
			deleted += 1;
		}
	}

	return deleted;
}
