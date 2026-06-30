import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { getAdminConfig } from "./config";
import type { AdminSession } from "./session";

const IMAGE_EXTENSIONS = new Set([".avif", ".gif", ".jpeg", ".jpg", ".png", ".webp"]);
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export type UploadedImage = {
	key: string;
	url: string;
	size: number;
	mime: string;
};

function assertR2Config(): ReturnType<typeof getAdminConfig> {
	const config = getAdminConfig();
	const missing = Object.entries({
		R2_UPLOAD_ENDPOINT: config.r2UploadEndpoint,
		R2_UPLOAD_TOKEN: config.r2UploadToken,
		R2_PUBLIC_BASE_URL: config.r2PublicBaseUrl,
	}).filter(([, value]) => !value);

	if (missing.length > 0) {
		throw new Error(
			`Missing R2 image upload environment variables: ${missing
				.map(([name]) => name)
				.join(", ")}`,
		);
	}

	return config;
}

function cleanFileName(name: string): string {
	const parsed = path.parse(name.replaceAll("\\", "/").split("/").pop() ?? "");
	const extension = parsed.ext.toLowerCase();
	const baseName = parsed.name
		.trim()
		.replace(/\s+/g, "-")
		.replace(/[?#%&{}<>*:$!'"]/g, "")
		.replace(/[^A-Za-z0-9._-]/g, "-")
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "");

	return `${baseName || "image"}${extension}`;
}

function normalizeKeyPart(value: string, fallback: string): string {
	const clean = value
		.trim()
		.replaceAll("\\", "/")
		.split("/")
		.map((part) =>
			part
				.trim()
				.replace(/\s+/g, "-")
				.replace(/[?#%&{}<>*:$!'"]/g, "")
				.replace(/[^A-Za-z0-9._-]/g, "-")
				.replace(/-+/g, "-")
				.replace(/^-|-$/g, ""),
		)
		.filter(Boolean)
		.join("/");

	return clean || fallback;
}

function contentTypeFromExt(extension: string): string {
	switch (extension) {
		case ".avif":
			return "image/avif";
		case ".gif":
			return "image/gif";
		case ".jpeg":
		case ".jpg":
			return "image/jpeg";
		case ".png":
			return "image/png";
		case ".webp":
			return "image/webp";
		default:
			return "application/octet-stream";
	}
}

function publicUrl(baseUrl: string, key: string): string {
	return `${baseUrl.replace(/\/+$/, "")}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

function makeImageKey(
	bytes: ArrayBuffer,
	fileName: string,
	prefix: string,
	dateSeparator = "-",
): string {
	const hash = createHash("sha256").update(new Uint8Array(bytes)).digest("hex").slice(0, 12);
	const parsed = path.parse(fileName);
	const safePrefix = normalizeKeyPart(prefix, "blog");
	const datePrefix = new Date().toISOString().slice(0, 10).replaceAll("-", dateSeparator);
	const baseName = normalizeKeyPart(parsed.name, "image").replaceAll("/", "-");
	const extension = parsed.ext.toLowerCase();

	return `${safePrefix}/${datePrefix}/${baseName}-${hash}-${randomUUID().slice(0, 8)}${extension}`;
}

async function uploadBytesToR2(
	bytes: ArrayBuffer,
	file: File,
	fileName: string,
	key: string,
): Promise<UploadedImage> {
	const config = assertR2Config();
	const extension = path.extname(fileName).toLowerCase();
	const form = new FormData();
	form.set(
		"file",
		new Blob([bytes], {
			type: file.type || contentTypeFromExt(extension),
		}),
		fileName,
	);
	form.set("key", key);

	const response = await fetch(config.r2UploadEndpoint, {
		method: "POST",
		headers: {
			Authorization: `Bearer ${config.r2UploadToken}`,
		},
		body: form,
	});

	if (!response.ok) {
		const details = await response.text();
		throw new Error(`R2 image upload failed: ${response.status} ${details}`);
	}

	const data = (await response.json()) as Partial<UploadedImage>;
	const url = data.url || publicUrl(config.r2PublicBaseUrl, key);

	return {
		key: String(data.key || key),
		url,
		size: Number(data.size || file.size),
		mime: String(data.mime || file.type || contentTypeFromExt(extension)),
	};
}

function assertImageFile(file: File, fileName: string): void {
	const extension = path.extname(fileName).toLowerCase();

	if (!IMAGE_EXTENSIONS.has(extension)) {
		throw new Error("Only avif, gif, jpg, jpeg, png and webp images can be uploaded");
	}

	if (file.size > MAX_UPLOAD_BYTES) {
		throw new Error("Image is too large. The limit is 25 MB");
	}
}

function normalizeDeleteKey(value: string): string {
	const key = value.trim().replaceAll("\\", "/").replace(/^\/+/, "");
	if (!key || key.includes("//")) return "";
	const config = getAdminConfig();
	const articlePrefix = normalizeKeyPart(config.r2ImageKeyPrefix, "blog");
	const allowedPrefixes = ["album/", "diary/", "site/", `${articlePrefix}/`];
	if (!allowedPrefixes.some((prefix) => key.startsWith(prefix))) return "";
	if (key.split("/").some((part) => !part || part === "." || part === "..")) return "";
	if (/[\u0000-\u001f\u007f]/.test(key)) return "";
	return key;
}

export function extractR2KeysFromContent(content: string): string[] {
	const baseUrl = getAdminConfig().r2PublicBaseUrl.replace(/\/+$/, "");
	if (!baseUrl || !content) return [];

	const escapedBaseUrl = baseUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const matches = content.matchAll(new RegExp(`${escapedBaseUrl}/([^\\s"'<>\\)]+)`, "g"));
	return Array.from(
		new Set(
			Array.from(matches)
				.map((match) => {
					try {
						return decodeURIComponent(match[1] ?? "").replace(/^\/+/, "");
					} catch {
						return "";
					}
				})
				.map(normalizeDeleteKey)
				.filter(Boolean),
		),
	);
}

export async function uploadImageToR2(
	file: File,
	session: Pick<AdminSession, "login">,
): Promise<UploadedImage> {
	const config = assertR2Config();
	const fileName = cleanFileName(file.name);
	assertImageFile(file, fileName);
	const bytes = await file.arrayBuffer();
	const key = makeImageKey(
		bytes,
		fileName,
		`${config.r2ImageKeyPrefix}/${session.login}`,
	);

	return uploadBytesToR2(bytes, file, fileName, key);
}

export async function uploadAlbumImageToR2(file: File): Promise<UploadedImage> {
	const fileName = cleanFileName(file.name);
	assertImageFile(file, fileName);
	const bytes = await file.arrayBuffer();
	const key = makeImageKey(bytes, fileName, "album", "_");

	return uploadBytesToR2(bytes, file, fileName, key);
}

export async function uploadDiaryImageToR2(file: File): Promise<UploadedImage> {
	const fileName = cleanFileName(file.name);
	assertImageFile(file, fileName);
	const bytes = await file.arrayBuffer();
	const key = makeImageKey(bytes, fileName, "diary", "_");

	return uploadBytesToR2(bytes, file, fileName, key);
}

export async function uploadSiteImageToR2(file: File): Promise<UploadedImage> {
	const fileName = cleanFileName(file.name);
	assertImageFile(file, fileName);
	const bytes = await file.arrayBuffer();
	const key = makeImageKey(bytes, fileName, "site", "_");

	return uploadBytesToR2(bytes, file, fileName, key);
}

export async function deleteImagesFromR2(keys: string[]): Promise<number> {
	const normalizedKeys = Array.from(
		new Set(keys.map((key) => normalizeDeleteKey(String(key))).filter(Boolean)),
	);
	if (normalizedKeys.length === 0) return 0;

	const config = assertR2Config();
	let deleted = 0;
	for (let index = 0; index < normalizedKeys.length; index += 1000) {
		const batch = normalizedKeys.slice(index, index + 1000);
		const response = await fetch(config.r2UploadEndpoint, {
			method: "DELETE",
			headers: {
				Authorization: `Bearer ${config.r2UploadToken}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({ keys: batch }),
		});

		if (!response.ok) {
			const details = await response.text();
			throw new Error(`R2 image delete failed: ${response.status} ${details}`);
		}

		const data = (await response.json().catch(() => ({}))) as { deleted?: number };
		deleted += Number(data.deleted ?? batch.length);
	}

	return deleted;
}
