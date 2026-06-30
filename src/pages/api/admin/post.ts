import type { APIContext } from "astro";
import { readPost, savePost } from "@/lib/admin/content";
import { requireSession } from "@/lib/admin/session";

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		const path = context.url.searchParams.get("path");
		if (!path) {
			return Response.json({ error: "Missing path" }, { status: 400 });
		}

		return Response.json(await readPost(path, session.accessToken));
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to read post" },
			{ status: 500 },
		);
	}
}

export async function PUT(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		const body = await context.request.json();
		if (!body.fileName || !body.frontmatter?.title || !body.frontmatter?.published) {
			return Response.json(
				{ error: "Missing required fields: fileName, title, published" },
				{ status: 400 },
			);
		}

		const result = await savePost(body, session.accessToken);
		return Response.json({ ok: true, ...result });
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to save post" },
			{ status: 500 },
		);
	}
}
