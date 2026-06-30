import type { APIContext } from "astro";
import { createMarkdownProcessor } from "@astrojs/markdown-remark";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeComponents from "rehype-components";
import rehypeExternalLinks from "rehype-external-links";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import remarkDirective from "remark-directive";
import remarkMath from "remark-math";
import remarkSectionize from "remark-sectionize";
import { AdmonitionComponent } from "@/plugins/rehype-component-admonition.mjs";
import { GithubCardComponent } from "@/plugins/rehype-component-github-card.mjs";
import { rehypeImageWidth } from "@/plugins/rehype-image-width.mjs";
import { rehypeMermaid } from "@/plugins/rehype-mermaid.mjs";
import { rehypeWrapTable } from "@/plugins/rehype-wrap-table.mjs";
import { remarkContent } from "@/plugins/remark-content.mjs";
import { parseDirectiveNode } from "@/plugins/remark-directive-rehype.js";
import { remarkFixGithubAdmonitions } from "@/plugins/remark-fix-github-admonitions.js";
import { remarkMermaid } from "@/plugins/remark-mermaid.js";
import { requireSession } from "@/lib/admin/session";

export const prerender = false;

let rendererPromise: ReturnType<typeof createMarkdownProcessor> | undefined;

type AdmonitionProperties = { title?: string; [key: string]: unknown };

function getRenderer() {
	rendererPromise ??= createMarkdownProcessor({
		remarkPlugins: [
			remarkMath,
			remarkContent,
			remarkFixGithubAdmonitions,
			remarkDirective,
			remarkSectionize,
			parseDirectiveNode as never,
			remarkMermaid,
		],
		rehypePlugins: [
			rehypeKatex,
			[
				rehypeExternalLinks,
				{
					target: "_blank",
					rel: ["nofollow", "noopener", "noreferrer"],
				},
			],
			rehypeSlug,
			rehypeWrapTable,
			rehypeMermaid,
			[
				rehypeComponents,
				{
					components: {
						github: GithubCardComponent,
						note: (x: unknown, y: unknown) =>
							AdmonitionComponent(x as AdmonitionProperties, y as never, "note"),
						tip: (x: unknown, y: unknown) =>
							AdmonitionComponent(x as AdmonitionProperties, y as never, "tip"),
						important: (x: unknown, y: unknown) =>
							AdmonitionComponent(
								x as AdmonitionProperties,
								y as never,
								"important",
							),
						caution: (x: unknown, y: unknown) =>
							AdmonitionComponent(x as AdmonitionProperties, y as never, "caution"),
						warning: (x: unknown, y: unknown) =>
							AdmonitionComponent(x as AdmonitionProperties, y as never, "warning"),
					},
				},
			],
			[
				rehypeAutolinkHeadings,
				{
					behavior: "append",
					properties: {
						className: ["anchor"],
					},
					content: {
						type: "element",
						tagName: "span",
						properties: {
							className: ["anchor-icon"],
							"data-pagefind-ignore": true,
						},
						children: [{ type: "text", value: "#" }],
					},
				},
			],
			rehypeImageWidth,
		],
	});
	return rendererPromise;
}

export async function POST(context: APIContext): Promise<Response> {
	try {
		requireSession(context);
		const body = await context.request.json();
		const renderer = await getRenderer();
		const result = await renderer.render(String(body.markdown ?? ""), {
			frontmatter: body.frontmatter ?? {},
		});

		return Response.json({
			html: result.code,
			metadata: result.metadata,
		});
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{
				error:
					error instanceof Error ? error.message : "Failed to render preview",
			},
			{ status: 500 },
		);
	}
}
