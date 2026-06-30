import type { APIContext } from "astro";
import { uploadMusicFile } from "@/lib/admin/music";
import { requireSession } from "@/lib/admin/session";

export const prerender = false;

export async function POST(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		const form = await context.request.formData();
		const file = form.get("file");

		if (!(file instanceof File)) {
			return Response.json({ error: "Missing music file" }, { status: 400 });
		}

		const music = await uploadMusicFile(file, session.accessToken);
		return Response.json({ ok: true, ...music });
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to upload music file" },
			{ status: 500 },
		);
	}
}
