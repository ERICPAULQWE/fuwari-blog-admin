const IMAGE_EXTENSIONS = new Set([".avif", ".gif", ".jpeg", ".jpg", ".png", ".webp"]);
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

const worker = {
	async fetch(request, env) {
		const auth = request.headers.get("Authorization") || "";
		if (!env.UPLOAD_TOKEN) {
			return json({ ok: false, error: "Worker upload token is not configured" }, 500);
		}
		if (!(await timingSafeTokenEqual(auth, `Bearer ${env.UPLOAD_TOKEN || ""}`))) {
			return json({ ok: false, error: "Unauthorized" }, 401);
		}

		if (request.method === "DELETE") {
			return deleteObjects(request, env);
		}

		if (request.method !== "POST") {
			return json({ ok: false, error: "Method not allowed" }, 405);
		}

		const form = await request.formData();
		const file = form.get("file");
		const key = sanitizeKey(String(form.get("key") || ""));

		if (!(file instanceof File)) {
			return json({ ok: false, error: "Missing file" }, 400);
		}

		if (!key || !IMAGE_EXTENSIONS.has(extname(key))) {
			return json({ ok: false, error: "Invalid key" }, 400);
		}

		if (file.size > MAX_UPLOAD_BYTES) {
			return json({ ok: false, error: "File too large" }, 413);
		}

		await env.IMAGE_BUCKET.put(key, file.stream(), {
			httpMetadata: {
				contentType: file.type || contentTypeFromKey(key),
				cacheControl: "public, max-age=31536000, immutable",
			},
			customMetadata: {
				originalName: file.name,
				uploadedAt: new Date().toISOString(),
			},
		});

		const publicBaseUrl = env.PUBLIC_BASE_URL.replace(/\/+$/, "");

		return json({
			ok: true,
			key,
			url: `${publicBaseUrl}/${key.split("/").map(encodeURIComponent).join("/")}`,
			size: file.size,
			mime: file.type || contentTypeFromKey(key),
		});
	},
};

export default worker;

async function deleteObjects(request, env) {
	const body = await request.json().catch(() => ({}));
	const rawKeys = Array.isArray(body.keys) ? body.keys : [body.key];
	const keys = Array.from(
		new Set(rawKeys.map((key) => sanitizeDeleteKey(String(key || ""), env)).filter(Boolean)),
	);

	if (keys.length === 0) {
		return json({ ok: false, error: "Missing key" }, 400);
	}

	if (keys.length > 1000) {
		return json({ ok: false, error: "Too many keys" }, 400);
	}

	await env.IMAGE_BUCKET.delete(keys.length === 1 ? keys[0] : keys);
	return json({ ok: true, deleted: keys.length });
}

function sanitizeKey(value) {
	const key = value.replace(/\\/g, "/").replace(/^\/+/, "");
	if (!key || key.includes("//")) return "";
	if (key.split("/").some((part) => !part || part === "." || part === "..")) return "";
	if (/[\u0000-\u001f\u007f]/.test(key)) return "";
	return key;
}

function sanitizeDeleteKey(value, env) {
	const key = sanitizeKey(value);
	if (!key) return "";
	const articlePrefix = sanitizeKey(env.ARTICLE_KEY_PREFIX || "blog");
	return key.startsWith("album/") ||
		key.startsWith("diary/") ||
		key.startsWith("site/") ||
		(articlePrefix && key.startsWith(`${articlePrefix}/`))
		? key
		: "";
}

function extname(value) {
	const index = value.lastIndexOf(".");
	return index === -1 ? "" : value.slice(index).toLowerCase();
}

function contentTypeFromKey(key) {
	switch (extname(key)) {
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

async function timingSafeTokenEqual(actual, expected) {
	const encoder = new TextEncoder();
	const actualHash = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(actual)));
	const expectedHash = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(expected)));
	let diff = 0;

	for (let index = 0; index < actualHash.length; index += 1) {
		diff |= actualHash[index] ^ expectedHash[index];
	}

	return diff === 0;
}

function json(body, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			"X-Content-Type-Options": "nosniff",
		},
	});
}
