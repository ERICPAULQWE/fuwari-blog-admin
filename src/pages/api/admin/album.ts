import type { APIContext } from "astro";
import { deleteAlbum, readAlbum, saveAlbum } from "@/lib/admin/albums";
import { requireSession } from "@/lib/admin/session";

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		const id = context.url.searchParams.get("id");
		if (!id) {
			return Response.json({ error: "Missing album id" }, { status: 400 });
		}

		return Response.json(await readAlbum(id, session.accessToken));
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to read album" },
			{ status: 500 },
		);
	}
}

export async function PUT(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		const body = await context.request.json();
		if (!body.id || !body.title || !body.date) {
			return Response.json(
				{ error: "Missing required fields: id, title, date" },
				{ status: 400 },
			);
		}

		const result = await saveAlbum(body, session.accessToken);
		return Response.json({ ok: true, ...result });
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to save album" },
			{ status: 500 },
		);
	}
}

export async function DELETE(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		const body = await context.request.json();
		if (!body.id) {
			return Response.json({ error: "Missing album id" }, { status: 400 });
		}

		const result = await deleteAlbum(body.id, session.accessToken);
		return Response.json({ ok: true, ...result });
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to delete album" },
			{ status: 500 },
		);
	}
}
