import type { APIContext } from "astro";
import { uploadDiaryImageToR2 } from "@/lib/admin/r2";
import { requireSession } from "@/lib/admin/session";

export const prerender = false;

export async function POST(context: APIContext): Promise<Response> {
	try {
		requireSession(context);
		const form = await context.request.formData();
		const file = form.get("file");

		if (!(file instanceof File)) {
			return Response.json({ error: "Missing image file" }, { status: 400 });
		}

		const image = await uploadDiaryImageToR2(file);
		return Response.json({ ok: true, ...image });
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to upload diary image" },
			{ status: 500 },
		);
	}
}
