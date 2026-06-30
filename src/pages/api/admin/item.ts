import type { APIContext } from "astro";
import { deletePath } from "@/lib/admin/content";
import { requireSession } from "@/lib/admin/session";

export const prerender = false;

export async function DELETE(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		const body = await context.request.json();
		if (!body.path) {
			return Response.json({ error: "Missing path" }, { status: 400 });
		}

		const result = await deletePath(body.path, session.accessToken);
		return Response.json({ ok: true, ...result });
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to delete item" },
			{ status: 500 },
		);
	}
}
