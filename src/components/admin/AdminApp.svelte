<script lang="ts">
	import { onMount } from "svelte";
	import Icon from "@iconify/svelte";
	import OtherAdmin from "./OtherAdmin.svelte";
	import "katex/dist/katex.css";

	type SessionUser = {
		login: string;
		name?: string;
		avatarUrl?: string;
	};

	type TreeItem = {
		path: string;
		type: "blob" | "tree";
		sha?: string;
		size?: number;
	};

	type Asset = TreeItem & {
		name?: string;
		relativePath?: string;
		downloadUrl?: string;
	};

	type AdminPost = {
		title: string;
		path: string;
		folder: string;
		fileName: string;
		collection?: "posts" | "spec";
		root?: string;
		published?: string;
		updated?: string;
		draft?: boolean;
		tags: string[];
		description?: string;
		assets: Asset[];
	};

	type Upload = {
		name: string;
		key: string;
		url: string;
		size?: number;
		mime?: string;
	};

	type AdminAlbumPhoto = {
		id: string;
		src: string;
		thumbnail?: string;
		alt?: string;
		title?: string;
		description?: string;
		tags?: string[];
		date?: string;
		location?: string;
		width?: number;
		height?: number;
		r2Key?: string;
		size?: number;
		mime?: string;
	};

	type AdminAlbum = {
		id: string;
		title: string;
		description?: string;
		cover: string;
		date: string;
		location?: string;
		tags: string[];
		hidden?: boolean;
		password?: string;
		passwordHint?: string;
		layout?: string;
		columns?: number;
		mode?: string;
		photos: AdminAlbumPhoto[];
		path: string;
	};

	type AlbumForm = {
		id: string;
		originalId: string;
		title: string;
		description: string;
		cover: string;
		date: string;
		location: string;
		tags: string[];
		hidden: boolean;
		password: string;
		passwordHint: string;
		layout: string;
		columns: number;
		photos: AdminAlbumPhoto[];
	};

	type AdminDiaryItem = {
		id: number;
		content: string;
		date: string;
		images: string[];
		location?: string;
		mood?: string;
		tags: string[];
		r2Keys?: string[];
	};

	type DiaryForm = {
		id: number;
		content: string;
		date: string;
		location: string;
		mood: string;
		tags: string[];
		images: string[];
		r2Keys: string[];
	};

	type Frontmatter = Record<string, any>;
	type ContentSource = "github" | "local";
	type ThemeMode = "light" | "dark";
	type Workspace = "posts" | "albums" | "diary" | "other";
	type Popover = "color" | "table" | "image" | null;
	type FieldType =
		| "text"
		| "date"
		| "textarea"
		| "checkbox"
		| "tags"
		| "select"
		| "number"
		| "url";

	type FieldConfig = {
		key: string;
		label: string;
		type: FieldType;
		required?: boolean;
		options?: string[];
		placeholder?: string;
		hint?: string;
	};

	type FieldGroup = {
		id: string;
		title: string;
		description: string;
		icon: string;
		fields: string[];
	};

	type FileNode = {
		path: string;
		name: string;
		type: "blob" | "tree";
		size?: number;
		children: FileNode[];
		depth: number;
		expanded?: boolean;
	};

	const fields: FieldConfig[] = [
		{ key: "title", label: "标题", type: "text", required: true },
		{ key: "published", label: "发布时间", type: "date", required: true },
		{ key: "updated", label: "更新时间", type: "date" },
		{ key: "description", label: "摘要", type: "textarea" },
		{ key: "tags", label: "标签", type: "tags", placeholder: "Astro, Markdown, 随笔" },
		{ key: "category", label: "分类", type: "text" },
		{ key: "lang", label: "语言", type: "select", options: ["", "zh_CN", "zh_TW", "en", "ja"] },
		{ key: "draft", label: "草稿", type: "checkbox" },
		{ key: "pinned", label: "置顶", type: "checkbox" },
		{ key: "comment", label: "允许评论", type: "checkbox" },
		{ key: "priority", label: "优先级", type: "number" },
		{ key: "author", label: "作者", type: "text" },
		{ key: "sourceLink", label: "来源链接", type: "url" },
		{ key: "licenseName", label: "许可名称", type: "text" },
		{ key: "licenseUrl", label: "许可链接", type: "url" },
		{ key: "alias", label: "别名", type: "text" },
		{ key: "permalink", label: "固定链接", type: "text" },
		{ key: "hideHomeContent", label: "隐藏首页内容", type: "checkbox" },
		{ key: "encrypted", label: "启用加密", type: "checkbox" },
		{ key: "password", label: "访问密码", type: "text" },
		{ key: "passwordHint", label: "密码提示", type: "text" },
	];

	const fieldMap = Object.fromEntries(fields.map((field) => [field.key, field]));
	const fieldGroups: FieldGroup[] = [
		{
			id: "basic",
			title: "基础属性",
			description: "文章展示、发布时间、摘要与分类。",
			icon: "material-symbols:article-outline-rounded",
			fields: [
				"title",
				"published",
				"updated",
				"description",
				"tags",
				"category",
				"lang",
				"author",
				"draft",
				"pinned",
				"comment",
				"priority",
			],
		},
		{
			id: "links",
			title: "发布与链接",
			description: "自定义链接、来源与许可信息。",
			icon: "material-symbols:link-rounded",
			fields: [
				"alias",
				"permalink",
				"sourceLink",
				"licenseName",
				"licenseUrl",
				"hideHomeContent",
			],
		},
		{
			id: "security",
			title: "加密相关",
			description: "给文章设置访问密码和提示文案。",
			icon: "material-symbols:lock-outline-rounded",
			fields: ["encrypted", "password", "passwordHint"],
		},
	];

	const presetColors = ["#e85d75", "#1f9d8a", "#2563eb", "#d97706", "#7c3aed"];
	const today = () => new Date().toISOString().slice(0, 10);
	const nowLocalInput = () => {
		const date = new Date();
		date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
		return date.toISOString().slice(0, 16);
	};
	const toDateTimeInput = (value: string) => {
		if (!value) return nowLocalInput();
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return value.slice(0, 16);
		date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
		return date.toISOString().slice(0, 16);
	};
	const fromDateTimeInput = (value: string) => {
		const date = new Date(value);
		return Number.isNaN(date.getTime()) ? value : date.toISOString();
	};
	const defaultFrontmatter = (): Frontmatter => ({
		title: "",
		published: today(),
		draft: false,
		description: "",
		image: "",
		tags: [],
		category: "",
		lang: "zh_CN",
		pinned: false,
		comment: true,
	});
	const defaultAlbumForm = (): AlbumForm => ({
		id: "",
		originalId: "",
		title: "",
		description: "",
		cover: "",
		date: today(),
		location: "",
		tags: [],
		hidden: false,
		password: "",
		passwordHint: "",
		layout: "masonry",
		columns: 3,
		photos: [],
	});
	const defaultDiaryForm = (): DiaryForm => ({
		id: Date.now(),
		content: "",
		date: nowLocalInput(),
		location: "",
		mood: "",
		tags: [],
		images: [],
		r2Keys: [],
	});

	let loading = true;
	let saving = false;
	let imageUploading = false;
	let albumUploading = false;
	let diaryUploading = false;
	let message = "";
	let error = "";
	let user: SessionUser | null = null;
	let posts: AdminPost[] = [];
	let items: TreeItem[] = [];
	let albums: AdminAlbum[] = [];
	let diaryItems: AdminDiaryItem[] = [];
	let contentSource: ContentSource = "github";
	let themeMode: ThemeMode = "light";
	let activeWorkspace: Workspace = "posts";
	let selectedPostPath = "";
	let selectedAlbumId = "";
	let selectedDiaryId = 0;
	let filter = "";
	let albumFilter = "";
	let diaryFilter = "";
	let selectedTag = "";
	let albumTagText = "";
	let albumPhotoTagText: Record<string, string> = {};
	let pendingAlbumDeleteKeys: string[] = [];
	let diaryTagText = "";
	let pendingDiaryDeleteKeys: string[] = [];
	let activePanel: "posts" | "files" = "posts";
	let activePopover: Popover = null;
	let metaOpen = true;
	let color = presetColors[0];
	let customColors = ["#0ea5e9", "#22c55e", "#f97316"];
	let imageWidth = 70;
	let tableRows = 3;
	let tableCols = 3;
	let assets: Asset[] = [];
	let uploads: Upload[] = [];
	let deleteAssets: string[] = [];
	let assetMap: Record<string, string> = {};
	let selectedItemPaths: string[] = [];
	let expandedResourcePaths: string[] = ["src/content/posts"];
	let tagText = "";
	let previewHtml = "";
	let previewLoading = false;
	let previewError = "";
	let previewTimer: ReturnType<typeof setTimeout> | undefined;
	let previewRequestId = 0;
	let fileInput: HTMLInputElement;
	let coverInput: HTMLInputElement;
	let albumInput: HTMLInputElement;
	let diaryInput: HTMLInputElement;
	let editor: HTMLTextAreaElement;
	let savedSelection = { start: 0, end: 0 };
	let albumForm = defaultAlbumForm();
	let diaryForm = defaultDiaryForm();

	let form = {
		fileName: "",
		originalPath: "",
		frontmatter: defaultFrontmatter(),
		body: "在这里开始写作。\n\n这是行内公式：$E = mc^2$\n\n$$\n\\int_0^1 x^2 dx = \\frac{1}{3}\n$$\n",
	};

	const hiddenAdminPostPaths = new Set(["src/content/spec/friends.md"]);

	$: visiblePosts = posts.filter((post) => !hiddenAdminPostPaths.has(post.path));

	$: allTags = Array.from(new Set(visiblePosts.flatMap((post) => post.tags))).sort(
		(a, b) => a.localeCompare(b),
	);

	$: filteredPosts = visiblePosts.filter((post) => {
		const keyword = filter.trim().toLowerCase();
		const matchesTag = selectedTag ? post.tags.includes(selectedTag) : true;
		const matchesKeyword = keyword
			? [post.title, post.fileName, post.folder, post.path, post.tags.join(" ")]
					.join(" ")
					.toLowerCase()
					.includes(keyword)
			: true;
		return matchesTag && matchesKeyword;
	});

	$: allAlbumTags = Array.from(new Set(albums.flatMap((album) => album.tags))).sort(
		(a, b) => a.localeCompare(b),
	);

	$: filteredAlbums = albums.filter((album) => {
		const keyword = albumFilter.trim().toLowerCase();
		if (!keyword) return true;
		return [
			album.title,
			album.id,
			album.path,
			album.description ?? "",
			album.location ?? "",
			album.tags.join(" "),
		]
			.join(" ")
			.toLowerCase()
			.includes(keyword);
	});

	$: allDiaryTags = Array.from(new Set(diaryItems.flatMap((item) => item.tags))).sort(
		(a, b) => a.localeCompare(b),
	);

	$: filteredDiaryItems = diaryItems.filter((item) => {
		const keyword = diaryFilter.trim().toLowerCase();
		if (!keyword) return true;
		return [
			String(item.id),
			item.content,
			item.location ?? "",
			item.mood ?? "",
			item.tags.join(" "),
		]
			.join(" ")
			.toLowerCase()
			.includes(keyword);
	});

	$: sourceLabel =
		contentSource === "local" ? "本地 src/content/posts" : "GitHub 仓库";
	$: workspaceTitle =
		activeWorkspace === "albums"
			? "相册工作台"
			: activeWorkspace === "diary"
				? "日记工作台"
				: "文章工作台";
	$: workspaceSourceLabel =
		activeWorkspace === "albums"
			? contentSource === "local"
				? "本地 public/images/albums"
				: "GitHub 相册元数据"
			: activeWorkspace === "diary"
				? contentSource === "local"
					? "本地 src/data/diary.ts"
					: "GitHub 日记数据"
				: sourceLabel;
	$: if (activeWorkspace === "posts") {
		workspaceTitle = "文章工作台";
		workspaceSourceLabel = sourceLabel;
	} else if (activeWorkspace === "albums") {
		workspaceTitle = "相册工作台";
		workspaceSourceLabel =
			contentSource === "local" ? "本地 public/images/albums" : "GitHub 相册元数据";
	} else if (activeWorkspace === "diary") {
		workspaceTitle = "日记工作台";
		workspaceSourceLabel =
			contentSource === "local" ? "本地 src/data/diary.ts" : "GitHub 日记数据";
	} else {
		workspaceTitle = "其他管理";
		workspaceSourceLabel =
			contentSource === "local" ? "本地数据与站点配置" : "GitHub 数据与站点配置";
	}
	$: resourceTree = buildResourceTree(items, filter, expandedResourcePaths);
	$: visibleResourceNodes = flattenResourceTree(resourceTree);
	$: editingSpec = form.originalPath.startsWith("src/content/spec/");
	$: previewCoverUrl = resolveAssetUrl(String(form.frontmatter.image ?? ""));
	$: displayPreviewHtml = applyAssetUrls(previewHtml);

	$: if (user) {
		form.body;
		form.frontmatter.title;
		form.frontmatter.published;
		form.frontmatter.updated;
		form.frontmatter.image;
		tagText;
		schedulePreview();
	}

	function getErrorFromUrl() {
		const code = new URLSearchParams(window.location.search).get("error");
		if (!code) return "";
		const map: Record<string, string> = {
			oauth_state: "登录状态校验失败，请重新登录。",
			forbidden: "此 GitHub 用户不在允许列表中。",
			oauth_failed: "GitHub 登录失败，请检查 OAuth 配置。",
		};
		return map[code] ?? "登录失败。";
	}

	async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
		const response = await fetch(url, {
			...options,
			headers: {
				"Content-Type": "application/json",
				...(options?.headers ?? {}),
			},
		});

		if (response.status === 401) {
			user = null;
			throw new Error("请先登录后台。");
		}
		if (!response.ok) {
			const data = await response.json().catch(() => ({}));
			throw new Error(data.error ?? `请求失败：${response.status}`);
		}
		return (await response.json()) as T;
	}

	async function loadSession() {
		loading = true;
		error = getErrorFromUrl();
		try {
			const data = await requestJson<{
				authenticated: boolean;
				user: SessionUser | null;
			}>("/api/admin/session/");
			user = data.user;
			if (data.authenticated) {
				await Promise.all([loadPosts(), loadAlbums(), loadDiary()]);
			}
		} catch (err) {
			error = err instanceof Error ? err.message : "后台初始化失败。";
		} finally {
			loading = false;
		}
	}

	async function loadPosts() {
		const data = await requestJson<{
			posts: AdminPost[];
			items: TreeItem[];
			source: ContentSource;
		}>("/api/admin/posts/");
		posts = data.posts;
		items = data.items;
		contentSource = data.source;
		selectedItemPaths = [];
	}

	async function loadAlbums() {
		const data = await requestJson<{
			albums: AdminAlbum[];
			source: ContentSource;
		}>("/api/admin/albums/");
		albums = data.albums;
		contentSource = data.source;
	}

	async function loadDiary() {
		const data = await requestJson<{
			items: AdminDiaryItem[];
			source: ContentSource;
		}>("/api/admin/diary/");
		diaryItems = data.items;
		contentSource = data.source;
	}

	function newPost() {
		selectedPostPath = "";
		assets = [];
		uploads = [];
		deleteAssets = [];
		assetMap = {};
		selectedItemPaths = [];
		tagText = "";
		metaOpen = true;
		form = {
			fileName: "",
			originalPath: "",
			frontmatter: defaultFrontmatter(),
			body: "",
		};
		message = "已创建空白文章。";
	}

	function switchWorkspace(workspace: Workspace) {
		activeWorkspace = workspace;
		message = "";
		error = "";
		if (workspace === "albums" && albums.length === 0) {
			loadAlbums().catch((err) => {
				error = err instanceof Error ? err.message : "读取相册失败。";
			});
		}
		if (workspace === "diary" && diaryItems.length === 0) {
			loadDiary().catch((err) => {
				error = err instanceof Error ? err.message : "读取日记失败。";
			});
		}
	}

	function newAlbum() {
		selectedAlbumId = "";
		albumForm = defaultAlbumForm();
		albumTagText = "";
		albumPhotoTagText = {};
		pendingAlbumDeleteKeys = [];
		message = "已创建空白相册。";
	}

	function syncAlbumPhotoTags(photos: AdminAlbumPhoto[]) {
		albumPhotoTagText = Object.fromEntries(
			photos.map((photo) => [photo.id, (photo.tags ?? []).join(", ")]),
		);
	}

	function normalizeAlbumPhotos(photos: AdminAlbumPhoto[]) {
		return photos.map((photo, index) => {
			const tagTextValue = albumPhotoTagText[photo.id] ?? (photo.tags ?? []).join(", ");
			return {
				...photo,
				id: photo.id || `photo-${Date.now()}-${index}`,
				tags: tagTextValue
					.split(",")
					.map((item) => item.trim())
					.filter(Boolean),
			};
		});
	}

	async function editAlbum(id: string) {
		loading = true;
		try {
			const album = await requestJson<AdminAlbum>(
				`/api/admin/album/?id=${encodeURIComponent(id)}`,
			);
			selectedAlbumId = album.id;
			albumForm = {
				...defaultAlbumForm(),
				id: album.id,
				originalId: album.id,
				title: album.title,
				description: album.description ?? "",
				cover: album.cover ?? "",
				date: album.date,
				location: album.location ?? "",
				tags: album.tags ?? [],
				hidden: Boolean(album.hidden),
				password: album.password ?? "",
				passwordHint: album.passwordHint ?? "",
				layout: album.layout ?? "masonry",
				columns: album.columns ?? 3,
				photos: album.photos ?? [],
			};
			albumTagText = albumForm.tags.join(", ");
			syncAlbumPhotoTags(albumForm.photos);
			pendingAlbumDeleteKeys = [];
			message = `正在编辑相册：${album.path}`;
		} catch (err) {
			error = err instanceof Error ? err.message : "读取相册失败。";
		} finally {
			loading = false;
		}
	}

	function newDiary() {
		selectedDiaryId = 0;
		diaryForm = defaultDiaryForm();
		diaryTagText = "";
		pendingDiaryDeleteKeys = [];
		message = "已创建空白日记。";
	}

	function editDiary(id: number) {
		const item = diaryItems.find((diary) => diary.id === id);
		if (!item) return;
		selectedDiaryId = item.id;
		diaryForm = {
			id: item.id,
			content: item.content,
			date: toDateTimeInput(item.date),
			location: item.location ?? "",
			mood: item.mood ?? "",
			tags: item.tags ?? [],
			images: item.images ?? [],
			r2Keys: item.r2Keys ?? [],
		};
		diaryTagText = diaryForm.tags.join(", ");
		pendingDiaryDeleteKeys = [];
		message = `正在编辑日记：${item.id}`;
	}

	function cleanDiaryForm(): AdminDiaryItem {
		return {
			id: Number(diaryForm.id) || Date.now(),
			content: diaryForm.content.trim(),
			date: fromDateTimeInput(diaryForm.date),
			images: diaryForm.images,
			location: diaryForm.location.trim() || undefined,
			mood: diaryForm.mood.trim() || undefined,
			tags: tagsFromValue(diaryTagText),
			r2Keys: diaryForm.r2Keys,
		};
	}

	function validateDiaryForm() {
		if (!diaryForm.content.trim()) {
			throw new Error("日记内容是必填字段。");
		}
		if (!diaryForm.date) {
			throw new Error("日记时间是必填字段。");
		}
	}

	async function editPost(path: string) {
		loading = true;
		try {
			const post = await requestJson<{
				path: string;
				fileName: string;
				collection?: "posts" | "spec";
				frontmatter: Frontmatter;
				body: string;
				assets: Asset[];
			}>(`/api/admin/post/?path=${encodeURIComponent(path)}`);

			selectedPostPath = post.path;
			assets = post.assets;
			uploads = [];
			deleteAssets = [];
			assetMap = {};
			for (const asset of post.assets) {
				if (asset.relativePath && asset.downloadUrl) {
					assetMap[asset.relativePath] = asset.downloadUrl;
					assetMap[asset.relativePath.replace(/^\.\//, "")] = asset.downloadUrl;
				}
			}
			form = {
				fileName: post.fileName,
				originalPath: post.path,
				frontmatter:
					post.collection === "spec"
						? { ...post.frontmatter }
						: {
								...defaultFrontmatter(),
								...post.frontmatter,
							},
				body: post.body,
			};
			tagText = Array.isArray(form.frontmatter.tags)
				? form.frontmatter.tags.join(", ")
				: "";
			message = `正在编辑：${post.path}`;
		} catch (err) {
			error = err instanceof Error ? err.message : "读取文章失败。";
		} finally {
			loading = false;
		}
	}

	function tagsFromText() {
		return tagText
			.split(",")
			.map((item) => item.trim())
			.filter(Boolean);
	}

	function frontmatterForPreview() {
		return {
			...form.frontmatter,
			tags: tagsFromText(),
		};
	}

	function cleanFrontmatter() {
		const frontmatter: Frontmatter = {};
		for (const field of fields) {
			const value = form.frontmatter[field.key];
			if (field.required) {
				if (!editingSpec || (value !== "" && value !== undefined && value !== null)) {
					frontmatter[field.key] = value;
				}
				continue;
			}
			if (field.type === "checkbox") {
				if (value !== undefined) frontmatter[field.key] = Boolean(value);
				continue;
			}
			if (field.type === "tags") {
				const tags = tagsFromText();
				if (tags.length > 0 || !editingSpec) frontmatter.tags = tags;
				continue;
			}
			if (value !== "" && value !== undefined && value !== null) {
				frontmatter[field.key] =
					field.type === "number" ? Number(value) : value;
			}
		}
		if (form.frontmatter.image) {
			frontmatter.image = form.frontmatter.image;
		}
		return frontmatter;
	}

	function validateForm() {
		if (editingSpec) {
			if (!form.originalPath.startsWith("src/content/spec/")) {
				throw new Error("特殊内容只能原位保存，不能新建到 spec。");
			}
			return;
		}
		if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(form.fileName.trim())) {
			throw new Error("文件夹名只能使用英文字母、数字、连字符或下划线。");
		}
		if (!form.frontmatter.title?.trim()) {
			throw new Error("标题是必填字段。");
		}
		if (!form.frontmatter.published) {
			throw new Error("发布时间是必填字段。");
		}
	}

	async function publishPost() {
		try {
			validateForm();
			saving = true;
			error = "";
			message = editingSpec
				? "正在保存特殊内容..."
				: contentSource === "local"
					? "正在保存到本地文件..."
					: "正在提交到 GitHub...";
			const result = await requestJson<{ path: string }>("/api/admin/post/", {
				method: "PUT",
				body: JSON.stringify({
					fileName: form.fileName.trim(),
					originalPath: form.originalPath,
					frontmatter: cleanFrontmatter(),
					body: form.body,
					uploads: [],
					deleteAssets,
				}),
			});
			message = `${editingSpec ? "已保存" : "已发布"}：${result.path}`;
			await loadPosts();
			await editPost(result.path);
		} catch (err) {
			error = err instanceof Error ? err.message : "发布失败。";
		} finally {
			saving = false;
		}
	}

	async function deleteItem(path: string) {
		const target = contentSource === "local" ? "本地文件" : "GitHub 仓库内容";
		if (!confirm(`确定删除 ${path} 吗？此操作会删除${target}。`)) return;
		try {
			loading = true;
			const result = await requestJson<{ deleted?: number; deletedR2?: number }>("/api/admin/item/", {
				method: "DELETE",
				body: JSON.stringify({ path }),
			});
			message = `已删除：${path}${result.deletedR2 ? `，同步删除 ${result.deletedR2} 个 R2 对象` : ""}`;
			if (selectedPostPath === path || selectedPostPath.startsWith(`${path}/`)) {
				newPost();
			}
			await loadPosts();
		} catch (err) {
			error = err instanceof Error ? err.message : "删除失败。";
		} finally {
			loading = false;
		}
	}

	async function deleteCurrentPost() {
		const path = currentPostFolder();
		if (!path) return;
		await deleteItem(path);
	}

	async function deleteSelectedItems() {
		if (selectedItemPaths.length === 0) return;
		const targets = normalizedDeleteTargets(selectedItemPaths);
		if (!confirm(`确定删除选中的 ${targets.length} 项吗？`)) return;
		try {
			loading = true;
			let deletedR2 = 0;
			for (const path of targets) {
				const result = await requestJson<{ deleted?: number; deletedR2?: number }>("/api/admin/item/", {
					method: "DELETE",
					body: JSON.stringify({ path }),
				});
				deletedR2 += Number(result.deletedR2 ?? 0);
			}
			message = `已删除 ${targets.length} 项${deletedR2 ? `，同步删除 ${deletedR2} 个 R2 对象` : ""}。`;
			selectedItemPaths = [];
			await loadPosts();
		} catch (err) {
			error = err instanceof Error ? err.message : "批量删除失败。";
		} finally {
			loading = false;
		}
	}

	function currentPostFolder() {
		if (editingSpec) return "";
		if (form.fileName) return `src/content/posts/${form.fileName}`;
		if (!selectedPostPath) return "";
		return selectedPostPath.replace(/\/[^/]+$/, "");
	}

	function markAssetForDelete(path: string) {
		deleteAssets = [...new Set([...deleteAssets, path])];
		assets = assets.filter((asset) => asset.path !== path);
		const name = path.split("/").pop() ?? path;
		if (
			form.frontmatter.image === `./${name}` ||
			form.frontmatter.image === name
		) {
			form.frontmatter.image = "";
		}
		message = "图片已标记删除，发布后生效。";
	}

	function editorSelection() {
		const canReadLiveSelection = typeof document !== "undefined" && document.activeElement === editor;
		const start = canReadLiveSelection
			? (editor?.selectionStart ?? form.body.length)
			: savedSelection.start;
		const end = canReadLiveSelection ? (editor?.selectionEnd ?? start) : savedSelection.end;
		return { start, end, selected: form.body.slice(start, end) };
	}

	function rememberEditorSelection() {
		if (!editor) return;
		savedSelection = {
			start: editor.selectionStart ?? 0,
			end: editor.selectionEnd ?? editor.selectionStart ?? 0,
		};
	}

	function replaceSelection(
		replacement: string,
		selectStartOffset = replacement.length,
		selectEndOffset = selectStartOffset,
	) {
		const { start, end } = editorSelection();
		form.body = form.body.slice(0, start) + replacement + form.body.slice(end);
		savedSelection = {
			start: start + selectStartOffset,
			end: start + selectEndOffset,
		};
		requestAnimationFrame(() => {
			editor?.focus();
			if (!editor) return;
			editor.selectionStart = savedSelection.start;
			editor.selectionEnd = savedSelection.end;
		});
	}

	function wrapSelection(before: string, after = "", placeholder = "") {
		const { selected } = editorSelection();
		const text = selected || placeholder;
		replaceSelection(
			before + text + after,
			before.length,
			before.length + text.length,
		);
	}

	function insertBlock(block: string) {
		const { start } = editorSelection();
		const prefix = start > 0 && !form.body.slice(0, start).endsWith("\n") ? "\n" : "";
		replaceSelection(prefix + block, prefix.length + block.length);
	}

	function transformSelectedLines(
		transform: (line: string, index: number) => string,
	) {
		const { start, end } = editorSelection();
		const lineStart = form.body.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
		const nextBreak = form.body.indexOf("\n", end);
		const lineEnd = nextBreak === -1 ? form.body.length : nextBreak;
		const segment = form.body.slice(lineStart, lineEnd);
		const next = segment.split("\n").map(transform).join("\n");
		form.body = form.body.slice(0, lineStart) + next + form.body.slice(lineEnd);
		savedSelection = {
			start: lineStart,
			end: lineStart + next.length,
		};
		requestAnimationFrame(() => {
			editor?.focus();
			if (!editor) return;
			editor.selectionStart = savedSelection.start;
			editor.selectionEnd = savedSelection.end;
		});
	}

	function indentSelection() {
		const { selected } = editorSelection();
		if (!selected.includes("\n")) {
			replaceSelection("\t");
			return;
		}
		transformSelectedLines((line) => `\t${line}`);
	}

	function outdentSelection() {
		transformSelectedLines((line) => line.replace(/^(\t| {2,4})/, ""));
	}

	function applyColor(nextColor = color) {
		color = nextColor;
		wrapSelection(
			`<span style="color: ${nextColor}">`,
			"</span>",
			"选中的文字",
		);
		activePopover = null;
	}

	function insertTable(rows = tableRows, cols = tableCols) {
		const headers = Array.from({ length: cols }, (_, index) => `列 ${index + 1}`);
		const body = Array.from({ length: rows }, () =>
			Array.from({ length: cols }, () => "内容"),
		);
		const table = [
			`| ${headers.join(" | ")} |`,
			`| ${headers.map(() => "---").join(" | ")} |`,
			...body.map((row) => `| ${row.join(" | ")} |`),
			"",
			"",
		].join("\n");
		insertBlock(table);
		activePopover = null;
	}

	function toolbar(action: string) {
		const actions: Record<string, () => void> = {
			h1: () => insertBlock("# 标题\n\n"),
			h2: () => insertBlock("## 标题\n\n"),
			h3: () => insertBlock("### 标题\n\n"),
			bold: () => wrapSelection("**", "**", "加粗文字"),
			italic: () => wrapSelection("*", "*", "斜体文字"),
			strike: () => wrapSelection("~~", "~~", "删除线文字"),
			quote: () => transformSelectedLines((line) => `> ${line || "引用内容"}`),
			bullet: () => transformSelectedLines((line) => `- ${line || "列表项"}`),
			ordered: () =>
				transformSelectedLines((line, index) => `${index + 1}. ${line || "列表项"}`),
			task: () => transformSelectedLines((line) => `- [ ] ${line || "待办事项"}`),
			indent: indentSelection,
			outdent: outdentSelection,
			link: () => wrapSelection("[", "](https://example.com)", "链接文字"),
			hr: () => insertBlock("---\n\n"),
			inlineMath: () => wrapSelection("$", "$", "E = mc^2"),
			blockMath: () => insertBlock("$$\n\\int_0^1 x^2 dx = \\frac{1}{3}\n$$\n\n"),
			code: () => insertBlock("```ts\nconsole.log('hello mizuki')\n```\n\n"),
		};
		actions[action]?.();
		activePopover = null;
	}

	function togglePopover(popover: Exclude<Popover, null>) {
		rememberEditorSelection();
		activePopover = activePopover === popover ? null : popover;
	}

	function handleToolbarMouseDown(event: MouseEvent) {
		const target = event.target;
		if (target instanceof Element && target.closest("input, select, textarea, label")) {
			return;
		}
		event.preventDefault();
		rememberEditorSelection();
	}

	function closePopoverOnOutsideClick(event: MouseEvent) {
		const target = event.target;
		if (target instanceof Element && target.closest(".toolbar")) return;
		activePopover = null;
	}

	function resolvedThemeMode(): ThemeMode {
		if (typeof window === "undefined") return "light";
		const theme = window.localStorage.getItem("theme") ?? "auto";
		const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
		return theme === "dark" || (theme === "auto" && prefersDark) ? "dark" : "light";
	}

	function syncThemeClass(mode = resolvedThemeMode()) {
		if (typeof window === "undefined") return;
		themeMode = mode;
		document.documentElement.classList.toggle("dark", mode === "dark");
	}

	function toggleThemeMode() {
		if (typeof window === "undefined") return;
		const nextMode: ThemeMode = themeMode === "dark" ? "light" : "dark";
		window.localStorage.setItem("theme", nextMode);
		syncThemeClass(nextMode);
	}

	async function uploadImageFile(file: File): Promise<Upload> {
		const formData = new FormData();
		formData.set("file", file, file.name.replace(/\s+/g, "-"));
		const response = await fetch("/api/admin/image/", {
			method: "POST",
			body: formData,
		});

		if (response.status === 401) {
			user = null;
			throw new Error("请先登录后台。");
		}
		if (!response.ok) {
			const data = await response.json().catch(() => ({}));
			throw new Error(data.error ?? `图片上传失败：${response.status}`);
		}

		const data = (await response.json()) as Upload;
		return {
			name: file.name.replace(/\s+/g, "-"),
			key: data.key,
			url: data.url,
			size: data.size,
			mime: data.mime,
		};
	}

	function photoId() {
		if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
			return `photo-${crypto.randomUUID()}`;
		}
		return `photo-${Date.now()}-${Math.random().toString(16).slice(2)}`;
	}

	function tagsFromValue(value: string) {
		return value
			.split(",")
			.map((item) => item.trim())
			.filter(Boolean);
	}

	async function uploadAlbumImageFile(file: File): Promise<AdminAlbumPhoto> {
		const formData = new FormData();
		const safeName = file.name.replace(/\s+/g, "-");
		formData.set("file", file, safeName);
		const response = await fetch("/api/admin/album-image/", {
			method: "POST",
			body: formData,
		});

		if (response.status === 401) {
			user = null;
			throw new Error("请先登录后台。");
		}
		if (!response.ok) {
			const data = await response.json().catch(() => ({}));
			throw new Error(data.error ?? `相册图片上传失败：${response.status}`);
		}

		const data = (await response.json()) as Upload;
		const title = safeName.replace(/\.[^.]+$/, "");
		return {
			id: photoId(),
			src: data.url,
			thumbnail: data.url,
			alt: title,
			title,
			tags: [],
			date: albumForm.date || today(),
			r2Key: data.key,
			size: data.size,
			mime: data.mime,
		};
	}

	async function uploadDiaryImageFile(file: File): Promise<Upload> {
		const formData = new FormData();
		const safeName = file.name.replace(/\s+/g, "-");
		formData.set("file", file, safeName);
		const response = await fetch("/api/admin/diary-image/", {
			method: "POST",
			body: formData,
		});

		if (response.status === 401) {
			user = null;
			throw new Error("请先登录后台。");
		}
		if (!response.ok) {
			const data = await response.json().catch(() => ({}));
			throw new Error(data.error ?? `日记图片上传失败：${response.status}`);
		}

		const data = (await response.json()) as Upload;
		return {
			name: safeName,
			key: data.key,
			url: data.url,
			size: data.size,
			mime: data.mime,
		};
	}

	async function addAlbumImages(event: Event) {
		const input = event.target as HTMLInputElement;
		const files = Array.from(input.files ?? []);
		if (files.length === 0) return;
		albumUploading = true;
		error = "";

		try {
			const photos = await Promise.all(files.map(uploadAlbumImageFile));
			albumForm = {
				...albumForm,
				cover: albumForm.cover || photos[0]?.src || "",
				photos: [...albumForm.photos, ...photos],
			};
			albumPhotoTagText = {
				...albumPhotoTagText,
				...Object.fromEntries(photos.map((photo) => [photo.id, ""])),
			};
			message = `已上传 ${photos.length} 张相册图片到 R2。`;
		} catch (err) {
			error = err instanceof Error ? err.message : "相册图片上传失败。";
		} finally {
			albumUploading = false;
			input.value = "";
		}
	}

	async function addDiaryImages(event: Event) {
		const input = event.target as HTMLInputElement;
		const files = Array.from(input.files ?? []);
		if (files.length === 0) return;
		diaryUploading = true;
		error = "";

		try {
			const uploads = await Promise.all(files.map(uploadDiaryImageFile));
			diaryForm = {
				...diaryForm,
				images: [...diaryForm.images, ...uploads.map((upload) => upload.url)],
				r2Keys: [...diaryForm.r2Keys, ...uploads.map((upload) => upload.key)],
			};
			message = `已上传 ${uploads.length} 张日记图片到 R2。`;
		} catch (err) {
			error = err instanceof Error ? err.message : "日记图片上传失败。";
		} finally {
			diaryUploading = false;
			input.value = "";
		}
	}

	function setAlbumCover(src: string) {
		albumForm = { ...albumForm, cover: src };
	}

	function updateAlbumPhoto(id: string, patch: Partial<AdminAlbumPhoto>) {
		albumForm = {
			...albumForm,
			photos: albumForm.photos.map((photo) =>
				photo.id === id ? { ...photo, ...patch } : photo,
			),
		};
	}

	function updateAlbumPhotoTags(id: string, value: string) {
		albumPhotoTagText = { ...albumPhotoTagText, [id]: value };
		updateAlbumPhoto(id, { tags: tagsFromValue(value) });
	}

	function removeAlbumPhoto(photo: AdminAlbumPhoto) {
		const nextPhotos = albumForm.photos.filter((item) => item.id !== photo.id);
		if (photo.r2Key) {
			pendingAlbumDeleteKeys = [...new Set([...pendingAlbumDeleteKeys, photo.r2Key])];
		}
		const { [photo.id]: _removed, ...nextTags } = albumPhotoTagText;
		albumPhotoTagText = nextTags;
		albumForm = {
			...albumForm,
			cover: albumForm.cover === photo.src ? nextPhotos[0]?.src || "" : albumForm.cover,
			photos: nextPhotos,
		};
		message = photo.r2Key
			? "图片已移出相册，保存后会同步删除 R2 对象。"
			: "图片已移出相册。";
	}

	function removeDiaryImage(index: number) {
		const key = diaryForm.r2Keys[index];
		if (key) {
			pendingDiaryDeleteKeys = [...new Set([...pendingDiaryDeleteKeys, key])];
		}
		diaryForm = {
			...diaryForm,
			images: diaryForm.images.filter((_, itemIndex) => itemIndex !== index),
			r2Keys: diaryForm.r2Keys.filter((_, itemIndex) => itemIndex !== index),
		};
		message = key ? "图片已移出日记，保存后会同步删除 R2 对象。" : "图片已移出日记。";
	}

	function validateAlbumForm() {
		if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(albumForm.id.trim())) {
			throw new Error("相册 ID 只能使用英文字母、数字、连字符或下划线。");
		}
		if (!albumForm.title.trim()) {
			throw new Error("相册标题是必填字段。");
		}
		if (!albumForm.date) {
			throw new Error("相册日期是必填字段。");
		}
	}

	async function saveAlbum() {
		try {
			validateAlbumForm();
			saving = true;
			error = "";
			const photos = normalizeAlbumPhotos(albumForm.photos);
			const result = await requestJson<{ id: string; path: string; deletedR2: number }>(
				"/api/admin/album/",
				{
					method: "PUT",
					body: JSON.stringify({
						...albumForm,
						id: albumForm.id.trim(),
						originalId: albumForm.originalId || albumForm.id.trim(),
						title: albumForm.title.trim(),
						tags: tagsFromValue(albumTagText),
						columns: Number(albumForm.columns) || 3,
						photos,
						deleteR2Keys: pendingAlbumDeleteKeys,
					}),
				},
			);
			message = `相册已保存：${result.path}${result.deletedR2 ? `，已同步删除 ${result.deletedR2} 个 R2 对象` : ""}`;
			pendingAlbumDeleteKeys = [];
			await loadAlbums();
			await editAlbum(result.id);
		} catch (err) {
			error = err instanceof Error ? err.message : "保存相册失败。";
		} finally {
			saving = false;
		}
	}

	async function deleteAlbumById(id: string) {
		if (!confirm(`确定删除相册 ${id} 吗？此操作会删除相册元数据，并同步删除已记录的 R2 图片。`)) return;
		try {
			loading = true;
			const result = await requestJson<{ deleted: number; deletedR2: number }>(
				"/api/admin/album/",
				{
					method: "DELETE",
					body: JSON.stringify({ id }),
				},
			);
			message = `已删除相册 ${id}，同步删除 ${result.deletedR2} 个 R2 对象。`;
			if (selectedAlbumId === id || albumForm.originalId === id) {
				newAlbum();
			}
			await loadAlbums();
		} catch (err) {
			error = err instanceof Error ? err.message : "删除相册失败。";
		} finally {
			loading = false;
		}
	}

	async function deleteCurrentAlbum() {
		const id = albumForm.originalId || selectedAlbumId;
		if (!id) return;
		await deleteAlbumById(id);
	}

	async function saveDiary() {
		try {
			validateDiaryForm();
			saving = true;
			error = "";
			const item = cleanDiaryForm();
			if (!selectedDiaryId && diaryItems.some((diary) => diary.id === item.id)) {
				item.id = Date.now();
			}
			const nextItems = diaryItems.some((diary) => diary.id === selectedDiaryId || diary.id === item.id)
				? diaryItems.map((diary) =>
						diary.id === selectedDiaryId || diary.id === item.id ? item : diary,
					)
				: [item, ...diaryItems];
			const result = await requestJson<{ path: string; deletedR2: number }>(
				"/api/admin/diary/",
				{
					method: "PUT",
					body: JSON.stringify({
						items: nextItems,
						deleteR2Keys: pendingDiaryDeleteKeys,
					}),
				},
			);
			message = `日记已保存：${result.path}${result.deletedR2 ? `，已同步删除 ${result.deletedR2} 个 R2 对象` : ""}`;
			pendingDiaryDeleteKeys = [];
			await loadDiary();
			selectedDiaryId = item.id;
			editDiary(item.id);
		} catch (err) {
			error = err instanceof Error ? err.message : "保存日记失败。";
		} finally {
			saving = false;
		}
	}

	async function deleteCurrentDiary() {
		const id = selectedDiaryId || diaryForm.id;
		if (!id) return;
		await deleteDiaryById(id, diaryForm.r2Keys);
	}

	async function deleteDiaryById(id: number, r2Keys: string[] = []) {
		if (!confirm(`确定删除日记 ${id} 吗？此操作会同步删除已记录的 R2 图片。`)) return;
		try {
			saving = true;
			error = "";
			const target = diaryItems.find((item) => item.id === id);
			const includePendingKeys = selectedDiaryId === id || diaryForm.id === id;
			const deleteKeys = [
				...(includePendingKeys ? pendingDiaryDeleteKeys : []),
				...(r2Keys.length ? r2Keys : target?.r2Keys ?? []),
			];
			const nextItems = diaryItems.filter((item) => item.id !== id);
			const result = await requestJson<{ path: string; deletedR2: number }>(
				"/api/admin/diary/",
				{
					method: "PUT",
					body: JSON.stringify({
						items: nextItems,
						deleteR2Keys: deleteKeys,
					}),
				},
			);
			message = `已删除日记 ${id}${result.deletedR2 ? `，同步删除 ${result.deletedR2} 个 R2 对象` : ""}。`;
			if (selectedDiaryId === id || diaryForm.id === id) {
				newDiary();
			}
			await loadDiary();
		} catch (err) {
			error = err instanceof Error ? err.message : "删除日记失败。";
		} finally {
			saving = false;
		}
	}

	function addUpload(upload: Upload) {
		uploads = [...uploads.filter((item) => item.url !== upload.url), upload];
		assetMap = {
			...assetMap,
			[upload.url]: upload.url,
		};
	}

	function removeUpload(name: string) {
		uploads = uploads.filter((item) => item.name !== name);
	}

	async function addImages(event: Event) {
		const input = event.target as HTMLInputElement;
		const files = Array.from(input.files ?? []);
		if (files.length === 0) return;
		imageUploading = true;
		error = "";

		try {
			const nextUploads = await Promise.all(files.map(uploadImageFile));
			for (const upload of nextUploads) {
				addUpload(upload);
				insertBlock(`![${upload.name} w-${imageWidth}%](${upload.url})\n\n`);
			}
			message = `已上传 ${nextUploads.length} 张图片到图床。`;
			activePopover = null;
		} catch (err) {
			error = err instanceof Error ? err.message : "图片上传失败。";
		} finally {
			imageUploading = false;
			input.value = "";
		}
	}

	async function addCoverImage(event: Event) {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		imageUploading = true;
		error = "";

		try {
			const upload = await uploadImageFile(file);
			addUpload(upload);
			form.frontmatter.image = upload.url;
			message = `封面图已上传到图床：${upload.name}`;
		} catch (err) {
			error = err instanceof Error ? err.message : "封面图上传失败。";
		} finally {
			imageUploading = false;
			input.value = "";
		}
	}

	function resolveAssetUrl(value: string) {
		if (!value) return "";
		if (/^(https?:|data:|\/)/.test(value)) return value;
		const normalized = value.startsWith("./") ? value : `./${value}`;
		return assetMap[normalized] ?? assetMap[value] ?? "";
	}

	function applyAssetUrls(html: string) {
		let output = html;
		for (const [relative, url] of Object.entries(assetMap)) {
			output = output.replaceAll(`src="${relative}"`, `src="${url}"`);
			if (relative.startsWith("./")) {
				output = output.replaceAll(
					`src="${relative.slice(2)}"`,
					`src="${url}"`,
				);
			}
		}
		return output;
	}

	function schedulePreview() {
		if (previewTimer) clearTimeout(previewTimer);
		previewTimer = setTimeout(renderServerPreview, 320);
	}

	async function renderServerPreview() {
		const requestId = (previewRequestId += 1);
		previewLoading = true;
		try {
			const data = await requestJson<{ html: string }>("/api/admin/preview/", {
				method: "POST",
				body: JSON.stringify({
					markdown: form.body,
					frontmatter: frontmatterForPreview(),
				}),
			});
			if (requestId === previewRequestId) {
				previewHtml = data.html;
				previewError = "";
			}
		} catch (err) {
			if (requestId === previewRequestId) {
				previewError =
					err instanceof Error ? err.message : "实时预览渲染失败。";
			}
		} finally {
			if (requestId === previewRequestId) {
				previewLoading = false;
			}
		}
	}

	function buildResourceTree(
		treeItems: TreeItem[],
		keyword: string,
		expandedPaths: string[],
	): FileNode {
		const rootPath = "src/content/posts";
		const normalizedKeyword = keyword.trim().toLowerCase();
		const nodes = new Map<string, FileNode>();
		const depthOf = (targetPath: string) =>
			targetPath.slice(rootPath.length).split("/").filter(Boolean).length;
		const root: FileNode = {
			path: rootPath,
			name: rootPath,
			type: "tree",
			children: [],
			depth: 0,
			expanded: true,
		};
		nodes.set(rootPath, root);

		const ensureNode = (
			targetPath: string,
			type: TreeItem["type"] = "tree",
			size: number | undefined = undefined,
		) => {
			if (!targetPath || !targetPath.startsWith(rootPath)) return root;
			const existing = nodes.get(targetPath);
			if (existing) {
				existing.type = type;
				existing.size = size;
				existing.expanded =
					targetPath === rootPath ||
					expandedPaths.includes(targetPath) ||
					Boolean(normalizedKeyword);
				return existing;
			}

			const parentPath = targetPath.replace(/\/[^/]+$/, "");
			const parent = ensureNode(parentPath || rootPath);
			const node: FileNode = {
				path: targetPath,
				name: targetPath === rootPath ? rootPath : itemName(targetPath),
				type,
				size,
				children: [],
				depth: depthOf(targetPath),
				expanded:
					targetPath === rootPath ||
					expandedPaths.includes(targetPath) ||
					Boolean(normalizedKeyword),
			};
			nodes.set(targetPath, node);
			if (!parent.children.some((child) => child.path === targetPath)) {
				parent.children = [...parent.children, node];
			}
			return node;
		};

		for (const item of treeItems) {
			if (item.path === rootPath || item.path.startsWith(`${rootPath}/`)) {
				ensureNode(item.path, item.type, item.size);
			}
		}

		for (const node of nodes.values()) {
			node.children = node.children.sort((a, b) => {
				if (a.type !== b.type) return a.type === "tree" ? -1 : 1;
				return a.name.localeCompare(b.name);
			});
		}

		const filterNode = (node: FileNode): FileNode | null => {
			if (!normalizedKeyword) return node;
			const children = node.children
				.map(filterNode)
				.filter((child): child is FileNode => Boolean(child));
			const matches = [node.name, node.path]
				.join(" ")
				.toLowerCase()
				.includes(normalizedKeyword);
			if (matches || children.length > 0) {
				return { ...node, children, expanded: true };
			}
			return null;
		};

		return filterNode(root) ?? { ...root, children: [] };
	}

	function flattenResourceTree(node: FileNode): FileNode[] {
		const children = node.expanded ? node.children.flatMap(flattenResourceTree) : [];
		return [node, ...children];
	}

	function toggleResourceExpanded(path: string) {
		expandedResourcePaths = expandedResourcePaths.includes(path)
			? expandedResourcePaths.filter((item) => item !== path)
			: [...expandedResourcePaths, path];
	}

	function resourceDescendantPaths(path: string) {
		return items
			.filter((item) => item.path === path || item.path.startsWith(`${path}/`))
			.map((item) => item.path);
	}

	function toggleResourceSelection(node: FileNode, checked: boolean) {
		const paths = node.type === "tree" ? resourceDescendantPaths(node.path) : [node.path];
		selectedItemPaths = checked
			? [...new Set([...selectedItemPaths, ...paths])]
			: selectedItemPaths.filter((item) => !paths.includes(item));
	}

	function normalizedDeleteTargets(paths: string[]) {
		const unique = [...new Set(paths)].sort((a, b) => a.length - b.length);
		return unique.filter(
			(path, index) =>
				!unique.slice(0, index).some((parent) => path === parent || path.startsWith(`${parent}/`)),
		);
	}

	function resourceIcon(node: FileNode) {
		if (node.type === "tree") {
			return node.expanded
				? "material-symbols:folder-open-outline-rounded"
				: "material-symbols:folder-outline-rounded";
		}
		if (/\.(png|jpe?g|gif|webp|avif|svg)$/i.test(node.path)) {
			return "material-symbols:image-outline-rounded";
		}
		if (/\.(md|mdx)$/i.test(node.path)) {
			return "material-symbols:article-outline-rounded";
		}
		return "material-symbols:description-outline-rounded";
	}

	function treeIconName(node: FileNode) {
		if (node.type !== "tree") return resourceIcon(node);
		return node.expanded
			? "material-symbols:expand-more-rounded"
			: "material-symbols:chevron-right-rounded";
	}

	function itemName(path: string) {
		return path.split("/").pop() ?? path;
	}

	function formatBytes(size: number | undefined = undefined) {
		if (!size) return "";
		if (size < 1024) return `${size} B`;
		if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
		return `${(size / 1024 / 1024).toFixed(1)} MB`;
	}

	function isSelected(path: string) {
		return selectedItemPaths.includes(path);
	}

	function updateCustomColor(index: number, event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		customColors = customColors.map((item, itemIndex) =>
			itemIndex === index ? input.value : item,
		);
		color = input.value;
	}

	function handleEditorKeydown(event: KeyboardEvent) {
		if (event.key !== "Tab") return;
		event.preventDefault();
		if (event.shiftKey) outdentSelection();
		else indentSelection();
	}

	async function logout() {
		await fetch("/api/admin/auth/logout/", { method: "POST" });
		user = null;
	}

	onMount(() => {
		syncThemeClass();
		loadSession();
		window.addEventListener("click", closePopoverOnOutsideClick);
		return () => window.removeEventListener("click", closePopoverOnOutsideClick);
	});
</script>

<svelte:head>
	<title>Mizuki 后台管理</title>
</svelte:head>

<main class="admin-shell">
	{#if !user}
		<section class="login-panel">
			<div class="login-mark">
				<Icon icon="material-symbols:edit-document-rounded" />
			</div>
			<p class="eyebrow">Mizuki Admin</p>
			<h1>用 GitHub 管理你的博客内容</h1>
			<p class="login-copy">
				登录后可以管理文章、目录和图片资源。只有环境变量允许列表中的 GitHub 用户可以进入后台。
			</p>
			{#if error}<p class="notice error">{error}</p>{/if}
			<a class="primary-action" href="/api/admin/auth/login/">
				<Icon icon="simple-icons:github" />
				<span>使用 GitHub 登录</span>
			</a>
		</section>
	{:else}
		<header class="topbar">
			<div>
				<p class="eyebrow">Mizuki Admin</p>
				<h1>{workspaceTitle}</h1>
				<span class="source-pill">
					<Icon icon={contentSource === "local" ? "material-symbols:folder-managed-outline-rounded" : "simple-icons:github"} />
					{workspaceSourceLabel}
				</span>
			</div>
			<div class="topbar-actions">
				<nav class="workspace-tabs" aria-label="后台工作区">
					<button
						type="button"
						class:active={activeWorkspace === "posts"}
						on:click={() => switchWorkspace("posts")}
					>
						<Icon icon="material-symbols:article-outline-rounded" />
						文章管理
					</button>
					<button
						type="button"
						class:active={activeWorkspace === "albums"}
						on:click={() => switchWorkspace("albums")}
					>
						<Icon icon="material-symbols:photo-library-outline-rounded" />
						相册管理
					</button>
					<button
						type="button"
						class:active={activeWorkspace === "diary"}
						on:click={() => switchWorkspace("diary")}
					>
						<Icon icon="material-symbols:edit-note-rounded" />
						日记管理
					</button>
					<button
						type="button"
						class:active={activeWorkspace === "other"}
						on:click={() => switchWorkspace("other")}
					>
						<Icon icon="material-symbols:dashboard-customize-outline-rounded" />
						其他管理
					</button>
				</nav>
				<button
					type="button"
					class="theme-switch-btn ghost-action theme-toggle"
					on:click={toggleThemeMode}
					title={themeMode === "dark" ? "切换到白天模式" : "切换到夜间模式"}
					aria-label={themeMode === "dark" ? "切换到白天模式" : "切换到夜间模式"}
					aria-pressed={themeMode === "dark"}
				>
					<div
						class="theme-icon transition-all duration-300 ease-in-out"
						class:opacity-0={themeMode !== "light"}
						class:rotate-180={themeMode !== "light"}
					>
						<Icon icon="material-symbols:wb-sunny-outline-rounded" class="text-[1.25rem]" />
					</div>
					<div
						class="theme-icon transition-all duration-300 ease-in-out"
						class:opacity-0={themeMode !== "dark"}
						class:rotate-180={themeMode !== "dark"}
					>
						<Icon icon="material-symbols:dark-mode-outline-rounded" class="text-[1.25rem]" />
					</div>
				</button>
				<div class="user-chip">
					{#if user.avatarUrl}<img src={user.avatarUrl} alt={user.login} />{/if}
					<span>{user.name || user.login}</span>
					<button type="button" on:click={logout} title="退出登录">
						<Icon icon="material-symbols:logout-rounded" />
					</button>
				</div>
			</div>
		</header>

		{#if message}<p class="notice success">{message}</p>{/if}
		{#if error}<p class="notice error">{error}</p>{/if}

		<section class="workspace">
			{#if activeWorkspace === "posts"}
			<aside class="sidebar">
				<div class="sidebar-actions">
					<button type="button" class="primary-action compact" on:click={newPost}>
						<Icon icon="material-symbols:add-rounded" />
						<span>新文章</span>
					</button>
					<button type="button" class="ghost-action" on:click={loadPosts} title="刷新">
						<Icon icon="material-symbols:refresh-rounded" />
					</button>
				</div>

				<label class="search-box">
					<Icon icon="material-symbols:search-rounded" />
					<input
						placeholder="搜索标题、标签、路径或文件夹"
						bind:value={filter}
					/>
				</label>

				<div class="segmented">
					<button
						type="button"
						class:active={activePanel === "posts"}
						on:click={() => (activePanel = "posts")}
					>
						<Icon icon="material-symbols:article-outline-rounded" />
						文章
					</button>
					<button
						type="button"
						class:active={activePanel === "files"}
						on:click={() => (activePanel = "files")}
					>
						<Icon icon="material-symbols:folder-outline-rounded" />
						资源
					</button>
				</div>
				<p class="boundary-note">
					<Icon icon="material-symbols:info-outline-rounded" />
					文章列表包含 posts 与 spec；新建文章只会写入 posts，资源树只管理 posts。
				</p>

				{#if activePanel === "posts"}
					<div class="tag-filter">
						<button
							type="button"
							class:active={!selectedTag}
							on:click={() => (selectedTag = "")}
						>
							全部
						</button>
						{#each allTags as tag}
							<button
								type="button"
								class:active={selectedTag === tag}
								on:click={() => (selectedTag = tag)}
							>
								{tag}
							</button>
						{/each}
					</div>

					<div class="post-list">
						{#each filteredPosts as post}
							<article class:active={selectedPostPath === post.path}>
								<button type="button" class="post-open" on:click={() => editPost(post.path)}>
									<strong>
										<span class="post-title">{post.title}</span>
										{#if post.collection === "spec"}
											<em class="post-badge spec">spec</em>
										{/if}
									</strong>
									<span>{post.path}</span>
									{#if post.tags.length}
										<small>{post.tags.join(" · ")}</small>
									{/if}
								</button>
								{#if post.collection !== "spec"}
									<button
										type="button"
										class="danger-icon"
										title="删除此文章目录"
										on:click={() => deleteItem(post.folder)}
									>
										<Icon icon="material-symbols:delete-outline-rounded" />
									</button>
								{/if}
							</article>
						{/each}
						{#if filteredPosts.length === 0}
							<p class="empty">没有匹配的文章。</p>
						{/if}
					</div>
				{:else}
					<div class="resource-toolbar">
						<span>{selectedItemPaths.length} 项已选</span>
						<button type="button" disabled={selectedItemPaths.length === 0} on:click={deleteSelectedItems}>
							<Icon icon="material-symbols:delete-outline-rounded" />
							删除选中
						</button>
					</div>

					<div class="resource-tree" role="tree" aria-label="src/content/posts 资源树">
						{#each visibleResourceNodes as node}
							<div
								class="resource-node"
								class:root-node={node.depth === 0}
								style={`--depth: ${node.depth}`}
								role="treeitem"
								aria-selected={node.depth > 0 && isSelected(node.path)}
								aria-expanded={node.type === "tree" ? node.expanded : undefined}
							>
								<button
									type="button"
									class="tree-toggle"
									disabled={node.type !== "tree" || node.children.length === 0}
									on:click={() => toggleResourceExpanded(node.path)}
									title={node.type === "tree" ? "展开或收起" : "文件"}
								>
									<Icon icon={node.type === "tree" && node.children.length > 0 ? treeIconName(node) : "material-symbols:more-horiz"} />
								</button>
								<label class="tree-check">
									<input
										type="checkbox"
										disabled={node.depth === 0}
										checked={node.depth > 0 && isSelected(node.path)}
										on:change={(event) =>
											toggleResourceSelection(node, (event.currentTarget as HTMLInputElement).checked)}
									/>
								</label>
								<span class="tree-file-icon"><Icon icon={resourceIcon(node)} /></span>
								<span class="tree-name" title={node.path}>{node.depth === 0 ? node.path : node.name}</span>
								{#if node.type === "blob"}<small>{formatBytes(node.size)}</small>{/if}
								{#if node.depth > 0}
									<button type="button" class="danger-icon" on:click={() => deleteItem(node.path)} title={node.type === "tree" ? "删除目录" : "删除文件"}>
										<Icon icon="material-symbols:delete-outline-rounded" />
									</button>
								{/if}
							</div>
						{/each}
						{#if visibleResourceNodes.length <= 1 && filter}
							<p class="empty">没有匹配的目录或文件。</p>
						{/if}
					</div>
				{/if}
			</aside>

			<section class="editor-panel">
				<section class="meta-shell" class:collapsed={!metaOpen}>
					<button type="button" class="meta-toggle" on:click={() => (metaOpen = !metaOpen)}>
						<span>
							<Icon icon="material-symbols:tune-rounded" />
							文件信息与文章属性
						</span>
						<Icon icon={metaOpen ? "material-symbols:keyboard-arrow-up-rounded" : "material-symbols:keyboard-arrow-down-rounded"} />
					</button>

					{#if metaOpen}
						<div class="file-card">
							<label class="field required">
								<span>文件夹名 <small>{editingSpec ? "spec 内容原位保存" : "必填，推荐英文"}</small></span>
								<div class="file-name-row">
									<input placeholder="my-first-post" bind:value={form.fileName} disabled={editingSpec} />
									<button
										type="button"
										class="danger-action"
										disabled={editingSpec || (!selectedPostPath && !form.fileName)}
										on:click={deleteCurrentPost}
										title="删除当前文章目录"
									>
										<Icon icon="material-symbols:delete-outline-rounded" />
									</button>
								</div>
							</label>
							{#if editingSpec}
								<p class="spec-edit-note">
									<Icon icon="material-symbols:lock-outline-rounded" />
									正在编辑 src/content/spec 下的特殊内容。它可以保存已有文件，但不能在这里新建 Markdown。
								</p>
							{/if}

							<div class="cover-field">
								<div>
									<span>封面图 <small>可选，点击上传后自动填写</small></span>
									<p>{form.frontmatter.image || "尚未设置封面图"}</p>
								</div>
								<button type="button" class="cover-uploader" disabled={imageUploading} on:click={() => coverInput.click()}>
									{#if previewCoverUrl}
										<img src={previewCoverUrl} alt="封面预览" />
									{:else}
										<Icon icon="material-symbols:add-photo-alternate-outline-rounded" />
									{/if}
								</button>
								<input
									bind:this={coverInput}
									class="hidden-file"
									type="file"
									accept="image/*"
									disabled={imageUploading}
									on:change={addCoverImage}
								/>
							</div>
						</div>

						<div class="field-groups">
							{#each fieldGroups as group}
								<section class="field-group">
									<header>
										<Icon icon={group.icon} />
										<div>
											<h2>{group.title}</h2>
											<p>{group.description}</p>
										</div>
									</header>
									<div class="form-grid">
										{#each group.fields as key}
											{@const field = fieldMap[key]}
											{#if field}
												<label
													class:field={field.type !== "checkbox"}
													class:toggle-field={field.type === "checkbox"}
													class:textarea-field={field.type === "textarea"}
													class:required={field.required}
												>
													<span>
														{field.label}
														<small>{field.required ? "必填" : "可选"}</small>
													</span>

													{#if field.type === "textarea"}
														<textarea rows="3" bind:value={form.frontmatter[field.key]}></textarea>
													{:else if field.type === "checkbox"}
														<input type="checkbox" bind:checked={form.frontmatter[field.key]} />
													{:else if field.type === "select"}
														<select bind:value={form.frontmatter[field.key]}>
															{#each field.options ?? [] as option}
																<option value={option}>{option || "默认"}</option>
															{/each}
														</select>
													{:else if field.type === "tags"}
														<input placeholder={field.placeholder} bind:value={tagText} />
													{:else}
														<input type={field.type} placeholder={field.placeholder} bind:value={form.frontmatter[field.key]} />
													{/if}
												</label>
											{/if}
										{/each}
									</div>
								</section>
							{/each}
						</div>
					{/if}
				</section>

				<div class="toolbar" role="toolbar" aria-label="Markdown 工具栏" on:mousedown={handleToolbarMouseDown}>
					<div class="tool-group">
						<button type="button" on:click={() => toolbar("h1")} title="一级标题">H1</button>
						<button type="button" on:click={() => toolbar("h2")} title="二级标题">H2</button>
						<button type="button" on:click={() => toolbar("h3")} title="三级标题">H3</button>
					</div>
					<div class="tool-group">
						<button type="button" on:click={() => toolbar("bold")} title="加粗">
							<Icon icon="material-symbols:format-bold-rounded" />
						</button>
						<button type="button" on:click={() => toolbar("italic")} title="斜体">
							<Icon icon="material-symbols:format-italic-rounded" />
						</button>
						<button type="button" on:click={() => toolbar("strike")} title="删除线">
							<Icon icon="material-symbols:format-strikethrough-rounded" />
						</button>
						<button type="button" class="popover-trigger" on:click={() => togglePopover("color")} title="文字颜色">
							<Icon icon="material-symbols:format-color-text-rounded" />
						</button>
					</div>
					<div class="tool-group">
						<button type="button" on:click={() => toolbar("quote")} title="引用">
							<Icon icon="material-symbols:format-quote-rounded" />
						</button>
						<button type="button" on:click={() => toolbar("bullet")} title="无序列表">
							<Icon icon="material-symbols:format-list-bulleted-rounded" />
						</button>
						<button type="button" on:click={() => toolbar("ordered")} title="有序列表">
							<Icon icon="material-symbols:format-list-numbered-rounded" />
						</button>
						<button type="button" on:click={() => toolbar("task")} title="任务列表">
							<Icon icon="material-symbols:checklist-rounded" />
						</button>
						<button type="button" on:click={() => toolbar("indent")} title="Tab 缩进">
							<Icon icon="material-symbols:format-indent-increase-rounded" />
						</button>
						<button type="button" on:click={() => toolbar("outdent")} title="减少缩进">
							<Icon icon="material-symbols:format-indent-decrease-rounded" />
						</button>
					</div>
					<div class="tool-group">
						<button type="button" on:click={() => toolbar("link")} title="链接">
							<Icon icon="material-symbols:add-link-rounded" />
						</button>
						<button type="button" class="popover-trigger" on:click={() => togglePopover("table")} title="表格">
							<Icon icon="mdi:table" />
						</button>
						<button type="button" on:click={() => toolbar("inlineMath")} title="行内公式">
							<Icon icon="material-symbols:function-rounded" />
						</button>
						<button type="button" on:click={() => toolbar("blockMath")} title="独立公式">
							<Icon icon="material-symbols:functions-rounded" />
						</button>
						<button type="button" on:click={() => toolbar("code")} title="代码块">
							<Icon icon="material-symbols:code-rounded" />
						</button>
						<button type="button" on:click={() => toolbar("hr")} title="分割线">
							<Icon icon="material-symbols:horizontal-rule-rounded" />
						</button>
					</div>
					<div class="tool-group">
						<button type="button" class="popover-trigger" on:click={() => togglePopover("image")} title="插入图片">
							<Icon icon="material-symbols:add-photo-alternate-outline-rounded" />
						</button>
					</div>

					{#if activePopover === "color"}
						<div class="toolbar-popover color-popover">
							<strong>文字颜色</strong>
							<p>选中文字后点击色块即可应用。</p>
							<div class="swatches">
								{#each presetColors as swatch}
									<button
										type="button"
										style={`background: ${swatch}`}
										aria-label={`应用颜色 ${swatch}`}
										on:click={() => applyColor(swatch)}
									></button>
								{/each}
							</div>
							<div class="custom-swatches">
								{#each customColors as swatch, index}
									<label>
										<input
											type="color"
											value={swatch}
											on:input={(event) => updateCustomColor(index, event)}
											on:change={() => applyColor(customColors[index])}
										/>
									</label>
								{/each}
							</div>
						</div>
					{/if}

					{#if activePopover === "table"}
						<div class="toolbar-popover table-popover">
							<strong>插入表格</strong>
							<div class="table-picker">
								{#each Array(25) as _, index}
									<button
										type="button"
										class:active={Math.floor(index / 5) < tableRows && index % 5 < tableCols}
										on:mouseenter={() => {
											tableRows = Math.floor(index / 5) + 1;
											tableCols = (index % 5) + 1;
										}}
										on:click={() => insertTable(tableRows, tableCols)}
										aria-label={`${Math.floor(index / 5) + 1} 行 ${(index % 5) + 1} 列`}
									></button>
								{/each}
							</div>
							<div class="popover-controls">
								<label>行 <input type="number" min="1" max="12" bind:value={tableRows} /></label>
								<label>列 <input type="number" min="1" max="8" bind:value={tableCols} /></label>
								<button type="button" on:click={() => insertTable(tableRows, tableCols)}>插入</button>
							</div>
						</div>
					{/if}

					{#if activePopover === "image"}
						<div class="toolbar-popover image-popover">
							<strong>插入图片</strong>
							<label class="slider-field">
								<span>图片宽度 {imageWidth}%</span>
								<input type="range" min="20" max="100" step="5" bind:value={imageWidth} />
							</label>
							<button type="button" class="primary-action compact" disabled={imageUploading} on:click={() => fileInput.click()}>
								<Icon icon="material-symbols:upload-rounded" />
								{imageUploading ? "上传中..." : "选择图片"}
							</button>
						</div>
					{/if}

					<input
						bind:this={fileInput}
						class="hidden-file"
						type="file"
						accept="image/*"
						multiple
						disabled={imageUploading}
						on:change={addImages}
					/>
				</div>

				<textarea
					class="markdown-editor"
					bind:this={editor}
					bind:value={form.body}
					spellcheck="false"
					draggable="false"
					on:keydown={handleEditorKeydown}
					on:keyup={rememberEditorSelection}
					on:mouseup={rememberEditorSelection}
					on:select={rememberEditorSelection}
					on:input={rememberEditorSelection}
					on:dragstart|preventDefault={() => undefined}
				></textarea>

				{#if assets.length || uploads.length}
					<div class="asset-strip">
						{#each assets as asset}
							<div>
								<Icon icon="material-symbols:image-outline-rounded" />
								<span>{asset.name || itemName(asset.path)}</span>
								<button type="button" on:click={() => markAssetForDelete(asset.path)} title="发布时删除">
									<Icon icon="material-symbols:close-rounded" />
								</button>
							</div>
						{/each}
						{#each uploads as upload}
							<div class="pending">
								<Icon icon="material-symbols:cloud-done-outline-rounded" />
								<span>{upload.name}</span>
								<button type="button" on:click={() => removeUpload(upload.name)} title="从列表移除">
									<Icon icon="material-symbols:close-rounded" />
								</button>
							</div>
						{/each}
					</div>
				{/if}

				<div class="publish-bar">
					<span>{editingSpec ? `将原位保存到 ${form.originalPath}` : form.fileName ? `将保存到 src/content/posts/${form.fileName}/index.md` : "填写文件夹名后即可发布"}</span>
					<button type="button" class="primary-action compact" disabled={saving || imageUploading} on:click={publishPost}>
						<Icon icon="material-symbols:cloud-upload-rounded" />
						<span>{imageUploading ? "图片上传中..." : saving ? "保存中..." : editingSpec ? "保存特殊内容" : contentSource === "local" ? "保存并发布" : "发布到 GitHub"}</span>
					</button>
				</div>
			</section>

			<aside class="preview-panel">
				<div class="preview-header">
					<span>真实文章预览</span>
					<small>{previewLoading ? "渲染中..." : "复用博客 Markdown 管线"}</small>
				</div>
				{#if previewError}<p class="notice error preview-error">{previewError}</p>{/if}
				<div class="post-preview-scroll">
					<article class="post-preview-card card-base">
						<div class="preview-meta">
							<span>{form.frontmatter.published || "未设置日期"}</span>
							{#if form.frontmatter.category}<span>{form.frontmatter.category}</span>{/if}
							{#if form.frontmatter.encrypted}<span>已加密</span>{/if}
						</div>
						<h1>{form.frontmatter.title || "未命名文章"}</h1>
						{#if tagText}
							<div class="preview-tags">
								{#each tagsFromText() as tag}
									<span>{tag}</span>
								{/each}
							</div>
						{/if}
						{#if previewCoverUrl}
							<img class="preview-cover" src={previewCoverUrl} alt="封面图" />
						{/if}
						<div class="prose dark:prose-invert prose-base custom-md markdown-content preview-body">
							{@html displayPreviewHtml}
						</div>
					</article>
				</div>
			</aside>
			{:else if activeWorkspace === "albums"}
			<aside class="sidebar">
				<div class="sidebar-actions">
					<button type="button" class="primary-action compact" on:click={newAlbum}>
						<Icon icon="material-symbols:add-rounded" />
						<span>新相册</span>
					</button>
					<button type="button" class="ghost-action" on:click={loadAlbums} title="刷新">
						<Icon icon="material-symbols:refresh-rounded" />
					</button>
				</div>

				<label class="search-box">
					<Icon icon="material-symbols:search-rounded" />
					<input
						placeholder="搜索相册标题、标签、地点或 ID"
						bind:value={albumFilter}
					/>
				</label>

				<p class="boundary-note">
					<Icon icon="material-symbols:info-outline-rounded" />
					相册元数据写入 public/images/albums；上传图片走 R2，删除相册会同步删除已记录的 R2 对象。
				</p>

				{#if allAlbumTags.length}
					<div class="tag-filter">
						{#each allAlbumTags as tag}
							<button
								type="button"
								on:click={() => (albumFilter = tag)}
							>
								{tag}
							</button>
						{/each}
					</div>
				{/if}

				<div class="post-list album-list">
					{#each filteredAlbums as album}
						<article class:active={selectedAlbumId === album.id}>
							<button type="button" class="post-open album-open" on:click={() => editAlbum(album.id)}>
								{#if album.cover}
									<img src={album.cover} alt={album.title} />
								{:else}
									<span class="album-thumb-placeholder">
										<Icon icon="material-symbols:photo-library-outline-rounded" />
									</span>
								{/if}
								<span>
									<strong>
										<span class="post-title">{album.title}</span>
										{#if album.hidden}<em class="post-badge spec">隐藏</em>{/if}
									</strong>
									<small>{album.id} · {album.photos.length} 张</small>
								</span>
							</button>
							<button
								type="button"
								class="danger-icon"
								title="删除此相册"
								on:click={() => deleteAlbumById(album.id)}
							>
								<Icon icon="material-symbols:delete-outline-rounded" />
							</button>
						</article>
					{/each}
					{#if filteredAlbums.length === 0}
						<p class="empty">没有匹配的相册。</p>
					{/if}
				</div>
			</aside>

			<section class="editor-panel">
				<section class="meta-shell">
					<button type="button" class="meta-toggle">
						<span>
							<Icon icon="material-symbols:photo-library-outline-rounded" />
							相册信息
						</span>
					</button>

					<div class="file-card album-file-card">
						<label class="field required">
							<span>相册 ID <small>写入 public/images/albums/&lt;id&gt;/info.json</small></span>
							<div class="file-name-row">
								<input placeholder="my-album" bind:value={albumForm.id} />
								<button
									type="button"
									class="danger-action"
									disabled={!albumForm.originalId}
									on:click={deleteCurrentAlbum}
									title="删除当前相册"
								>
									<Icon icon="material-symbols:delete-outline-rounded" />
								</button>
							</div>
						</label>

						<div class="cover-field">
							<div>
								<span>相册封面 <small>默认使用第一张上传图片</small></span>
								<p>{albumForm.cover || "尚未设置封面图"}</p>
							</div>
							<div class="cover-uploader">
								{#if albumForm.cover}
									<img src={albumForm.cover} alt="相册封面预览" />
								{:else}
									<Icon icon="material-symbols:image-outline-rounded" />
								{/if}
							</div>
						</div>
					</div>

					<div class="field-groups">
						<section class="field-group">
							<header>
								<Icon icon="material-symbols:tune-rounded" />
								<div>
									<h2>基础属性</h2>
									<p>相册展示、时间、地点和访问状态。</p>
								</div>
							</header>
							<div class="form-grid">
								<label class="field required">
									<span>标题 <small>必填</small></span>
									<input bind:value={albumForm.title} />
								</label>
								<label class="field required">
									<span>日期 <small>必填</small></span>
									<input type="date" bind:value={albumForm.date} />
								</label>
								<label class="field textarea-field">
									<span>描述 <small>可选</small></span>
									<textarea rows="3" bind:value={albumForm.description}></textarea>
								</label>
								<label class="field">
									<span>地点 <small>可选</small></span>
									<input bind:value={albumForm.location} />
								</label>
								<label class="field">
									<span>标签 <small>逗号分隔</small></span>
									<input placeholder="旅行, 日常, 摄影" bind:value={albumTagText} />
								</label>
								<label class="field">
									<span>布局 <small>info.json layout</small></span>
									<select bind:value={albumForm.layout}>
										<option value="masonry">masonry</option>
										<option value="grid">grid</option>
									</select>
								</label>
								<label class="field">
									<span>列数 <small>info.json columns</small></span>
									<input type="number" min="1" max="6" bind:value={albumForm.columns} />
								</label>
								<label class="toggle-field">
									<span>隐藏相册 <small>前台列表不展示</small></span>
									<input type="checkbox" bind:checked={albumForm.hidden} />
								</label>
							</div>
						</section>

						<section class="field-group">
							<header>
								<Icon icon="material-symbols:lock-outline-rounded" />
								<div>
									<h2>访问保护</h2>
									<p>相册页面已有密码字段时会按前台逻辑处理。</p>
								</div>
							</header>
							<div class="form-grid">
								<label class="field">
									<span>访问密码 <small>可选</small></span>
									<input bind:value={albumForm.password} />
								</label>
								<label class="field">
									<span>密码提示 <small>可选</small></span>
									<input bind:value={albumForm.passwordHint} />
								</label>
							</div>
						</section>
					</div>
				</section>

				<section class="field-group album-photos-panel">
					<header>
						<Icon icon="material-symbols:add-photo-alternate-outline-rounded" />
						<div>
							<h2>照片</h2>
							<p>上传路径使用 album/{new Date().toISOString().slice(0, 10).replaceAll("-", "_")}/xxxx.xxx。</p>
						</div>
						<button type="button" class="primary-action compact" disabled={albumUploading} on:click={() => albumInput.click()}>
							<Icon icon="material-symbols:upload-rounded" />
							<span>{albumUploading ? "上传中..." : "上传照片"}</span>
						</button>
					</header>

					<input
						bind:this={albumInput}
						class="hidden-file"
						type="file"
						accept="image/*"
						multiple
						disabled={albumUploading}
						on:change={addAlbumImages}
					/>

					{#if albumForm.photos.length}
						<div class="album-photo-grid">
							{#each albumForm.photos as photo}
								<article class="album-photo-card">
									<div class="album-photo-media">
										<img src={photo.thumbnail || photo.src} alt={photo.alt || photo.title || "相册图片"} />
										<button type="button" on:click={() => setAlbumCover(photo.src)} title="设为封面">
											<Icon icon={albumForm.cover === photo.src ? "material-symbols:star-rounded" : "material-symbols:star-outline-rounded"} />
										</button>
									</div>
									<div class="album-photo-fields">
										<label class="field">
											<span>标题 <small>可选</small></span>
											<input value={photo.title ?? ""} on:input={(event) => updateAlbumPhoto(photo.id, { title: (event.currentTarget as HTMLInputElement).value })} />
										</label>
										<label class="field">
											<span>替代文本 <small>可选</small></span>
											<input value={photo.alt ?? ""} on:input={(event) => updateAlbumPhoto(photo.id, { alt: (event.currentTarget as HTMLInputElement).value })} />
										</label>
										<label class="field textarea-field">
											<span>描述 <small>可选</small></span>
											<textarea rows="2" value={photo.description ?? ""} on:input={(event) => updateAlbumPhoto(photo.id, { description: (event.currentTarget as HTMLTextAreaElement).value })}></textarea>
										</label>
										<label class="field">
											<span>标签 <small>逗号分隔</small></span>
											<input value={albumPhotoTagText[photo.id] ?? ""} on:input={(event) => updateAlbumPhotoTags(photo.id, (event.currentTarget as HTMLInputElement).value)} />
										</label>
										<div class="photo-card-footer">
											<small>{photo.r2Key || "外链图片"}</small>
											<button type="button" class="danger-icon" on:click={() => removeAlbumPhoto(photo)} title="移出相册">
												<Icon icon="material-symbols:delete-outline-rounded" />
											</button>
										</div>
									</div>
								</article>
							{/each}
						</div>
					{:else}
						<p class="empty album-empty">还没有照片，上传后会自动写入 R2 并加入相册。</p>
					{/if}
				</section>

				<div class="publish-bar">
					<span>{albumForm.id ? `将保存到 public/images/albums/${albumForm.id}/info.json` : "填写相册 ID 后即可保存"}</span>
					<button type="button" class="primary-action compact" disabled={saving || albumUploading} on:click={saveAlbum}>
						<Icon icon="material-symbols:cloud-upload-rounded" />
						<span>{albumUploading ? "图片上传中..." : saving ? "保存中..." : contentSource === "local" ? "保存相册" : "提交到 GitHub"}</span>
					</button>
				</div>
			</section>

			<aside class="preview-panel">
				<div class="preview-header">
					<span>相册预览</span>
					<small>{albumForm.photos.length} 张照片</small>
				</div>
				<div class="post-preview-scroll">
					<article class="post-preview-card album-preview-card">
						{#if albumForm.cover}
							<img class="preview-cover album-preview-cover" src={albumForm.cover} alt="相册封面" />
						{/if}
						<div class="preview-meta">
							<span>{albumForm.date || "未设置日期"}</span>
							{#if albumForm.location}<span>{albumForm.location}</span>{/if}
							{#if albumForm.hidden}<span>隐藏</span>{/if}
							{#if albumForm.password}<span>已加密</span>{/if}
						</div>
						<h1>{albumForm.title || "未命名相册"}</h1>
						{#if albumTagText}
							<div class="preview-tags">
								{#each tagsFromValue(albumTagText) as tag}
									<span>{tag}</span>
								{/each}
							</div>
						{/if}
						{#if albumForm.description}
							<p class="album-preview-description">{albumForm.description}</p>
						{/if}
						<div class="album-preview-grid">
							{#each albumForm.photos.slice(0, 12) as photo}
								<img src={photo.thumbnail || photo.src} alt={photo.alt || photo.title || "相册图片"} />
							{/each}
						</div>
					</article>
				</div>
			</aside>
			{:else if activeWorkspace === "diary"}
			<aside class="sidebar">
				<div class="sidebar-actions">
					<button type="button" class="primary-action compact" on:click={newDiary}>
						<Icon icon="material-symbols:add-rounded" />
						<span>新日记</span>
					</button>
					<button type="button" class="ghost-action" on:click={loadDiary} title="刷新">
						<Icon icon="material-symbols:refresh-rounded" />
					</button>
				</div>

				<label class="search-box">
					<Icon icon="material-symbols:search-rounded" />
					<input
						placeholder="搜索日记内容、标签、心情或地点"
						bind:value={diaryFilter}
					/>
				</label>

				<p class="boundary-note">
					<Icon icon="material-symbols:info-outline-rounded" />
					日记数据写入 src/data/diary.ts；上传图片走 R2，保存删除会同步处理已记录对象。
				</p>

				{#if allDiaryTags.length}
					<div class="tag-filter">
						{#each allDiaryTags as tag}
							<button type="button" on:click={() => (diaryFilter = tag)}>
								{tag}
							</button>
						{/each}
					</div>
				{/if}

				<div class="post-list diary-list">
					{#each filteredDiaryItems as item}
						<article class:active={selectedDiaryId === item.id}>
							<button type="button" class="post-open diary-open" on:click={() => editDiary(item.id)}>
								<strong>
									<span class="post-title">{item.content || "空白日记"}</span>
								</strong>
								<span>{new Date(item.date).toLocaleString()}</span>
								{#if item.tags.length}
									<small>{item.tags.join(" · ")}</small>
								{/if}
							</button>
							<button
								type="button"
								class="danger-icon"
								title="删除此日记"
								on:click={() => deleteDiaryById(item.id, item.r2Keys ?? [])}
							>
								<Icon icon="material-symbols:delete-outline-rounded" />
							</button>
						</article>
					{/each}
					{#if filteredDiaryItems.length === 0}
						<p class="empty">没有匹配的日记。</p>
					{/if}
				</div>
			</aside>

			<section class="editor-panel">
				<section class="meta-shell">
					<button type="button" class="meta-toggle">
						<span>
							<Icon icon="material-symbols:edit-note-rounded" />
							日记内容
						</span>
					</button>

					<div class="field-groups diary-field-groups">
						<section class="field-group">
							<header>
								<Icon icon="material-symbols:edit-note-rounded" />
								<div>
									<h2>基础属性</h2>
									<p>内容、时间、地点、心情和标签。</p>
								</div>
							</header>
							<div class="form-grid">
								<label class="field">
									<span>ID <small>自动生成，可保留</small></span>
									<input type="number" bind:value={diaryForm.id} />
								</label>
								<label class="field required">
									<span>时间 <small>必填</small></span>
									<input type="datetime-local" bind:value={diaryForm.date} />
								</label>
								<label class="field textarea-field required">
									<span>内容 <small>必填</small></span>
									<textarea rows="6" bind:value={diaryForm.content}></textarea>
								</label>
								<label class="field">
									<span>地点 <small>可选</small></span>
									<input bind:value={diaryForm.location} />
								</label>
								<label class="field">
									<span>心情 <small>可选</small></span>
									<input placeholder="开心 / 平静 / 忙碌" bind:value={diaryForm.mood} />
								</label>
								<label class="field textarea-field">
									<span>标签 <small>逗号分隔</small></span>
									<input placeholder="生活, 记录, 碎片" bind:value={diaryTagText} />
								</label>
							</div>
						</section>
					</div>
				</section>

				<section class="field-group album-photos-panel diary-images-panel">
					<header>
						<Icon icon="material-symbols:add-photo-alternate-outline-rounded" />
						<div>
							<h2>图片</h2>
							<p>上传路径使用 diary/{new Date().toISOString().slice(0, 10).replaceAll("-", "_")}/xxxx.xxx。</p>
						</div>
						<button type="button" class="primary-action compact" disabled={diaryUploading} on:click={() => diaryInput.click()}>
							<Icon icon="material-symbols:upload-rounded" />
							<span>{diaryUploading ? "上传中..." : "上传图片"}</span>
						</button>
					</header>

					<input
						bind:this={diaryInput}
						class="hidden-file"
						type="file"
						accept="image/*"
						multiple
						disabled={diaryUploading}
						on:change={addDiaryImages}
					/>

					{#if diaryForm.images.length}
						<div class="diary-image-grid">
							{#each diaryForm.images as image, index}
								<figure>
									<img src={image} alt="日记图片预览" />
									<button type="button" class="danger-icon" on:click={() => removeDiaryImage(index)} title="移出日记">
										<Icon icon="material-symbols:delete-outline-rounded" />
									</button>
									<figcaption>{diaryForm.r2Keys[index] || "外链图片"}</figcaption>
								</figure>
							{/each}
						</div>
					{:else}
						<p class="empty album-empty">还没有图片，上传后会自动写入 R2 并加入日记。</p>
					{/if}
				</section>

				<div class="publish-bar">
					<span>{selectedDiaryId ? `正在编辑日记 ${selectedDiaryId}` : "填写内容后即可保存到 src/data/diary.ts"}</span>
					<button type="button" class="danger-action" disabled={!selectedDiaryId || saving || diaryUploading} on:click={deleteCurrentDiary} title="删除当前日记">
						<Icon icon="material-symbols:delete-outline-rounded" />
					</button>
					<button type="button" class="primary-action compact" disabled={saving || diaryUploading} on:click={saveDiary}>
						<Icon icon="material-symbols:cloud-upload-rounded" />
						<span>{diaryUploading ? "图片上传中..." : saving ? "保存中..." : contentSource === "local" ? "保存日记" : "提交到 GitHub"}</span>
					</button>
				</div>
			</section>

			<aside class="preview-panel">
				<div class="preview-header">
					<span>日记预览</span>
					<small>{diaryForm.images.length} 张图片</small>
				</div>
				<div class="post-preview-scroll">
					<article class="post-preview-card diary-preview-card">
						<p>{diaryForm.content || "写一点今天发生的事。"}</p>
						{#if diaryForm.images.length}
							<div class="diary-preview-grid" class:single={diaryForm.images.length === 1}>
								{#each diaryForm.images as image}
									<img src={image} alt="日记图片预览" />
								{/each}
							</div>
						{/if}
						{#if diaryTagText}
							<div class="preview-tags">
								{#each tagsFromValue(diaryTagText) as tag}
									<span>#{tag}</span>
								{/each}
							</div>
						{/if}
						<div class="preview-meta">
							<span>{diaryForm.date ? new Date(diaryForm.date).toLocaleString() : "未设置时间"}</span>
							{#if diaryForm.location}<span>{diaryForm.location}</span>{/if}
							{#if diaryForm.mood}<span>{diaryForm.mood}</span>{/if}
						</div>
					</article>
				</div>
			</aside>
			{:else if activeWorkspace === "other"}
			<OtherAdmin
				source={contentSource}
				onSourceChange={(nextSource) => (contentSource = nextSource)}
				onMessage={(nextMessage) => {
					message = nextMessage;
					error = "";
				}}
				onError={(nextError) => {
					error = nextError;
				}}
				onAuthExpired={() => (user = null)}
			/>
			{/if}
		</section>

		{#if loading}
			<div class="loading-mask">
				<Icon icon="material-symbols:progress-activity-rounded" />
				<span>读取中</span>
			</div>
		{/if}
	{/if}
</main>

<style>
	:global(body) {
		margin: 0;
		background:
			linear-gradient(135deg, rgba(31, 157, 138, 0.12), transparent 30%),
			linear-gradient(225deg, rgba(232, 93, 117, 0.12), transparent 32%),
			linear-gradient(180deg, rgba(245, 158, 11, 0.06), transparent 45%),
			var(--page-bg, #f6f8fb);
		color: var(--text, #20242c);
		font-family:
			var(--font-body),
			Inter,
			"Microsoft YaHei",
			sans-serif;
	}

	:global(.dark) :global(body) {
		background:
			linear-gradient(135deg, rgba(15, 23, 42, 0.88), transparent 28%),
			linear-gradient(225deg, rgba(30, 41, 59, 0.9), transparent 30%),
			linear-gradient(180deg, rgba(15, 118, 110, 0.14), transparent 48%),
			#050b16;
		color: #e5eefb;
	}

	:global(*) {
		box-sizing: border-box;
	}

	button,
	input,
	textarea,
	select {
		font: inherit;
	}

	button {
		cursor: pointer;
	}

	button:disabled {
		cursor: not-allowed;
		opacity: 0.55;
	}

	.admin-shell {
		min-height: 100vh;
		padding: 24px;
	}

	.login-panel {
		max-width: 540px;
		margin: 14vh auto;
		padding: 36px;
		border: 1px solid rgba(32, 36, 44, 0.1);
		border-radius: 8px;
		background: color-mix(in oklch, var(--card-bg, #fff) 94%, transparent);
		box-shadow: 0 24px 70px rgba(35, 45, 70, 0.14);
	}

	.login-mark {
		width: 56px;
		height: 56px;
		display: grid;
		place-items: center;
		border-radius: 8px;
		color: #fff;
		background: linear-gradient(135deg, #1f9d8a, #e85d75);
		font-size: 30px;
	}

	.eyebrow {
		margin: 0 0 6px;
		color: #1f9d8a;
		font-weight: 800;
		letter-spacing: 0;
		text-transform: uppercase;
	}

	h1,
	h2,
	p {
		margin-top: 0;
	}

	h1 {
		margin-bottom: 8px;
		font-size: 30px;
		line-height: 1.15;
	}

	.login-copy {
		color: var(--text-50, #667085);
		line-height: 1.8;
	}

	.primary-action,
	.ghost-action,
	.danger-action {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		border: 0;
		border-radius: 8px;
		text-decoration: none;
	}

	.primary-action {
		min-height: 44px;
		padding: 0 18px;
		background: #20242c;
		color: #fff;
		font-weight: 800;
	}

	.primary-action.compact {
		min-height: 38px;
		padding: 0 12px;
	}

	.ghost-action {
		width: 38px;
		height: 38px;
		background: var(--btn-regular-bg, #edf1f7);
		color: var(--text, #20242c);
	}

	.danger-action {
		width: 40px;
		height: 40px;
		background: rgba(232, 93, 117, 0.12);
		color: #d73f59;
	}

	.topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 18px;
		margin-bottom: 18px;
	}

	.topbar-actions {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.workspace-tabs {
		display: inline-grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 4px;
		padding: 4px;
		border-radius: 8px;
		background: var(--btn-regular-bg, #edf1f7);
	}

	.workspace-tabs button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 36px;
		padding: 0 12px;
		border: 0;
		border-radius: 6px;
		background: transparent;
		color: var(--text-50, #667085);
		font-weight: 800;
		white-space: nowrap;
	}

	.workspace-tabs button.active {
		background: var(--card-bg, #fff);
		color: var(--text, #20242c);
	}

	.source-pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 9px;
		border-radius: 8px;
		background: rgba(31, 157, 138, 0.12);
		color: #126d5f;
		font-size: 13px;
		font-weight: 800;
	}

	.user-chip {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		border: 1px solid rgba(32, 36, 44, 0.1);
		border-radius: 8px;
		background: var(--card-bg, #fff);
	}

	.user-chip img {
		width: 28px;
		height: 28px;
		border-radius: 50%;
	}

	.user-chip button,
	.danger-icon,
	.asset-strip button {
		width: 30px;
		height: 30px;
		border: 0;
		border-radius: 8px;
		background: transparent;
		color: #e85d75;
	}

	.theme-toggle {
		position: relative;
		width: 40px;
		height: 40px;
		padding: 0;
	}

	.theme-toggle :global(svg) {
		width: 1.15rem;
		height: 1.15rem;
	}

	.theme-toggle .theme-icon {
		position: absolute;
		inset: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		pointer-events: none;
		transition:
			opacity 300ms ease-in-out,
			transform 300ms ease-in-out;
	}

	:global(.theme-switch-btn)::before {
		transition:
			transform 75ms ease-out,
			background-color 0ms !important;
	}

	.notice {
		margin: 0 0 12px;
		padding: 10px 12px;
		border-radius: 8px;
		font-weight: 700;
	}

	.notice.success {
		background: rgba(31, 157, 138, 0.12);
		color: #126d5f;
	}

	.notice.error {
		background: rgba(232, 93, 117, 0.12);
		color: #b12c45;
	}

	.workspace {
		display: grid;
		grid-template-columns: minmax(280px, 330px) minmax(520px, 1fr) minmax(380px, 0.86fr);
		gap: 16px;
		align-items: start;
	}

	.sidebar,
	.editor-panel,
	.preview-panel,
	.meta-shell,
	.field-group,
	.file-card {
		border: 1px solid rgba(32, 36, 44, 0.1);
		border-radius: 8px;
		background: color-mix(in oklch, var(--card-bg, #fff) 94%, transparent);
		box-shadow: 0 18px 50px rgba(35, 45, 70, 0.07);
	}

	.sidebar {
		position: sticky;
		top: 18px;
		padding: 14px;
		max-height: calc(100vh - 48px);
		overflow: auto;
	}

	.sidebar-actions {
		display: flex;
		gap: 8px;
		margin-bottom: 12px;
	}

	.search-box {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 40px;
		padding: 0 11px;
		border: 1px solid rgba(32, 36, 44, 0.13);
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.78);
		color: var(--text-50, #667085);
	}

	.search-box input {
		width: 100%;
		border: 0;
		outline: none;
		background: transparent;
		color: var(--text, #20242c);
	}

	.segmented {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 4px;
		margin: 12px 0;
		padding: 4px;
		border-radius: 8px;
		background: var(--btn-regular-bg, #edf1f7);
	}

	.segmented button,
	.tag-filter button {
		border: 0;
		border-radius: 6px;
		background: transparent;
		color: var(--text-50, #667085);
	}

	.segmented button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		height: 34px;
	}

	.segmented button.active,
	.tag-filter button.active {
		background: var(--card-bg, #fff);
		color: var(--text, #20242c);
		font-weight: 800;
	}

	.tag-filter {
		display: flex;
		gap: 6px;
		overflow-x: auto;
		padding-bottom: 10px;
		margin-bottom: 4px;
	}

	.tag-filter button {
		white-space: nowrap;
		padding: 6px 9px;
		background: rgba(255, 255, 255, 0.62);
	}

	.post-list {
		display: grid;
		gap: 6px;
	}

	.post-list article {
		display: grid;
		grid-template-columns: 1fr 34px;
		gap: 6px;
		padding: 7px;
		border-radius: 8px;
	}

	.post-list article.active,
	.post-list article:hover {
		background: rgba(31, 157, 138, 0.1);
	}

	.post-open {
		border: 0;
		background: transparent;
		text-align: left;
		color: inherit;
		min-width: 0;
	}

	.post-open strong,
	.post-open span,
	.post-open small {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.post-open strong {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.post-open .post-title {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: #000;
		font-size: 16px;
		font-weight: 900;
		line-height: 1.25;
	}

	.album-list article {
		grid-template-columns: 1fr 34px;
	}

	.album-open {
		display: grid;
		grid-template-columns: 58px minmax(0, 1fr);
		align-items: center;
		gap: 10px;
	}

	.album-open img,
	.album-thumb-placeholder {
		width: 58px;
		aspect-ratio: 1;
		border-radius: 8px;
		object-fit: cover;
		background: rgba(31, 157, 138, 0.1);
	}

	.album-thumb-placeholder {
		display: grid;
		place-items: center;
		color: #1f9d8a;
	}

	.post-badge {
		flex: 0 0 auto;
		padding: 2px 7px;
		border-radius: 999px;
		font-size: 11px;
		font-style: normal;
		background: rgba(31, 157, 138, 0.1);
		color: #126d5f;
	}

	.post-badge.spec {
		background: rgba(232, 93, 117, 0.12);
		color: #b12c45;
	}

	.post-open span,
	.post-open small,
	.preview-header small,
	.publish-bar span,
	label small,
	.empty,
	.resource-toolbar span,
	.cover-field p,
	.field-group p {
		color: var(--text-50, #667085);
		font-size: 12px;
	}

	.resource-toolbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 10px;
	}

	.resource-toolbar button {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		border: 0;
		border-radius: 8px;
		padding: 7px 9px;
		background: rgba(232, 93, 117, 0.12);
		color: #c53b51;
		font-weight: 800;
	}

	.boundary-note,
	.spec-edit-note {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 10px 0 0;
		padding: 10px 12px;
		border-radius: 8px;
		background: rgba(31, 157, 138, 0.1);
		color: var(--text-50, #667085);
		font-size: 12px;
	}

	.spec-edit-note {
		background: rgba(232, 93, 117, 0.1);
	}

	.resource-tree {
		display: grid;
		gap: 10px;
		padding-top: 2px;
	}

	.resource-node {
		display: grid;
		grid-template-columns: auto auto auto 1fr auto auto;
		align-items: center;
		gap: 8px;
		min-height: 42px;
		padding: 8px 10px;
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.45);
		margin-left: calc(var(--depth) * 16px);
	}

	.resource-node.root-node {
		margin-left: 0;
		background: rgba(31, 157, 138, 0.08);
		font-weight: 800;
	}

	.resource-node:hover {
		background: rgba(31, 157, 138, 0.12);
	}

	.tree-toggle,
	.tree-check,
	.danger-icon {
		display: inline-grid;
		place-items: center;
	}

	.tree-toggle {
		width: 28px;
		height: 28px;
		border: 0;
		border-radius: 8px;
		background: rgba(32, 36, 44, 0.04);
		color: var(--text-50, #667085);
	}

	.tree-toggle:disabled {
		opacity: 0.35;
	}

	.tree-check {
		width: 20px;
		height: 20px;
	}

	.tree-file-icon {
		color: #1f9d8a;
	}

	.tree-name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.resource-node small {
		color: var(--text-50, #667085);
		font-size: 12px;
	}

	.resource-node button.danger-icon {
		width: 30px;
		height: 30px;
		border-radius: 8px;
		background: rgba(232, 93, 117, 0.1);
	}

	.resource-node button.danger-icon:hover {
		background: rgba(232, 93, 117, 0.18);
	}

	.editor-panel {
		padding: 14px;
	}

	.meta-shell {
		margin-bottom: 14px;
		overflow: hidden;
	}

	.meta-toggle {
		width: 100%;
		height: 46px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		border: 0;
		padding: 0 14px;
		background: linear-gradient(90deg, rgba(31, 157, 138, 0.1), rgba(232, 93, 117, 0.08));
		color: var(--text, #20242c);
		font-weight: 900;
	}

	.meta-toggle span {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}

	.file-card {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(260px, 0.8fr);
		gap: 12px;
		margin: 12px;
		padding: 12px;
		box-shadow: none;
	}

	.album-file-card {
		grid-template-columns: minmax(0, 1fr) minmax(260px, 0.75fr);
	}

	.file-name-row {
		display: grid;
		grid-template-columns: 1fr 40px;
		gap: 8px;
	}

	.cover-field {
		display: grid;
		grid-template-columns: 1fr 86px;
		align-items: center;
		gap: 12px;
	}

	.cover-field p {
		margin: 5px 0 0;
		word-break: break-all;
	}

	.cover-uploader {
		width: 86px;
		aspect-ratio: 16 / 10;
		border: 1px dashed rgba(32, 36, 44, 0.24);
		border-radius: 8px;
		display: grid;
		place-items: center;
		background: rgba(31, 157, 138, 0.08);
		color: #1f9d8a;
		overflow: hidden;
	}

	.cover-uploader img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.field-groups {
		display: grid;
		gap: 12px;
		padding: 0 12px 12px;
	}

	.field-group {
		padding: 12px;
		box-shadow: none;
	}

	.field-group header {
		display: flex;
		gap: 10px;
		margin-bottom: 12px;
	}

	.field-group header > :global(svg) {
		width: 24px;
		height: 24px;
		color: #1f9d8a;
	}

	.field-group h2 {
		margin: 0;
		font-size: 16px;
	}

	.field-group p {
		margin: 3px 0 0;
	}

	.form-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}

	.field {
		display: grid;
		gap: 6px;
	}

	.textarea-field {
		grid-column: 1 / -1;
	}

	.field.required > span::after {
		content: " *";
		color: #e85d75;
	}

	.field input,
	.field textarea,
	.field select {
		width: 100%;
		border: 1px solid rgba(32, 36, 44, 0.13);
		border-radius: 8px;
		background: var(--card-bg, #fff);
		color: var(--text, #20242c);
		outline: none;
	}

	.field input,
	.field select {
		height: 40px;
		padding: 0 10px;
	}

	.field textarea {
		padding: 9px 10px;
		resize: vertical;
	}

	.toggle-field {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 12px;
		border: 1px solid rgba(32, 36, 44, 0.1);
		border-radius: 8px;
		background: var(--card-bg, #fff);
	}

	.toggle-field input,
	.tree-check input {
		width: 17px;
		height: 17px;
		accent-color: #1f9d8a;
	}

	.album-photos-panel {
		margin-top: 14px;
	}

	.album-photos-panel header {
		align-items: center;
	}

	.album-photos-panel header .primary-action {
		margin-left: auto;
		color: #fff;
	}

	.album-photo-grid {
		display: grid;
		gap: 12px;
	}

	.album-photo-card {
		display: grid;
		grid-template-columns: minmax(160px, 220px) minmax(0, 1fr);
		gap: 12px;
		padding: 12px;
		border: 1px solid rgba(32, 36, 44, 0.1);
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.48);
	}

	.album-photo-media {
		position: relative;
		aspect-ratio: 4 / 3;
		overflow: hidden;
		border-radius: 8px;
		background: rgba(32, 36, 44, 0.05);
	}

	.album-photo-media img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.album-photo-media button {
		position: absolute;
		right: 8px;
		top: 8px;
		width: 34px;
		height: 34px;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.88);
		color: #d97706;
	}

	.album-photo-fields {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}

	.photo-card-footer {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 8px;
	}

	.photo-card-footer small {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--text-50, #667085);
	}

	.album-empty {
		margin-bottom: 0;
	}

	.diary-field-groups {
		padding-top: 12px;
	}

	.diary-image-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 10px;
	}

	.diary-image-grid figure {
		position: relative;
		margin: 0;
		border: 1px solid rgba(32, 36, 44, 0.1);
		border-radius: 8px;
		overflow: hidden;
		background: rgba(255, 255, 255, 0.48);
	}

	.diary-image-grid img {
		width: 100%;
		aspect-ratio: 1;
		object-fit: cover;
		display: block;
	}

	.diary-image-grid button {
		position: absolute;
		right: 8px;
		top: 8px;
		background: rgba(232, 93, 117, 0.88);
		color: #fff;
	}

	.diary-image-grid figcaption {
		padding: 6px 8px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--text-50, #667085);
		font-size: 12px;
	}

	.toolbar {
		position: sticky;
		top: 0;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
		margin: 14px 0;
		padding: 10px;
		border: 1px solid rgba(32, 36, 44, 0.1);
		border-radius: 8px;
		background: color-mix(in oklch, var(--card-bg, #fff) 94%, transparent);
		backdrop-filter: blur(16px);
	}

	.tool-group {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 4px;
		border-radius: 8px;
		background: rgba(32, 36, 44, 0.05);
	}

	.tool-group button,
	.toolbar-popover button {
		min-width: 34px;
		height: 34px;
		border: 0;
		border-radius: 8px;
		background: transparent;
		color: var(--text, #20242c);
		font-weight: 900;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.tool-group button:hover,
	.tool-group button:focus-visible {
		background: var(--card-bg, #fff);
		color: #1f9d8a;
		outline: none;
	}

	.tool-group :global(svg) {
		width: 20px;
		height: 20px;
		display: block;
	}

	.toolbar-popover {
		position: absolute;
		top: calc(100% + 8px);
		left: 10px;
		z-index: 8;
		width: min(320px, calc(100vw - 48px));
		padding: 12px;
		border: 1px solid rgba(32, 36, 44, 0.12);
		border-radius: 8px;
		background: var(--card-bg, #fff);
		box-shadow: 0 18px 48px rgba(35, 45, 70, 0.18);
	}

	.toolbar-popover strong {
		display: block;
		margin-bottom: 4px;
	}

	.toolbar-popover p {
		margin: 0 0 10px;
		color: var(--text-50, #667085);
		font-size: 12px;
	}

	.swatches,
	.custom-swatches {
		display: flex;
		gap: 8px;
		margin-top: 8px;
	}

	.swatches button,
	.custom-swatches input {
		width: 32px;
		height: 32px;
		border: 2px solid rgba(255, 255, 255, 0.9);
		border-radius: 50%;
		box-shadow: 0 0 0 1px rgba(32, 36, 44, 0.15);
		padding: 0;
	}

	.table-picker {
		display: grid;
		grid-template-columns: repeat(5, 22px);
		gap: 5px;
		margin: 10px 0;
	}

	.table-picker button {
		min-width: 22px;
		width: 22px;
		height: 22px;
		border-radius: 5px;
		background: var(--btn-regular-bg, #edf1f7);
	}

	.table-picker button.active {
		background: rgba(31, 157, 138, 0.74);
	}

	.popover-controls {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.popover-controls label {
		display: flex;
		align-items: center;
		gap: 5px;
		font-size: 12px;
	}

	.popover-controls input {
		width: 58px;
		height: 30px;
		border: 1px solid rgba(32, 36, 44, 0.12);
		border-radius: 7px;
		padding: 0 6px;
	}

	.popover-controls button {
		padding: 0 12px;
		background: #20242c;
		color: #fff;
	}

	.slider-field {
		display: grid;
		gap: 8px;
		margin: 10px 0 12px;
	}

	.slider-field input {
		width: 100%;
		accent-color: #1f9d8a;
	}

	.hidden-file {
		display: none;
	}

	.markdown-editor {
		width: 100%;
		min-height: 520px;
		box-sizing: border-box;
		padding: 16px;
		border: 1px solid rgba(32, 36, 44, 0.12);
		border-radius: 8px;
		background: #fff;
		color: #172033;
		font-family:
			var(--font-jetbrains-mono),
			Consolas,
			monospace;
		font-size: 14px;
		line-height: 1.72;
		resize: vertical;
		outline: none;
		box-shadow: inset 0 1px 0 rgba(32, 36, 44, 0.05);
	}

	.markdown-editor:focus {
		border-color: rgba(31, 157, 138, 0.45);
		box-shadow: 0 0 0 3px rgba(31, 157, 138, 0.1);
	}

	.asset-strip {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 12px;
	}

	.asset-strip div {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		max-width: 100%;
		padding: 6px 8px 6px 10px;
		border-radius: 8px;
		background: rgba(31, 157, 138, 0.1);
	}

	.asset-strip .pending {
		background: rgba(245, 158, 11, 0.14);
	}

	.asset-strip span {
		max-width: 220px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.publish-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-top: 14px;
		padding-top: 14px;
		border-top: 1px solid rgba(32, 36, 44, 0.1);
	}

	.publish-bar .primary-action,
	.publish-bar .primary-action span,
	.publish-bar .primary-action :global(svg) {
		color: #fff;
	}

	.preview-panel {
		position: sticky;
		top: 18px;
		max-height: calc(100vh - 48px);
		overflow: hidden;
		display: grid;
		grid-template-rows: auto auto 1fr;
	}

	.preview-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 12px 14px;
		border-bottom: 1px solid rgba(32, 36, 44, 0.1);
		font-weight: 800;
	}

	.preview-error {
		margin: 10px 12px 0;
	}

	.post-preview-scroll {
		overflow: auto;
		padding: 14px;
		background:
			linear-gradient(180deg, rgba(31, 157, 138, 0.05), transparent 170px),
			var(--page-bg, #f6f8fb);
	}

	.post-preview-card {
		padding: 24px;
		background: var(--card-bg, #fff);
		border-radius: 8px;
	}

	.preview-meta {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-bottom: 10px;
		color: var(--text-50, #667085);
		font-size: 12px;
	}

	.preview-meta span,
	.preview-tags span {
		padding: 4px 7px;
		border-radius: 7px;
		background: var(--btn-regular-bg, #edf1f7);
	}

	.post-preview-card > h1 {
		position: relative;
		margin: 0 0 12px;
		font-size: clamp(26px, 3vw, 36px);
		line-height: 1.2;
		color: var(--text, #20242c);
	}

	.post-preview-card > h1::before {
		content: "";
		position: absolute;
		left: -14px;
		top: 0.18em;
		width: 4px;
		height: 0.8em;
		border-radius: 4px;
		background: var(--primary, #1f9d8a);
	}

	.preview-tags {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
		margin-bottom: 14px;
		color: var(--text-50, #667085);
		font-size: 12px;
	}

	.preview-cover {
		width: 100%;
		max-height: 260px;
		object-fit: cover;
		border-radius: 8px;
		margin: 10px 0 24px;
	}

	.preview-body {
		max-width: none;
		overflow: visible;
	}

	.preview-body :global(img) {
		max-width: 100%;
		border-radius: 8px;
	}

	.album-preview-cover {
		max-height: 300px;
		margin-top: 0;
	}

	.album-preview-description {
		color: var(--text-50, #667085);
		line-height: 1.8;
	}

	.album-preview-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
		margin-top: 14px;
	}

	.album-preview-grid img {
		width: 100%;
		aspect-ratio: 1;
		object-fit: cover;
		border-radius: 8px;
		background: rgba(32, 36, 44, 0.06);
	}

	.diary-preview-card > p {
		margin-bottom: 14px;
		color: var(--text, #20242c);
		font-size: 15px;
		line-height: 1.8;
		white-space: pre-wrap;
	}

	.diary-preview-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
		margin-bottom: 14px;
	}

	.diary-preview-grid.single {
		grid-template-columns: 1fr;
	}

	.diary-preview-grid img {
		width: 100%;
		aspect-ratio: 1;
		object-fit: cover;
		border-radius: 8px;
		background: rgba(32, 36, 44, 0.06);
	}

	:global(.dark) .markdown-editor,
	:global(.dark) .field input,
	:global(.dark) .field textarea,
	:global(.dark) .field select,
	:global(.dark) .toggle-field,
	:global(.dark) .toolbar,
	:global(.dark) .toolbar-popover,
	:global(.dark) .post-preview-card,
	:global(.dark) .search-box,
	:global(.dark) .tag-filter button,
	:global(.dark) .resource-node,
	:global(.dark) .tool-group,
	:global(.dark) .user-chip,
	:global(.dark) .asset-strip div,
	:global(.dark) .cover-uploader,
	:global(.dark) .swatches button,
	:global(.dark) .custom-swatches input,
	:global(.dark) .popover-controls input,
	:global(.dark) .popover-controls button,
	:global(.dark) .workspace-tabs,
	:global(.dark) .workspace-tabs button.active,
	:global(.dark) .album-photo-card,
	:global(.dark) .album-photo-media button,
	:global(.dark) .diary-image-grid figure,
	:global(.dark) .sidebar,
	:global(.dark) .editor-panel,
	:global(.dark) .preview-panel,
	:global(.dark) .meta-shell,
	:global(.dark) .field-group,
	:global(.dark) .file-card {
		background: color-mix(in oklch, #0f172a 94%, transparent);
		color: #e5eefb;
		border-color: rgba(148, 163, 184, 0.18);
	}

	:global(.dark) .post-open span,
	:global(.dark) .post-open small,
	:global(.dark) .preview-header small,
	:global(.dark) .publish-bar span,
	:global(.dark) label small,
	:global(.dark) .empty,
	:global(.dark) .resource-toolbar span,
	:global(.dark) .cover-field p,
	:global(.dark) .field-group p,
	:global(.dark) .photo-card-footer small,
	:global(.dark) .diary-image-grid figcaption,
	:global(.dark) .album-preview-description,
	:global(.dark) .preview-meta,
	:global(.dark) .preview-tags {
		color: #94a3b8;
	}

	:global(.dark) .post-open .post-title {
		color: #f8fafc;
	}

	:global(.dark) .user-chip span {
		color: #f8fafc;
	}

	:global(.dark) .workspace-tabs button.active {
		color: #f8fafc;
	}

	:global(.dark) .user-chip button {
		color: #fb7185;
	}

	:global(.dark) .meta-toggle,
	:global(.dark) .meta-toggle span,
	:global(.dark) .field-group h2,
	:global(.dark) .field > span,
	:global(.dark) .toggle-field > span,
	:global(.dark) .cover-field span,
	:global(.dark) .preview-header span,
	:global(.dark) .diary-preview-card > p,
	:global(.dark) .post-preview-card > h1 {
		color: #f8fafc;
	}

	:global(.dark) .meta-toggle {
		background: linear-gradient(90deg, rgba(20, 184, 166, 0.16), rgba(236, 72, 153, 0.12));
	}

	:global(.dark) .tool-group button,
	:global(.dark) .toolbar-popover button {
		color: #e5eefb;
	}

	:global(.dark) .tool-group button:hover,
	:global(.dark) .tool-group button:focus-visible,
	:global(.dark) .toolbar-popover button:hover,
	:global(.dark) .toolbar-popover button:focus-visible {
		background: rgba(20, 184, 166, 0.16);
		color: #5eead4;
	}

	:global(.dark) .tool-group :global(svg),
	:global(.dark) .toolbar-popover :global(svg) {
		color: currentColor;
	}

	:global(.dark) .toolbar-popover strong,
	:global(.dark) .toolbar-popover label {
		color: #f8fafc;
	}

	:global(.dark) .toolbar-popover p {
		color: #94a3b8;
	}

	:global(.dark) .table-picker button {
		background: rgba(30, 41, 59, 0.96);
		border: 1px solid rgba(148, 163, 184, 0.36);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
	}

	:global(.dark) .table-picker button:hover,
	:global(.dark) .table-picker button:focus-visible {
		background: rgba(20, 184, 166, 0.2);
		border-color: rgba(94, 234, 212, 0.68);
	}

	:global(.dark) .table-picker button.active {
		background: #14b8a6;
		border-color: #5eead4;
		box-shadow: 0 0 0 1px rgba(94, 234, 212, 0.22);
	}

	:global(.dark) .popover-controls button {
		background: #14b8a6;
		color: #04111d;
	}

	.publish-bar .primary-action > span {
		color: #fff !important;
	}

	:global(.dark) .post-preview-scroll {
		background:
			linear-gradient(180deg, rgba(31, 157, 138, 0.08), transparent 170px),
			#0b1220;
	}

	:global(.dark) .markdown-editor {
		background: #0b1220;
		color: #e5eefb;
		border-color: rgba(148, 163, 184, 0.18);
	}

	.loading-mask {
		position: fixed;
		right: 24px;
		bottom: 24px;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 10px 14px;
		border-radius: 8px;
		background: #20242c;
		color: #fff;
		box-shadow: 0 18px 40px rgba(0, 0, 0, 0.18);
		z-index: 20;
	}

	.loading-mask :global(svg) {
		animation: spin 1s linear infinite;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	@media (max-width: 1280px) and (min-width: 861px) {
		.workspace {
			grid-template-columns: minmax(280px, 320px) minmax(0, 1fr);
			grid-template-areas:
				"sidebar editor"
				"sidebar preview";
		}

		.sidebar {
			grid-area: sidebar;
			position: sticky;
			top: 18px;
			max-height: calc(100vh - 48px);
		}

		.editor-panel {
			grid-area: editor;
			min-width: 0;
		}

		.preview-panel {
			grid-area: preview;
			position: static;
			max-height: none;
			min-width: 0;
		}

		.album-photo-card {
			grid-template-columns: 180px minmax(0, 1fr);
		}
	}

	@media (max-width: 860px) {
		.admin-shell {
			padding: 14px;
		}

		.topbar,
		.publish-bar {
			align-items: stretch;
			flex-direction: column;
		}

		.topbar-actions {
			align-items: stretch;
			flex-wrap: wrap;
		}

		.workspace-tabs {
			width: 100%;
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.workspace-tabs button {
			width: 100%;
			min-width: 0;
			padding: 0 8px;
			overflow: hidden;
		}

		.workspace,
		.form-grid,
		.file-card,
		.album-photo-card,
		.album-photo-fields,
		.album-preview-grid,
		.diary-image-grid,
		.diary-preview-grid {
			grid-template-columns: 1fr;
		}

		.workspace {
			grid-template-areas: none;
		}

		.sidebar,
		.editor-panel,
		.preview-panel {
			grid-area: auto;
			grid-column: 1;
			grid-row: auto;
		}

		.sidebar,
		.preview-panel {
			position: static;
			max-height: none;
		}

		.toolbar {
			position: relative;
		}
	}
</style>
