import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";
import { DIARY_DATA_PATH, getAdminConfig } from "./config";
import {
	readTextFile as readGitHubTextFile,
	writeFile as writeGitHubFile,
} from "./github";
import { deleteImagesFromR2 } from "./r2";

export type AdminDiaryItem = {
	id: number;
	content: string;
	date: string;
	images: string[];
	location?: string;
	mood?: string;
	tags: string[];
	r2Keys?: string[];
};

export type SaveDiaryInput = {
	items: AdminDiaryItem[];
	deleteR2Keys?: string[];
};

function useLocalContent(): boolean {
	return getAdminConfig().contentSource === "local";
}

function dataAbsPath(): string {
	return path.resolve(process.cwd(), DIARY_DATA_PATH);
}

function expressionToValue(node: ts.Expression): unknown {
	if (ts.isStringLiteralLike(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
		return node.text;
	}
	if (ts.isNumericLiteral(node)) {
		return Number(node.text);
	}
	if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
	if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
	if (ts.isArrayLiteralExpression(node)) {
		return node.elements.map((element) =>
			ts.isSpreadElement(element) ? undefined : expressionToValue(element),
		);
	}
	if (ts.isObjectLiteralExpression(node)) {
		return objectLiteralToValue(node);
	}
	return undefined;
}

function propertyNameText(name: ts.PropertyName): string {
	if (ts.isIdentifier(name) || ts.isStringLiteralLike(name) || ts.isNumericLiteral(name)) {
		return name.text;
	}
	return "";
}

function objectLiteralToValue(node: ts.ObjectLiteralExpression): Record<string, unknown> {
	const value: Record<string, unknown> = {};
	for (const property of node.properties) {
		if (!ts.isPropertyAssignment(property)) continue;
		const key = propertyNameText(property.name);
		if (!key) continue;
		value[key] = expressionToValue(property.initializer);
	}
	return value;
}

function findDiaryArray(content: string): ts.ArrayLiteralExpression | null {
	const source = ts.createSourceFile(DIARY_DATA_PATH, content, ts.ScriptTarget.Latest, true);
	let result: ts.ArrayLiteralExpression | null = null;

	const visit = (node: ts.Node) => {
		if (
			ts.isVariableDeclaration(node) &&
			ts.isIdentifier(node.name) &&
			node.name.text === "diaryData" &&
			node.initializer &&
			ts.isArrayLiteralExpression(node.initializer)
		) {
			result = node.initializer;
			return;
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return result;
}

function toStringArray(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value.map((item) => String(item).trim()).filter(Boolean);
}

function optionalString(value: unknown): string | undefined {
	const text = String(value ?? "").trim();
	return text || undefined;
}

function normalizeDiaryItem(value: Record<string, unknown>, fallbackId: number): AdminDiaryItem {
	return {
		id: Number.isFinite(Number(value.id)) ? Number(value.id) : fallbackId,
		content: String(value.content ?? ""),
		date: optionalString(value.date) ?? new Date().toISOString(),
		images: toStringArray(value.images),
		location: optionalString(value.location),
		mood: optionalString(value.mood),
		tags: toStringArray(value.tags),
		r2Keys: toStringArray(value.r2Keys),
	};
}

function parseDiaryItems(content: string): AdminDiaryItem[] {
	const array = findDiaryArray(content);
	if (!array) return [];

	return array.elements
		.map((element, index) => {
			if (!ts.isObjectLiteralExpression(element)) return null;
			return normalizeDiaryItem(objectLiteralToValue(element), index + 1);
		})
		.filter((item): item is AdminDiaryItem => Boolean(item));
}

async function readDiarySource(token: string): Promise<string> {
	if (!useLocalContent()) {
		return (await readGitHubTextFile(DIARY_DATA_PATH, token))?.content ?? "";
	}

	try {
		return await readFile(dataAbsPath(), "utf8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
		throw error;
	}
}

async function writeDiarySource(content: string, token: string): Promise<void> {
	if (!useLocalContent()) {
		await writeGitHubFile(
			DIARY_DATA_PATH,
			Buffer.from(content, "utf8").toString("base64"),
			"chore(admin): update diary data",
			token,
		);
		return;
	}

	await writeFile(dataAbsPath(), content, "utf8");
}

function quote(value: string): string {
	return JSON.stringify(value);
}

function renderStringArray(name: string, values: string[] | undefined, indent: string): string[] {
	if (!values || values.length === 0) return [];
	return [`${indent}${name}: [${values.map(quote).join(", ")}],`];
}

function renderDiaryItems(items: AdminDiaryItem[]): string {
	const normalized = items
		.map((item, index) => normalizeDiaryItem(item as unknown as Record<string, unknown>, index + 1))
		.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
	const entries = normalized.map((item) => {
		const lines = [
			"\t{",
			`\t\tid: ${Number(item.id)},`,
			`\t\tcontent: ${quote(item.content)},`,
			`\t\tdate: ${quote(item.date)},`,
			...renderStringArray("images", item.images, "\t\t"),
			...(item.location ? [`\t\tlocation: ${quote(item.location)},`] : []),
			...(item.mood ? [`\t\tmood: ${quote(item.mood)},`] : []),
			...renderStringArray("tags", item.tags, "\t\t"),
			...renderStringArray("r2Keys", item.r2Keys, "\t\t"),
			"\t}",
		];
		return lines.join("\n");
	});

	return `// 日记数据配置
// 用于管理日记页面的数据

export interface DiaryItem {
\tid: number;
\tcontent: string;
\tdate: string;
\timages?: string[];
\tlocation?: string;
\tmood?: string;
\ttags?: string[];
\tr2Keys?: string[];
}

const diaryData: DiaryItem[] = [
${entries.join(",\n")}
];

export const getDiaryList = (limit?: number) => {
\tconst sortedData = [...diaryData].sort(
\t\t(a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
\t);

\tif (limit && limit > 0) {
\t\treturn sortedData.slice(0, limit);
\t}

\treturn sortedData;
};

export const getAllTags = () => {
\tconst tags = new Set<string>();
\tfor (const item of diaryData) {
\t\tif (item.tags) {
\t\t\tfor (const tag of item.tags) {
\t\t\t\ttags.add(tag);
\t\t\t}
\t\t}
\t}
\treturn Array.from(tags).sort();
};
`;
}

function collectR2Keys(items: AdminDiaryItem[]): string[] {
	return Array.from(
		new Set(items.flatMap((item) => item.r2Keys ?? []).filter(Boolean)),
	);
}

export async function listDiary(token: string): Promise<{ items: AdminDiaryItem[] }> {
	const content = await readDiarySource(token);
	return {
		items: parseDiaryItems(content).sort(
			(a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
		),
	};
}

export async function saveDiary(
	input: SaveDiaryInput,
	token: string,
): Promise<{ path: string; deletedR2: number }> {
	const existing = parseDiaryItems(await readDiarySource(token));
	const nextItems = (input.items ?? []).map((item, index) =>
		normalizeDiaryItem(item as unknown as Record<string, unknown>, index + 1),
	);
	const nextKeys = collectR2Keys(nextItems);
	const removedKeys = [
		...collectR2Keys(existing),
		...(input.deleteR2Keys ?? []),
	].filter((key) => !nextKeys.includes(key));
	const deletedR2 = await deleteImagesFromR2(removedKeys);

	await writeDiarySource(renderDiaryItems(nextItems), token);
	return { path: DIARY_DATA_PATH, deletedR2 };
}
