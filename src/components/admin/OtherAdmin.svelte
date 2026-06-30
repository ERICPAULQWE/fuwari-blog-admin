<script lang="ts">
	import { onMount } from "svelte";
	import Icon from "@iconify/svelte";

	type ContentSource = "github" | "local";

	type Upload = {
		name: string;
		key: string;
		url: string;
		size?: number;
		mime?: string;
	};

	type AdminFriend = {
		id: number;
		title: string;
		imgurl: string;
		desc: string;
		siteurl: string;
		tags: string[];
	};

	type AdminProject = {
		id: string;
		title: string;
		description: string;
		image: string;
		category: "web" | "mobile" | "desktop" | "other";
		techStack: string[];
		status: "completed" | "in-progress" | "planned";
		liveDemo?: string;
		sourceCode?: string;
		visitUrl?: string;
		startDate: string;
		endDate?: string;
		featured?: boolean;
		tags?: string[];
		showImage?: boolean;
	};

	type AdminSkill = {
		id: string;
		name: string;
		description: string;
		icon: string;
		category: "frontend" | "backend" | "database" | "tools" | "other";
		level: "beginner" | "intermediate" | "advanced" | "expert";
		experience: {
			years: number;
			months: number;
		};
		projects?: string[];
		certifications?: string[];
		color?: string;
	};

	type AdminTimelineLink = {
		name: string;
		url: string;
		type: "website" | "certificate" | "project" | "other";
	};

	type AdminTimelineItem = {
		id: string;
		title: string;
		description: string;
		type: "education" | "work" | "project" | "achievement";
		startDate: string;
		endDate?: string;
		location?: string;
		organization?: string;
		position?: string;
		skills?: string[];
		achievements?: string[];
		links?: AdminTimelineLink[];
		icon?: string;
		color?: string;
		featured?: boolean;
	};

	type AdminMusicTrack = {
		id: number;
		title: string;
		artist: string;
		cover: string;
		url: string;
		duration: number;
		size?: number;
	};

	type AdminHomeImages = {
		desktop: string[];
		mobile: string[];
		r2Keys: string[];
		position: "top" | "center" | "bottom";
		carousel: {
			enable: boolean;
			interval: number;
			switchable: boolean;
		};
		waves: {
			enable: boolean;
			performanceMode: boolean;
			mobileDisable: boolean;
			switchable: boolean;
		};
		imageApi: {
			enable: boolean;
			url: string;
		};
		homeText: {
			enable: boolean;
			title: string;
			subtitle: string[];
			switchable: boolean;
			typewriter: {
				enable: boolean;
				speed: number;
				deleteSpeed: number;
				pauseTime: number;
			};
		};
		credit: {
			enable: boolean;
			text: string;
			url: string;
		};
		navbar: {
			transparentMode: "semi" | "full" | "semifull";
		};
	};

	type AdminProfileLink = {
		name: string;
		url: string;
		icon: string;
	};

	type AdminSiteInfo = {
		profile: {
			avatar: string;
			name: string;
			bio: string;
			typewriter: {
				enable: boolean;
				speed: number;
			};
			links: AdminProfileLink[];
		};
		announcement: {
			title: string;
			content: string;
			icon: string;
			type: "info" | "warning" | "success" | "error";
			closable: boolean;
			link: {
				enable: boolean;
				text: string;
				url: string;
				external: boolean;
			};
		};
	};

	type AdminOtherData = {
		friends: AdminFriend[];
		projects: AdminProject[];
		skills: AdminSkill[];
		timeline: AdminTimelineItem[];
		music: AdminMusicTrack[];
		homeImages: AdminHomeImages;
		siteInfo: AdminSiteInfo;
		source: ContentSource;
	};

	type MusicUpload = {
		name: string;
		path: string;
		url: string;
		size?: number;
		mime?: string;
	};

	type OtherCategory = "site" | "music" | "friends" | "projects" | "skills" | "timeline" | "home";

	type OtherItem = AdminFriend | AdminProject | AdminSkill | AdminTimelineItem | AdminMusicTrack;

	export let source: ContentSource = "github";
	export let onSourceChange: (source: ContentSource) => void = () => undefined;
	export let onMessage: (message: string) => void = () => undefined;
	export let onError: (error: string) => void = () => undefined;
	export let onAuthExpired: () => void = () => undefined;

	const categoryMeta: Record<
		OtherCategory,
		{ title: string; path: string; icon: string; description: string }
	> = {
		site: {
			title: "网站信息",
			path: "src/config/profileConfig.ts + src/config/announcementConfig.ts",
			icon: "material-symbols:badge-outline-rounded",
			description: "修改站长头像、名称、介绍、社交链接和网站公告。",
		},
		music: {
			title: "网站音乐",
			path: "src/components/widgets/music-player/constants.ts + public/assets/music/url",
			icon: "material-symbols:queue-music-rounded",
			description: "管理网站音乐播放器使用的本地音频、标题、歌手、封面和时长。",
		},
		friends: {
			title: "友链",
			path: "src/data/friends.ts",
			icon: "material-symbols:diversity-3-rounded",
			description: "修改友链卡片的头像、站点、描述和标签。",
		},
		projects: {
			title: "项目展示",
			path: "src/data/projects.ts",
			icon: "material-symbols:code-blocks-rounded",
			description: "维护项目卡片、分类、技术栈、链接和展示状态。",
		},
		skills: {
			title: "技能展示",
			path: "src/data/skills.ts",
			icon: "material-symbols:psychology-outline-rounded",
			description: "维护技能图标、熟练度、经验、关联项目和证书。",
		},
		timeline: {
			title: "时间线",
			path: "src/data/timeline.ts",
			icon: "material-symbols:route",
			description: "维护教育、工作、项目和成就节点。",
		},
		home: {
			title: "首页图",
			path: "src/config/siteConfig.ts",
			icon: "material-symbols:imagesmode-rounded",
			description: "修改首页横幅 desktop/mobile 图片和相关展示参数。",
		},
	};

	const categoryOrder: OtherCategory[] = ["site", "music", "friends", "projects", "skills", "timeline", "home"];
	const today = () => new Date().toISOString().slice(0, 10);
	const localAssetUrls = import.meta.glob("../../assets/**/*", {
		eager: true,
		import: "default",
		query: "?url",
	}) as Record<string, string>;

	let loading = false;
	let saving = false;
	let uploading = false;
	let activeCategory: OtherCategory = "friends";
	let selectedId = "";
	let search = "";
	let imageInput: HTMLInputElement;
	let musicInput: HTMLInputElement;
	let imageTarget: "desktop" | "mobile" | "project" | "friend" | "profile" | "music-cover" = "desktop";
	let pendingHomeDeleteKeys: string[] = [];
	let pendingSiteDeleteKeys: string[] = [];
	let pendingMusicCoverDeleteKeys: string[] = [];
	let pendingMusicDeletePaths: string[] = [];
	let profileAvatarUpload: Upload | null = null;
	let musicCoverUploads: Record<string, Upload> = {};

	let friends: AdminFriend[] = [];
	let projects: AdminProject[] = [];
	let skills: AdminSkill[] = [];
	let timeline: AdminTimelineItem[] = [];
	let music: AdminMusicTrack[] = [];
	let homeImages: AdminHomeImages = defaultHomeImages();
	let siteInfo: AdminSiteInfo = defaultSiteInfo();

	let friendTagText = "";
	let projectTechText = "";
	let projectTagText = "";
	let skillProjectText = "";
	let skillCertificationText = "";
	let timelineSkillText = "";
	let timelineAchievementText = "";

	$: currentItems = itemsForCategory(activeCategory);
	$: filteredItems = currentItems.filter((item) =>
		[labelForItem(item), idForItem(item), extraForItem(item)]
			.join(" ")
			.toLowerCase()
			.includes(search.trim().toLowerCase()),
	);
	$: selectedItem = currentItems.find((item) => idForItem(item) === selectedId);
	$: category = categoryMeta[activeCategory];

	async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
		const response = await fetch(url, {
			...options,
			headers: {
				"Content-Type": "application/json",
				...(options.headers ?? {}),
			},
		});

		if (response.status === 401) {
			onAuthExpired();
			throw new Error("请先登录后台。");
		}
		if (!response.ok) {
			const data = await response.json().catch(() => ({}));
			throw new Error(data.error ?? `请求失败：${response.status}`);
		}
		return (await response.json()) as T;
	}

	function defaultHomeImages(): AdminHomeImages {
		return {
			desktop: [],
			mobile: [],
			r2Keys: [],
			position: "center",
			carousel: { enable: true, interval: 3, switchable: true },
			waves: {
				enable: true,
				performanceMode: false,
				mobileDisable: false,
				switchable: true,
			},
			imageApi: { enable: false, url: "" },
			homeText: {
				enable: true,
				title: "",
				subtitle: [],
				switchable: true,
				typewriter: {
					enable: true,
					speed: 100,
					deleteSpeed: 50,
					pauseTime: 2000,
				},
			},
			credit: { enable: false, text: "", url: "" },
			navbar: { transparentMode: "semifull" },
		};
	}

	function defaultSiteInfo(): AdminSiteInfo {
		return {
			profile: {
				avatar: "",
				name: "",
				bio: "",
				typewriter: {
					enable: true,
					speed: 80,
				},
				links: [],
			},
			announcement: {
				title: "",
				content: "",
				icon: "",
				type: "info",
				closable: true,
				link: {
					enable: false,
					text: "",
					url: "",
					external: false,
				},
			},
		};
	}

	function defaultFriend(): AdminFriend {
		return {
			id: Date.now(),
			title: "",
			imgurl: "",
			desc: "",
			siteurl: "",
			tags: [],
		};
	}

	function defaultProject(): AdminProject {
		return {
			id: "",
			title: "",
			description: "",
			image: "",
			category: "web",
			techStack: [],
			status: "planned",
			sourceCode: "",
			visitUrl: "",
			liveDemo: "",
			startDate: today(),
			endDate: "",
			featured: false,
			tags: [],
			showImage: true,
		};
	}

	function defaultSkill(): AdminSkill {
		return {
			id: "",
			name: "",
			description: "",
			icon: "material-symbols:widgets-outline-rounded",
			category: "other",
			level: "beginner",
			experience: { years: 0, months: 0 },
			projects: [],
			certifications: [],
			color: "#1f9d8a",
		};
	}

	function defaultTimelineItem(): AdminTimelineItem {
		return {
			id: "",
			title: "",
			description: "",
			type: "project",
			startDate: today(),
			endDate: "",
			location: "",
			organization: "",
			position: "",
			skills: [],
			achievements: [],
			links: [],
			icon: "material-symbols:code",
			color: "#1f9d8a",
			featured: false,
		};
	}

	function defaultMusicTrack(): AdminMusicTrack {
		const nextId = Math.max(0, ...music.map((item) => Number(item.id) || 0)) + 1;
		return {
			id: nextId,
			title: "",
			artist: "",
			cover: "",
			url: "",
			duration: 0,
			size: undefined,
		};
	}

	function tagsFromValue(value: string) {
		return value
			.split(",")
			.map((item) => item.trim())
			.filter(Boolean);
	}

	function linesFromValue(value: string) {
		return value
			.split("\n")
			.map((item) => item.trim())
			.filter(Boolean);
	}

	function normalizeId(value: string) {
		return (
			value
				.trim()
				.toLowerCase()
				.replace(/[^a-z0-9_-]+/g, "-")
				.replace(/-+/g, "-")
				.replace(/^-|-$/g, "") || `item-${Date.now()}`
		);
	}

	function itemsForCategory(categoryName: OtherCategory): OtherItem[] {
		if (categoryName === "music") return music;
		if (categoryName === "friends") return friends;
		if (categoryName === "projects") return projects;
		if (categoryName === "skills") return skills;
		if (categoryName === "timeline") return timeline;
		return [];
	}

	function idForItem(item: OtherItem) {
		return String(item.id);
	}

	function labelForItem(item: OtherItem) {
		if ("artist" in item) return item.title || item.url || idForItem(item);
		if ("title" in item) return item.title || idForItem(item);
		return item.name || item.id;
	}

	function iconForItem(item: OtherItem) {
		if ("artist" in item) return "material-symbols:music-note-rounded";
		if ("siteurl" in item) return "material-symbols:link-rounded";
		if ("techStack" in item) return "material-symbols:code-blocks-rounded";
		if ("level" in item) return item.icon || "material-symbols:psychology-outline-rounded";
		return item.icon || "material-symbols:route";
	}

	function extraForItem(item: OtherItem) {
		if ("artist" in item) {
			const size = formatBytes(item.size);
			return [size, item.artist || item.url].filter(Boolean).join(" · ");
		}
		if ("siteurl" in item) return `${item.siteurl} ${item.tags.join(" ")}`;
		if ("techStack" in item) return `${item.category} ${item.status} ${item.techStack.join(" ")} ${(item.tags ?? []).join(" ")}`;
		if ("level" in item) return `${item.category} ${item.level} ${(item.projects ?? []).join(" ")}`;
		return `${item.type} ${(item.skills ?? []).join(" ")} ${(item.achievements ?? []).join(" ")}`;
	}

	function switchCategory(categoryName: OtherCategory) {
		activeCategory = categoryName;
		search = "";
		const first = itemsForCategory(categoryName)[0];
		selectedId = first ? idForItem(first) : "";
		syncEditorTexts();
	}

	function selectItem(id: string) {
		selectedId = id;
		syncEditorTexts();
	}

	function syncEditorTexts() {
		if (activeCategory === "friends") {
			const item = friends.find((friend) => String(friend.id) === selectedId);
			friendTagText = (item?.tags ?? []).join(", ");
		}
		if (activeCategory === "projects") {
			const item = projects.find((project) => project.id === selectedId);
			projectTechText = (item?.techStack ?? []).join(", ");
			projectTagText = (item?.tags ?? []).join(", ");
		}
		if (activeCategory === "skills") {
			const item = skills.find((skill) => skill.id === selectedId);
			skillProjectText = (item?.projects ?? []).join(", ");
			skillCertificationText = (item?.certifications ?? []).join("\n");
		}
		if (activeCategory === "timeline") {
			const item = timeline.find((entry) => entry.id === selectedId);
			timelineSkillText = (item?.skills ?? []).join(", ");
			timelineAchievementText = (item?.achievements ?? []).join("\n");
		}
	}

	function newItem() {
		if (activeCategory === "music") {
			const item = defaultMusicTrack();
			music = [item, ...music];
			selectedId = String(item.id);
		}
		if (activeCategory === "friends") {
			const item = defaultFriend();
			friends = [item, ...friends];
			selectedId = String(item.id);
		}
		if (activeCategory === "projects") {
			const item = defaultProject();
			item.id = normalizeId("new-project");
			projects = [item, ...projects];
			selectedId = item.id;
		}
		if (activeCategory === "skills") {
			const item = defaultSkill();
			item.id = normalizeId("new-skill");
			skills = [item, ...skills];
			selectedId = item.id;
		}
		if (activeCategory === "timeline") {
			const item = defaultTimelineItem();
			item.id = normalizeId("new-timeline");
			timeline = [item, ...timeline];
			selectedId = item.id;
		}
		syncEditorTexts();
		onMessage(`已创建空白${category.title}条目。`);
	}

	function deleteItem() {
		if (!selectedId) return;
		if (!confirm(`确定删除当前${category.title}条目吗？`)) return;
		if (activeCategory === "music") {
			const track = music.find((item) => String(item.id) === selectedId);
			const filePath = musicUrlToAssetPath(track?.url ?? "");
			if (filePath) pendingMusicDeletePaths = [...new Set([...pendingMusicDeletePaths, filePath])];
			const coverUpload = musicCoverUploads[selectedId];
			if (coverUpload?.key) {
				pendingMusicCoverDeleteKeys = [...new Set([...pendingMusicCoverDeleteKeys, coverUpload.key])];
				const { [selectedId]: _removed, ...rest } = musicCoverUploads;
				musicCoverUploads = rest;
			}
			music = music.filter((item) => String(item.id) !== selectedId);
		}
		if (activeCategory === "friends") friends = friends.filter((item) => String(item.id) !== selectedId);
		if (activeCategory === "projects") projects = projects.filter((item) => item.id !== selectedId);
		if (activeCategory === "skills") skills = skills.filter((item) => item.id !== selectedId);
		if (activeCategory === "timeline") timeline = timeline.filter((item) => item.id !== selectedId);
		selectedId = itemsForCategory(activeCategory)[0]
			? idForItem(itemsForCategory(activeCategory)[0])
			: "";
		syncEditorTexts();
		onMessage("条目已移除，保存后生效。");
	}

	function updateProfile(patch: Partial<AdminSiteInfo["profile"]>) {
		siteInfo = {
			...siteInfo,
			profile: { ...siteInfo.profile, ...patch },
		};
	}

	function updateProfileAvatar(value: string) {
		if (profileAvatarUpload?.key && profileAvatarUpload.url !== value) {
			pendingSiteDeleteKeys = [...new Set([...pendingSiteDeleteKeys, profileAvatarUpload.key])];
			profileAvatarUpload = null;
		}
		updateProfile({ avatar: value });
	}

	function updateAnnouncement(patch: Partial<AdminSiteInfo["announcement"]>) {
		siteInfo = {
			...siteInfo,
			announcement: { ...siteInfo.announcement, ...patch },
		};
	}

	function updateAnnouncementLink(patch: Partial<AdminSiteInfo["announcement"]["link"]>) {
		updateAnnouncement({
			link: { ...siteInfo.announcement.link, ...patch },
		});
	}

	function updateProfileTypewriter(patch: Partial<AdminSiteInfo["profile"]["typewriter"]>) {
		updateProfile({
			typewriter: { ...siteInfo.profile.typewriter, ...patch },
		});
	}

	function addProfileLink() {
		updateProfile({
			links: [
				...siteInfo.profile.links,
				{ name: "", icon: "material-symbols:link-rounded", url: "" },
			],
		});
	}

	function updateProfileLink(index: number, patch: Partial<AdminProfileLink>) {
		const links = [...siteInfo.profile.links];
		links[index] = { ...links[index], ...patch };
		updateProfile({ links });
	}

	function removeProfileLink(index: number) {
		updateProfile({
			links: siteInfo.profile.links.filter((_, itemIndex) => itemIndex !== index),
		});
	}

	function updateMusicTrack(patch: Partial<AdminMusicTrack>) {
		music = music.map((item) =>
			String(item.id) === selectedId ? { ...item, ...patch } : item,
		);
		if (patch.id !== undefined) selectedId = String(patch.id);
	}

	function updateMusicCover(value: string) {
		const coverUpload = musicCoverUploads[selectedId];
		if (coverUpload?.key && coverUpload.url !== value) {
			pendingMusicCoverDeleteKeys = [...new Set([...pendingMusicCoverDeleteKeys, coverUpload.key])];
			const { [selectedId]: _removed, ...rest } = musicCoverUploads;
			musicCoverUploads = rest;
		}
		updateMusicTrack({ cover: value });
	}

	function updateFriend(patch: Partial<AdminFriend>) {
		const previousId = selectedId;
		friends = friends.map((item) =>
			String(item.id) === selectedId ? { ...item, ...patch } : item,
		);
		if (patch.id !== undefined && String(patch.id) !== previousId) {
			selectedId = String(patch.id);
		}
	}

	function updateFriendId(value: string) {
		const nextId = Number(value);
		if (!value.trim() || !Number.isFinite(nextId)) return;
		updateFriend({ id: nextId });
	}

	function updateSelectedProject(patch: Partial<AdminProject>) {
		projects = projects.map((item) =>
			item.id === selectedId ? { ...item, ...patch } : item,
		);
		if (patch.id) selectedId = patch.id;
	}

	function updateSelectedSkill(patch: Partial<AdminSkill>) {
		skills = skills.map((item) =>
			item.id === selectedId ? { ...item, ...patch } : item,
		);
		if (patch.id) selectedId = patch.id;
	}

	function updateSelectedTimeline(patch: Partial<AdminTimelineItem>) {
		timeline = timeline.map((item) =>
			item.id === selectedId ? { ...item, ...patch } : item,
		);
		if (patch.id) selectedId = patch.id;
	}

	function updateTimelineLink(index: number, patch: Partial<AdminTimelineLink>) {
		const item = timeline.find((entry) => entry.id === selectedId);
		if (!item) return;
		const links = [...(item.links ?? [])];
		links[index] = { ...links[index], ...patch };
		updateSelectedTimeline({ links });
	}

	function addTimelineLink() {
		const item = timeline.find((entry) => entry.id === selectedId);
		if (!item) return;
		updateSelectedTimeline({
			links: [...(item.links ?? []), { name: "", url: "", type: "website" }],
		});
	}

	function removeTimelineLink(index: number) {
		const item = timeline.find((entry) => entry.id === selectedId);
		if (!item) return;
		updateSelectedTimeline({
			links: (item.links ?? []).filter((_, itemIndex) => itemIndex !== index),
		});
	}

	async function loadData() {
		loading = true;
		onError("");
		try {
			const data = await requestJson<AdminOtherData>("/api/admin/other/");
			friends = data.friends;
			projects = data.projects;
			skills = data.skills;
			timeline = data.timeline;
			music = data.music ?? [];
			homeImages = data.homeImages;
			siteInfo = data.siteInfo ?? defaultSiteInfo();
			pendingHomeDeleteKeys = [];
			pendingSiteDeleteKeys = [];
			pendingMusicCoverDeleteKeys = [];
			pendingMusicDeletePaths = [];
			profileAvatarUpload = null;
			musicCoverUploads = {};
			onSourceChange(data.source);
			source = data.source;
			if (!selectedId && itemsForCategory(activeCategory)[0]) {
				selectedId = idForItem(itemsForCategory(activeCategory)[0]);
			}
			syncEditorTexts();
		} catch (err) {
			onError(err instanceof Error ? err.message : "读取其他管理数据失败。");
		} finally {
			loading = false;
		}
	}

	function payloadForActiveCategory() {
		if (activeCategory === "site") return { siteInfo, deleteR2Keys: pendingSiteDeleteKeys };
		if (activeCategory === "music") {
			return {
				music,
				deleteMusicPaths: pendingMusicDeletePaths,
				deleteR2Keys: pendingMusicCoverDeleteKeys,
			};
		}
		if (activeCategory === "friends") return { friends };
		if (activeCategory === "projects") return { projects };
		if (activeCategory === "skills") return { skills };
		if (activeCategory === "timeline") return { timeline };
		return { homeImages, deleteR2Keys: pendingHomeDeleteKeys };
	}

	function validateActiveCategory() {
		if (activeCategory === "site") {
			if (!siteInfo.profile.name.trim()) {
				throw new Error("站长名称是必填字段。");
			}
			if (siteInfo.announcement.link.enable && !siteInfo.announcement.link.url.trim()) {
				throw new Error("启用公告链接时，链接地址是必填字段。");
			}
			for (const link of siteInfo.profile.links) {
				if (!link.name.trim() || !link.url.trim() || !link.icon.trim()) {
					throw new Error("社交链接的名称、URL 和图标都需要填写。");
				}
			}
		}
		if (activeCategory === "friends") {
			for (const item of friends) {
				if (!item.title.trim() || !item.siteurl.trim()) {
					throw new Error("友链标题和站点地址是必填字段。");
				}
			}
		}
		if (activeCategory === "music") {
			const ids = new Set<number>();
			for (const item of music) {
				if (!Number.isFinite(Number(item.id)) || !item.title.trim() || !item.url.trim()) {
					throw new Error("音乐 ID、标题和音频地址是必填字段。");
				}
				if (ids.has(Number(item.id))) {
					throw new Error("音乐 ID 不能重复。");
				}
				ids.add(Number(item.id));
			}
		}
		if (activeCategory === "projects") {
			for (const item of projects) {
				if (!item.id.trim() || !item.title.trim() || !item.startDate) {
					throw new Error("项目 ID、标题和开始日期是必填字段。");
				}
			}
		}
		if (activeCategory === "skills") {
			for (const item of skills) {
				if (!item.id.trim() || !item.name.trim() || !item.icon.trim()) {
					throw new Error("技能 ID、名称和图标是必填字段。");
				}
			}
		}
		if (activeCategory === "timeline") {
			for (const item of timeline) {
				if (!item.id.trim() || !item.title.trim() || !item.startDate) {
					throw new Error("时间线 ID、标题和开始日期是必填字段。");
				}
			}
		}
		if (activeCategory === "home" && homeImages.desktop.length + homeImages.mobile.length === 0) {
			throw new Error("首页图至少需要保留一张 desktop 或 mobile 图片。");
		}
	}

	async function saveCurrentCategory() {
		try {
			validateActiveCategory();
			saving = true;
			onError("");
			const result = await requestJson<{ paths: string[]; deletedR2: number; deletedMusic?: number }>(
				"/api/admin/other/",
				{
					method: "PUT",
					body: JSON.stringify(payloadForActiveCategory()),
				},
			);
			if (activeCategory === "home") pendingHomeDeleteKeys = [];
			if (activeCategory === "music") {
				pendingMusicDeletePaths = [];
				pendingMusicCoverDeleteKeys = [];
				musicCoverUploads = {};
			}
			if (activeCategory === "site") {
				pendingSiteDeleteKeys = [];
				profileAvatarUpload = null;
			}
			onMessage(
				`已保存 ${category.title}：${result.paths.join(", ")}${
					result.deletedR2 ? `，同步删除 ${result.deletedR2} 个 R2 对象` : ""
				}`,
			);
			if (result.deletedMusic) {
				onMessage(`同步删除 ${result.deletedMusic} 个音乐文件。`);
			}
			await loadData();
		} catch (err) {
			onError(err instanceof Error ? err.message : "保存失败。");
		} finally {
			saving = false;
		}
	}

	async function uploadSiteImage(file: File): Promise<Upload> {
		const formData = new FormData();
		const safeName = file.name.replace(/\s+/g, "-");
		formData.set("file", file, safeName);
		const response = await fetch("/api/admin/site-image/", {
			method: "POST",
			body: formData,
		});

		if (response.status === 401) {
			onAuthExpired();
			throw new Error("请先登录后台。");
		}
		if (!response.ok) {
			const data = await response.json().catch(() => ({}));
			throw new Error(data.error ?? `图片上传失败：${response.status}`);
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

	function pickImage(target: typeof imageTarget) {
		imageTarget = target;
		imageInput?.click();
	}

	function previewImageUrl(value: string) {
		const image = value.trim();
		if (
			!image ||
			image.startsWith("/") ||
			image.startsWith("http://") ||
			image.startsWith("https://") ||
			image.startsWith("data:") ||
			image.startsWith("blob:")
		) {
			return image;
		}

		const normalized = image.replaceAll("\\", "/").replace(/^src\//, "");
		return localAssetUrls[`../../${normalized}`] ?? image;
	}

	async function addSiteImages(event: Event) {
		const input = event.target as HTMLInputElement;
		const files = Array.from(input.files ?? []);
		if (!files.length) return;
		uploading = true;
		onError("");
		try {
			const uploads = await Promise.all(files.map(uploadSiteImage));
			if (imageTarget === "desktop" || imageTarget === "mobile") {
				homeImages = {
					...homeImages,
					[imageTarget]: [...homeImages[imageTarget], ...uploads.map((upload) => upload.url)],
					r2Keys: [...new Set([...homeImages.r2Keys, ...uploads.map((upload) => upload.key)])],
				};
			}
			if (imageTarget === "project") {
				const project = projects.find((item) => item.id === selectedId);
				if (project) updateSelectedProject({ image: uploads[0]?.url ?? project.image });
			}
			if (imageTarget === "friend") {
				const friend = friends.find((item) => String(item.id) === selectedId);
				if (friend) updateFriend({ imgurl: uploads[0]?.url ?? friend.imgurl });
			}
			if (imageTarget === "profile") {
				const upload = uploads[0];
				if (upload) {
					if (profileAvatarUpload?.key && profileAvatarUpload.url !== upload.url) {
						pendingSiteDeleteKeys = [...new Set([...pendingSiteDeleteKeys, profileAvatarUpload.key])];
					}
					profileAvatarUpload = upload;
					updateProfile({ avatar: upload.url });
				}
			}
			if (imageTarget === "music-cover") {
				const upload = uploads[0];
				if (upload) {
					const previous = musicCoverUploads[selectedId];
					if (previous?.key && previous.url !== upload.url) {
						pendingMusicCoverDeleteKeys = [...new Set([...pendingMusicCoverDeleteKeys, previous.key])];
					}
					musicCoverUploads = { ...musicCoverUploads, [selectedId]: upload };
					updateMusicTrack({ cover: upload.url });
				}
			}
			onMessage(`已上传 ${uploads.length} 张图片到 R2。`);
		} catch (err) {
			onError(err instanceof Error ? err.message : "图片上传失败。");
		} finally {
			uploading = false;
			input.value = "";
		}
	}

	function r2KeyFromUrl(url: string) {
		return homeImages.r2Keys.find((key) => url.includes(key.split("/").map(encodeURIComponent).join("/")));
	}

	function removeProfileAvatar() {
		if (profileAvatarUpload?.key && siteInfo.profile.avatar === profileAvatarUpload.url) {
			pendingSiteDeleteKeys = [...new Set([...pendingSiteDeleteKeys, profileAvatarUpload.key])];
			profileAvatarUpload = null;
		}
		updateProfile({ avatar: "" });
		onMessage("站长头像已移除，保存后会同步删除已记录的 R2 对象。");
	}

	function removeHomeImage(kind: "desktop" | "mobile", index: number) {
		const url = homeImages[kind][index];
		const key = r2KeyFromUrl(url);
		if (key) pendingHomeDeleteKeys = [...new Set([...pendingHomeDeleteKeys, key])];
		homeImages = {
			...homeImages,
			[kind]: homeImages[kind].filter((_, itemIndex) => itemIndex !== index),
		};
		onMessage(key ? "首页图已移除，保存后会同步删除 R2 对象。" : "首页图已移除。");
	}

	function musicUrlToAssetPath(url: string) {
		const text = url.trim();
		if (!text || text.startsWith("http://") || text.startsWith("https://")) return "";
		const withoutQuery = text.split(/[?#]/, 1)[0] ?? "";
		const normalized = withoutQuery.replace(/^\/+/, "");
		const publicPath = normalized.startsWith("public/") ? normalized : `public/${normalized}`;
		return publicPath.startsWith("public/assets/music/url/") && !publicPath.includes("../")
			? publicPath
			: "";
	}

	function displayMusicUrl(url: string) {
		return url ? (url.startsWith("/") || url.startsWith("http") ? url : `/${url}`) : "";
	}

	function formatBytes(size: number | undefined = undefined) {
		if (!size || size <= 0) return "";
		if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
		return `${(size / 1024 / 1024).toFixed(1)} MB`;
	}

	async function uploadMusicAudio(file: File): Promise<MusicUpload> {
		const formData = new FormData();
		const safeName = file.name.replace(/\s+/g, "-");
		formData.set("file", file, safeName);
		const response = await fetch("/api/admin/music-file/", {
			method: "POST",
			body: formData,
		});

		if (response.status === 401) {
			onAuthExpired();
			throw new Error("请先登录后台。");
		}
		if (!response.ok) {
			const data = await response.json().catch(() => ({}));
			throw new Error(data.error ?? `音乐上传失败：${response.status}`);
		}

		const data = (await response.json()) as MusicUpload;
		return {
			name: data.name,
			path: data.path,
			url: data.url,
			size: data.size,
			mime: data.mime,
		};
	}

	function trackFromUpload(upload: MusicUpload, index: number): AdminMusicTrack {
		const cleanTitle = upload.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
		return {
			id: Math.max(0, ...music.map((item) => Number(item.id) || 0)) + index + 1,
			title: cleanTitle || upload.name,
			artist: "",
			cover: "",
			url: upload.url,
			duration: 0,
			size: upload.size,
		};
	}

	function pickMusicFiles() {
		musicInput?.click();
	}

	async function addMusicFiles(event: Event) {
		const input = event.target as HTMLInputElement;
		const files = Array.from(input.files ?? []);
		if (!files.length) return;
		uploading = true;
		onError("");
		try {
			const uploads = await Promise.all(files.map(uploadMusicAudio));
			const selectedIndex = music.findIndex((item) => String(item.id) === selectedId);
			const nextTracks = uploads.map(trackFromUpload);
			if (selectedIndex >= 0 && music[selectedIndex] && !music[selectedIndex].url) {
				const [first, ...rest] = nextTracks;
				music = music.map((item, index) =>
					index === selectedIndex && first
						? { ...item, url: first.url, title: item.title || first.title, size: first.size }
						: item,
				);
				music = [...music, ...rest];
			} else {
				music = [...music, ...nextTracks];
				selectedId = String(nextTracks[0]?.id ?? selectedId);
			}
			onMessage(`已上传 ${uploads.length} 个音乐文件到本地音乐目录。`);
		} catch (err) {
			onError(err instanceof Error ? err.message : "音乐上传失败。");
		} finally {
			uploading = false;
			input.value = "";
		}
	}

	function removeMusicUrl(track: AdminMusicTrack) {
		const filePath = musicUrlToAssetPath(track.url);
		if (filePath) pendingMusicDeletePaths = [...new Set([...pendingMusicDeletePaths, filePath])];
		updateMusicTrack({ url: "", size: undefined });
		onMessage(filePath ? "音乐文件已移除，保存后会同步删除本地文件。" : "音乐地址已清空。");
	}

	onMount(() => {
		loadData();
	});
</script>

<aside class="sidebar other-sidebar">
	<div class="sidebar-actions">
		<button type="button" class="primary-action compact" on:click={newItem} disabled={activeCategory === "home" || activeCategory === "site"}>
			<Icon icon="material-symbols:add-rounded" />
			<span>新增条目</span>
		</button>
		<button type="button" class="ghost-action" on:click={loadData} title="刷新">
			<Icon icon="material-symbols:refresh-rounded" />
		</button>
	</div>

	<nav class="other-category-list" aria-label="其他管理类别">
		{#each categoryOrder as item}
			<button
				type="button"
				class:active={activeCategory === item}
				on:click={() => switchCategory(item)}
			>
				<Icon icon={categoryMeta[item].icon} />
				<span>{categoryMeta[item].title}</span>
				<small>{item === "home" ? homeImages.desktop.length + homeImages.mobile.length : item === "site" ? 2 : itemsForCategory(item).length}</small>
			</button>
		{/each}
	</nav>

	<p class="boundary-note">
		<Icon icon="material-symbols:info-outline-rounded" />
		{category.description}
	</p>

	{#if activeCategory !== "home" && activeCategory !== "site"}
		<label class="search-box">
			<Icon icon="material-symbols:search-rounded" />
			<input placeholder={`搜索${category.title}`} bind:value={search} />
		</label>

		<div class="post-list other-item-list">
			{#each filteredItems as item}
				<article class:active={selectedId === idForItem(item)}>
					<button type="button" class="post-open" on:click={() => selectItem(idForItem(item))}>
						<strong>
							<Icon icon={iconForItem(item)} />
							<span class="post-title">{labelForItem(item)}</span>
						</strong>
						<span>{idForItem(item)}</span>
						<small>{extraForItem(item)}</small>
					</button>
				</article>
			{/each}
			{#if filteredItems.length === 0}
				<p class="empty">没有匹配的条目。</p>
			{/if}
		</div>
	{/if}
</aside>

<section class="editor-panel other-editor">
	<div class="meta-shell">
		<button type="button" class="meta-toggle">
			<span>
				<Icon icon={category.icon} />
				{category.title}设置
			</span>
		</button>

		{#if activeCategory === "site"}
			<div class="field-groups diary-field-groups">
				<section class="field-group">
					<header>
						<Icon icon="material-symbols:account-circle" />
						<div>
							<h2>站长资料</h2>
							<p>侧边栏个人卡片的头像、名称、介绍和打字机效果。</p>
						</div>
					</header>
					<div class="profile-editor-grid">
						<div class="profile-avatar-editor">
							{#if siteInfo.profile.avatar}
								<img src={previewImageUrl(siteInfo.profile.avatar)} alt={siteInfo.profile.name || "站长头像"} />
							{:else}
								<div class="avatar-placeholder">
									<Icon icon="material-symbols:person-rounded" />
								</div>
							{/if}
							<div class="profile-avatar-actions">
								<button type="button" class="primary-action compact" disabled={uploading} on:click={() => pickImage("profile")}>
									<Icon icon="material-symbols:upload-rounded" />
									上传头像
								</button>
								<button type="button" class="danger-action" disabled={!siteInfo.profile.avatar} on:click={removeProfileAvatar} title="移除头像">
									<Icon icon="material-symbols:delete-outline-rounded" />
								</button>
							</div>
						</div>
						<div class="form-grid">
							<label class="field textarea-field">
								<span>头像 URL <small>可上传到 R2</small></span>
								<input value={siteInfo.profile.avatar} on:input={(event) => updateProfileAvatar((event.currentTarget as HTMLInputElement).value)} />
							</label>
							<label class="field required">
								<span>站长名称 <small>profileConfig.name</small></span>
								<input value={siteInfo.profile.name} on:input={(event) => updateProfile({ name: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="toggle-field">
								<span>启用介绍打字机 <small>typewriter.enable</small></span>
								<input type="checkbox" checked={siteInfo.profile.typewriter.enable} on:change={(event) => updateProfileTypewriter({ enable: (event.currentTarget as HTMLInputElement).checked })} />
							</label>
							<label class="field">
								<span>打字速度 <small>ms</small></span>
								<input type="number" min="1" value={siteInfo.profile.typewriter.speed} on:input={(event) => updateProfileTypewriter({ speed: Number((event.currentTarget as HTMLInputElement).value) || 80 })} />
							</label>
							<label class="field textarea-field">
								<span>站长介绍 <small>profileConfig.bio</small></span>
								<textarea rows="4" value={siteInfo.profile.bio} on:input={(event) => updateProfile({ bio: (event.currentTarget as HTMLTextAreaElement).value })}></textarea>
							</label>
						</div>
					</div>
				</section>

				<section class="field-group">
					<header>
						<Icon icon="material-symbols:share" />
						<div>
							<h2>社交链接</h2>
							<p>个人卡片底部的 Iconify 图标链接。</p>
						</div>
						<button type="button" class="primary-action compact" on:click={addProfileLink}>
							<Icon icon="material-symbols:add-rounded" />
							新增链接
						</button>
					</header>
					<div class="profile-link-list">
						{#each siteInfo.profile.links as link, index}
							<div class="profile-link-row">
								<label class="field">
									<span>名称</span>
									<input value={link.name} on:input={(event) => updateProfileLink(index, { name: (event.currentTarget as HTMLInputElement).value })} />
								</label>
								<label class="field">
									<span>Iconify 图标</span>
									<input value={link.icon} on:input={(event) => updateProfileLink(index, { icon: (event.currentTarget as HTMLInputElement).value })} />
								</label>
								<label class="field">
									<span>URL</span>
									<input type="url" value={link.url} on:input={(event) => updateProfileLink(index, { url: (event.currentTarget as HTMLInputElement).value })} />
								</label>
								<button type="button" class="danger-action" on:click={() => removeProfileLink(index)} title="删除链接">
									<Icon icon="material-symbols:delete-outline-rounded" />
								</button>
							</div>
						{/each}
						{#if siteInfo.profile.links.length === 0}
							<p class="empty">还没有社交链接。</p>
						{/if}
					</div>
				</section>

				<section class="field-group">
					<header>
						<Icon icon="material-symbols:campaign-outline-rounded" />
						<div>
							<h2>网站公告</h2>
							<p>侧边栏公告卡片的标题、内容、类型、关闭按钮和跳转链接。</p>
						</div>
					</header>
					<div class="form-grid">
						<label class="field">
							<span>公告标题 <small>留空使用默认翻译</small></span>
							<input value={siteInfo.announcement.title} on:input={(event) => updateAnnouncement({ title: (event.currentTarget as HTMLInputElement).value })} />
						</label>
						<label class="field">
							<span>公告图标 <small>Iconify，可选</small></span>
							<input value={siteInfo.announcement.icon} on:input={(event) => updateAnnouncement({ icon: (event.currentTarget as HTMLInputElement).value })} />
						</label>
						<label class="field">
							<span>公告类型 <small>type</small></span>
							<select value={siteInfo.announcement.type} on:change={(event) => updateAnnouncement({ type: (event.currentTarget as HTMLSelectElement).value as AdminSiteInfo["announcement"]["type"] })}>
								<option value="info">info</option>
								<option value="warning">warning</option>
								<option value="success">success</option>
								<option value="error">error</option>
							</select>
						</label>
						<label class="toggle-field">
							<span>允许关闭公告 <small>closable</small></span>
							<input type="checkbox" checked={siteInfo.announcement.closable} on:change={(event) => updateAnnouncement({ closable: (event.currentTarget as HTMLInputElement).checked })} />
						</label>
						<label class="field textarea-field">
							<span>公告内容 <small>content</small></span>
							<textarea rows="5" value={siteInfo.announcement.content} on:input={(event) => updateAnnouncement({ content: (event.currentTarget as HTMLTextAreaElement).value })}></textarea>
						</label>
						<label class="toggle-field">
							<span>启用公告链接 <small>link.enable</small></span>
							<input type="checkbox" checked={siteInfo.announcement.link.enable} on:change={(event) => updateAnnouncementLink({ enable: (event.currentTarget as HTMLInputElement).checked })} />
						</label>
						<label class="toggle-field">
							<span>外部链接 <small>target=_blank</small></span>
							<input type="checkbox" checked={siteInfo.announcement.link.external} on:change={(event) => updateAnnouncementLink({ external: (event.currentTarget as HTMLInputElement).checked })} />
						</label>
						<label class="field">
							<span>链接文字 <small>link.text</small></span>
							<input value={siteInfo.announcement.link.text} on:input={(event) => updateAnnouncementLink({ text: (event.currentTarget as HTMLInputElement).value })} />
						</label>
						<label class="field">
							<span>链接地址 <small>link.url</small></span>
							<input value={siteInfo.announcement.link.url} on:input={(event) => updateAnnouncementLink({ url: (event.currentTarget as HTMLInputElement).value })} />
						</label>
					</div>
				</section>
			</div>
		{:else if activeCategory === "music"}
			{@const track = music.find((item) => String(item.id) === selectedId)}
			<div class="field-groups diary-field-groups">
				<section class="field-group music-upload-panel">
					<header>
						<Icon icon="material-symbols:queue-music-rounded" />
						<div>
							<h2>本地音乐文件</h2>
							<p>上传到 public/assets/music/url，并写入播放器本地播放列表。</p>
						</div>
						<button type="button" class="primary-action compact" disabled={uploading} on:click={pickMusicFiles}>
							<Icon icon="material-symbols:upload-file-rounded" />
							批量上传
						</button>
					</header>
					<div class="music-file-strip">
						{#each music as item}
							<button
								type="button"
								class:active={String(item.id) === selectedId}
								on:click={() => selectItem(String(item.id))}
							>
								<Icon icon="material-symbols:music-note-rounded" />
								<span>{item.title || item.url || `Track ${item.id}`}</span>
								<small>{item.artist || item.url}</small>
							</button>
						{/each}
						{#if music.length === 0}
							<p class="empty">还没有本地音乐，先批量上传或新增条目。</p>
						{/if}
					</div>
				</section>

				{#if track}
					<section class="field-group">
						<header>
							<Icon icon="material-symbols:edit-audio-rounded" />
							<div>
								<h2>歌曲信息</h2>
								<p>标题、歌手、封面和时长会显示在悬浮播放器和侧栏播放器里。</p>
							</div>
						</header>
						<div class="form-grid">
							<label class="field required">
								<span>ID <small>播放列表排序标识</small></span>
								<input type="number" min="1" value={track.id} on:input={(event) => updateMusicTrack({ id: Number((event.currentTarget as HTMLInputElement).value) || track.id })} />
							</label>
							<label class="field required">
								<span>标题 <small>title</small></span>
								<input value={track.title} on:input={(event) => updateMusicTrack({ title: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>歌手 <small>artist</small></span>
								<input value={track.artist} on:input={(event) => updateMusicTrack({ artist: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>时长 <small>秒，0 表示自动读取</small></span>
								<input type="number" min="0" value={track.duration} on:input={(event) => updateMusicTrack({ duration: Math.max(0, Number((event.currentTarget as HTMLInputElement).value) || 0) })} />
							</label>
							<label class="field">
								<span>文件大小 <small>自动读取</small></span>
								<input value={formatBytes(track.size) || "未知"} readonly />
							</label>
							<label class="field textarea-field required">
								<span>音频地址 <small>assets/music/url/...</small></span>
								<div class="inline-upload">
									<input value={track.url} on:input={(event) => updateMusicTrack({ url: (event.currentTarget as HTMLInputElement).value })} />
									<button type="button" class="ghost-action" disabled={uploading} on:click={pickMusicFiles} title="上传音乐">
										<Icon icon="material-symbols:upload-rounded" />
									</button>
								</div>
							</label>
							<label class="field textarea-field">
								<span>封面地址 <small>可用 R2 或 assets/music/cover/...</small></span>
								<div class="inline-upload">
									<input value={track.cover} on:input={(event) => updateMusicCover((event.currentTarget as HTMLInputElement).value)} />
									<button type="button" class="ghost-action" disabled={uploading} on:click={() => pickImage("music-cover")} title="上传封面到 R2">
										<Icon icon="material-symbols:image-rounded" />
									</button>
								</div>
							</label>
						</div>
					</section>

					<section class="field-group">
						<header>
							<Icon icon="material-symbols:graphic-eq-rounded" />
							<div>
								<h2>试听与删除</h2>
								<p>删除音频地址后保存，会同步删除 public/assets/music/url 内对应文件。</p>
							</div>
							<button type="button" class="danger-action" disabled={!track.url} on:click={() => removeMusicUrl(track)} title="移除音频文件">
								<Icon icon="material-symbols:delete-outline-rounded" />
							</button>
						</header>
						<div class="music-audio-box">
							{#if track.url}
								<audio controls preload="metadata" src={displayMusicUrl(track.url)}></audio>
								<p>{displayMusicUrl(track.url)}</p>
							{:else}
								<div class="music-empty-wave">
									<Icon icon="material-symbols:music-off-rounded" />
									<span>尚未选择音频文件</span>
								</div>
							{/if}
						</div>
					</section>
				{/if}
			</div>
		{:else if activeCategory === "friends"}
			{@const friend = friends.find((item) => String(item.id) === selectedId)}
			{#if friend}
				<div class="field-groups diary-field-groups">
					<section class="field-group">
						<header>
							<Icon icon="material-symbols:link-rounded" />
							<div>
								<h2>友链信息</h2>
								<p>头像、标题、站点地址和页面搜索标签。</p>
							</div>
						</header>
						<div class="form-grid">
							<label class="field required">
								<span>ID <small>数字排序用</small></span>
								<input type="number" value={friend.id} on:input={(event) => updateFriendId((event.currentTarget as HTMLInputElement).value)} />
							</label>
							<label class="field required">
								<span>名称 <small>必填</small></span>
								<input value={friend.title} on:input={(event) => updateFriend({ title: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field required">
								<span>站点地址 <small>必填</small></span>
								<input type="url" value={friend.siteurl} on:input={(event) => updateFriend({ siteurl: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>头像 URL <small>可上传到 R2</small></span>
								<div class="inline-upload">
									<input value={friend.imgurl} on:input={(event) => updateFriend({ imgurl: (event.currentTarget as HTMLInputElement).value })} />
									<button type="button" class="ghost-action" on:click={() => pickImage("friend")} title="上传头像">
										<Icon icon="material-symbols:upload-rounded" />
									</button>
								</div>
							</label>
							<label class="field textarea-field">
								<span>描述 <small>卡片摘要</small></span>
								<textarea rows="4" value={friend.desc} on:input={(event) => updateFriend({ desc: (event.currentTarget as HTMLTextAreaElement).value })}></textarea>
							</label>
							<label class="field textarea-field">
								<span>标签 <small>逗号分隔</small></span>
								<input bind:value={friendTagText} on:input={() => updateFriend({ tags: tagsFromValue(friendTagText) })} />
							</label>
						</div>
					</section>
				</div>
			{/if}
		{:else if activeCategory === "projects"}
			{@const project = projects.find((item) => item.id === selectedId)}
			{#if project}
				<div class="field-groups diary-field-groups">
					<section class="field-group">
						<header>
							<Icon icon="material-symbols:code-blocks-rounded" />
							<div>
								<h2>项目基础</h2>
								<p>项目卡片标题、封面、分类、状态和时间。</p>
							</div>
						</header>
						<div class="form-grid">
							<label class="field required">
								<span>项目 ID <small>英文 slug</small></span>
								<input value={project.id} on:input={(event) => updateSelectedProject({ id: normalizeId((event.currentTarget as HTMLInputElement).value) })} />
							</label>
							<label class="field required">
								<span>标题 <small>必填</small></span>
								<input value={project.title} on:input={(event) => updateSelectedProject({ title: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>分类 <small>页面筛选</small></span>
								<select value={project.category} on:change={(event) => updateSelectedProject({ category: (event.currentTarget as HTMLSelectElement).value as AdminProject["category"] })}>
									<option value="web">web</option>
									<option value="mobile">mobile</option>
									<option value="desktop">desktop</option>
									<option value="other">other</option>
								</select>
							</label>
							<label class="field">
								<span>状态 <small>页面徽标</small></span>
								<select value={project.status} on:change={(event) => updateSelectedProject({ status: (event.currentTarget as HTMLSelectElement).value as AdminProject["status"] })}>
									<option value="completed">completed</option>
									<option value="in-progress">in-progress</option>
									<option value="planned">planned</option>
								</select>
							</label>
							<label class="field required">
								<span>开始日期 <small>必填</small></span>
								<input type="date" value={project.startDate} on:input={(event) => updateSelectedProject({ startDate: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>结束日期 <small>可选</small></span>
								<input type="date" value={project.endDate ?? ""} on:input={(event) => updateSelectedProject({ endDate: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field textarea-field">
								<span>描述 <small>卡片摘要</small></span>
								<textarea rows="4" value={project.description} on:input={(event) => updateSelectedProject({ description: (event.currentTarget as HTMLTextAreaElement).value })}></textarea>
							</label>
							<label class="field textarea-field">
								<span>封面 URL <small>可上传到 R2</small></span>
								<div class="inline-upload">
									<input value={project.image} on:input={(event) => updateSelectedProject({ image: (event.currentTarget as HTMLInputElement).value })} />
									<button type="button" class="ghost-action" on:click={() => pickImage("project")} title="上传封面">
										<Icon icon="material-symbols:upload-rounded" />
									</button>
								</div>
							</label>
							<label class="toggle-field">
								<span>精选项目 <small>featured</small></span>
								<input type="checkbox" checked={Boolean(project.featured)} on:change={(event) => updateSelectedProject({ featured: (event.currentTarget as HTMLInputElement).checked })} />
							</label>
							<label class="toggle-field">
								<span>显示封面 <small>showImage</small></span>
								<input type="checkbox" checked={project.showImage !== false} on:change={(event) => updateSelectedProject({ showImage: (event.currentTarget as HTMLInputElement).checked })} />
							</label>
						</div>
					</section>
					<section class="field-group">
						<header>
							<Icon icon="material-symbols:hub" />
							<div>
								<h2>链接与标签</h2>
								<p>访问地址、源码地址、技术栈和标签。</p>
							</div>
						</header>
						<div class="form-grid">
							<label class="field">
								<span>访问地址 <small>visitUrl</small></span>
								<input type="url" value={project.visitUrl ?? ""} on:input={(event) => updateSelectedProject({ visitUrl: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>源码地址 <small>sourceCode</small></span>
								<input type="url" value={project.sourceCode ?? ""} on:input={(event) => updateSelectedProject({ sourceCode: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>演示地址 <small>liveDemo</small></span>
								<input type="url" value={project.liveDemo ?? ""} on:input={(event) => updateSelectedProject({ liveDemo: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>技术栈 <small>逗号分隔</small></span>
								<input bind:value={projectTechText} on:input={() => updateSelectedProject({ techStack: tagsFromValue(projectTechText) })} />
							</label>
							<label class="field textarea-field">
								<span>标签 <small>逗号分隔</small></span>
								<input bind:value={projectTagText} on:input={() => updateSelectedProject({ tags: tagsFromValue(projectTagText) })} />
							</label>
						</div>
					</section>
				</div>
			{/if}
		{:else if activeCategory === "skills"}
			{@const skill = skills.find((item) => item.id === selectedId)}
			{#if skill}
				<div class="field-groups diary-field-groups">
					<section class="field-group">
						<header>
							<Icon icon="material-symbols:psychology-outline-rounded" />
							<div>
								<h2>技能信息</h2>
								<p>技能卡片图标、分类、等级和经验。</p>
							</div>
						</header>
						<div class="form-grid">
							<label class="field required">
								<span>技能 ID <small>英文 slug</small></span>
								<input value={skill.id} on:input={(event) => updateSelectedSkill({ id: normalizeId((event.currentTarget as HTMLInputElement).value) })} />
							</label>
							<label class="field required">
								<span>名称 <small>必填</small></span>
								<input value={skill.name} on:input={(event) => updateSelectedSkill({ name: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field required">
								<span>Iconify 图标 <small>例如 logos:astro-icon</small></span>
								<input value={skill.icon} on:input={(event) => updateSelectedSkill({ icon: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>主题色 <small>卡片进度条</small></span>
								<input type="color" value={skill.color ?? "#1f9d8a"} on:input={(event) => updateSelectedSkill({ color: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>分类 <small>页面筛选</small></span>
								<select value={skill.category} on:change={(event) => updateSelectedSkill({ category: (event.currentTarget as HTMLSelectElement).value as AdminSkill["category"] })}>
									<option value="frontend">frontend</option>
									<option value="backend">backend</option>
									<option value="database">database</option>
									<option value="tools">tools</option>
									<option value="other">other</option>
								</select>
							</label>
							<label class="field">
								<span>等级 <small>进度条长度</small></span>
								<select value={skill.level} on:change={(event) => updateSelectedSkill({ level: (event.currentTarget as HTMLSelectElement).value as AdminSkill["level"] })}>
									<option value="beginner">beginner</option>
									<option value="intermediate">intermediate</option>
									<option value="advanced">advanced</option>
									<option value="expert">expert</option>
								</select>
							</label>
							<label class="field">
								<span>年数 <small>experience.years</small></span>
								<input type="number" min="0" value={skill.experience.years} on:input={(event) => updateSelectedSkill({ experience: { ...skill.experience, years: Number((event.currentTarget as HTMLInputElement).value) || 0 } })} />
							</label>
							<label class="field">
								<span>月数 <small>experience.months</small></span>
								<input type="number" min="0" max="11" value={skill.experience.months} on:input={(event) => updateSelectedSkill({ experience: { ...skill.experience, months: Number((event.currentTarget as HTMLInputElement).value) || 0 } })} />
							</label>
							<label class="field textarea-field">
								<span>描述 <small>卡片摘要</small></span>
								<textarea rows="4" value={skill.description} on:input={(event) => updateSelectedSkill({ description: (event.currentTarget as HTMLTextAreaElement).value })}></textarea>
							</label>
							<label class="field">
								<span>关联项目 <small>逗号分隔</small></span>
								<input bind:value={skillProjectText} on:input={() => updateSelectedSkill({ projects: tagsFromValue(skillProjectText) })} />
							</label>
							<label class="field textarea-field">
								<span>证书 <small>每行一个</small></span>
								<textarea rows="3" bind:value={skillCertificationText} on:input={() => updateSelectedSkill({ certifications: linesFromValue(skillCertificationText) })}></textarea>
							</label>
						</div>
					</section>
				</div>
			{/if}
		{:else if activeCategory === "timeline"}
			{@const entry = timeline.find((item) => item.id === selectedId)}
			{#if entry}
				<div class="field-groups diary-field-groups">
					<section class="field-group">
						<header>
							<Icon icon="material-symbols:route" />
							<div>
								<h2>节点信息</h2>
								<p>时间线标题、类型、时间范围和组织信息。</p>
							</div>
						</header>
						<div class="form-grid">
							<label class="field required">
								<span>节点 ID <small>英文 slug</small></span>
								<input value={entry.id} on:input={(event) => updateSelectedTimeline({ id: normalizeId((event.currentTarget as HTMLInputElement).value) })} />
							</label>
							<label class="field required">
								<span>标题 <small>必填</small></span>
								<input value={entry.title} on:input={(event) => updateSelectedTimeline({ title: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>类型 <small>页面筛选</small></span>
								<select value={entry.type} on:change={(event) => updateSelectedTimeline({ type: (event.currentTarget as HTMLSelectElement).value as AdminTimelineItem["type"] })}>
									<option value="education">education</option>
									<option value="work">work</option>
									<option value="project">project</option>
									<option value="achievement">achievement</option>
								</select>
							</label>
							<label class="field">
								<span>图标 <small>Iconify</small></span>
								<input value={entry.icon ?? ""} on:input={(event) => updateSelectedTimeline({ icon: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>主题色 <small>节点颜色</small></span>
								<input type="color" value={entry.color ?? "#1f9d8a"} on:input={(event) => updateSelectedTimeline({ color: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field required">
								<span>开始日期 <small>必填</small></span>
								<input type="date" value={entry.startDate} on:input={(event) => updateSelectedTimeline({ startDate: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>结束日期 <small>留空表示当前</small></span>
								<input type="date" value={entry.endDate ?? ""} on:input={(event) => updateSelectedTimeline({ endDate: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>地点 <small>可选</small></span>
								<input value={entry.location ?? ""} on:input={(event) => updateSelectedTimeline({ location: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>组织 <small>学校/公司</small></span>
								<input value={entry.organization ?? ""} on:input={(event) => updateSelectedTimeline({ organization: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="field">
								<span>职位 <small>工作节点使用</small></span>
								<input value={entry.position ?? ""} on:input={(event) => updateSelectedTimeline({ position: (event.currentTarget as HTMLInputElement).value })} />
							</label>
							<label class="toggle-field">
								<span>精选节点 <small>featured</small></span>
								<input type="checkbox" checked={Boolean(entry.featured)} on:change={(event) => updateSelectedTimeline({ featured: (event.currentTarget as HTMLInputElement).checked })} />
							</label>
							<label class="field textarea-field">
								<span>描述 <small>节点正文</small></span>
								<textarea rows="4" value={entry.description} on:input={(event) => updateSelectedTimeline({ description: (event.currentTarget as HTMLTextAreaElement).value })}></textarea>
							</label>
							<label class="field">
								<span>技能 <small>逗号分隔</small></span>
								<input bind:value={timelineSkillText} on:input={() => updateSelectedTimeline({ skills: tagsFromValue(timelineSkillText) })} />
							</label>
							<label class="field textarea-field">
								<span>成就 <small>每行一个</small></span>
								<textarea rows="4" bind:value={timelineAchievementText} on:input={() => updateSelectedTimeline({ achievements: linesFromValue(timelineAchievementText) })}></textarea>
							</label>
						</div>
					</section>

					<section class="field-group">
						<header>
							<Icon icon="material-symbols:add-link-rounded" />
							<div>
								<h2>相关链接</h2>
								<p>证书、项目、网站或其他外部链接。</p>
							</div>
							<button type="button" class="primary-action compact" on:click={addTimelineLink}>
								<Icon icon="material-symbols:add-rounded" />
								新增链接
							</button>
						</header>
						<div class="link-list">
							{#each entry.links ?? [] as link, index}
								<div class="link-row">
									<label class="field">
										<span>名称</span>
										<input value={link.name} on:input={(event) => updateTimelineLink(index, { name: (event.currentTarget as HTMLInputElement).value })} />
									</label>
									<label class="field">
										<span>URL</span>
										<input value={link.url} on:input={(event) => updateTimelineLink(index, { url: (event.currentTarget as HTMLInputElement).value })} />
									</label>
									<label class="field">
										<span>类型</span>
										<select value={link.type} on:change={(event) => updateTimelineLink(index, { type: (event.currentTarget as HTMLSelectElement).value as AdminTimelineLink["type"] })}>
											<option value="website">website</option>
											<option value="certificate">certificate</option>
											<option value="project">project</option>
											<option value="other">other</option>
										</select>
									</label>
									<button type="button" class="danger-action" on:click={() => removeTimelineLink(index)} title="删除链接">
										<Icon icon="material-symbols:delete-outline-rounded" />
									</button>
								</div>
							{/each}
						</div>
					</section>
				</div>
			{/if}
		{:else}
			<div class="field-groups diary-field-groups">
				<section class="field-group">
					<header>
						<Icon icon="material-symbols:imagesmode-rounded" />
						<div>
							<h2>首页横幅图片</h2>
							<p>上传到 R2 后自动写入 siteConfig.banner.src.desktop/mobile。</p>
						</div>
					</header>
					<div class="home-image-columns">
						<div>
							<div class="home-image-header">
								<strong>Desktop</strong>
								<button type="button" class="primary-action compact" disabled={uploading} on:click={() => pickImage("desktop")}>
									<Icon icon="material-symbols:upload-rounded" />
									上传
								</button>
							</div>
							<div class="home-image-grid">
								{#each homeImages.desktop as image, index}
									<figure>
										<img src={image} alt="Desktop 首页图" />
										<button type="button" class="danger-icon" on:click={() => removeHomeImage("desktop", index)} title="删除图片">
											<Icon icon="material-symbols:delete-outline-rounded" />
										</button>
										<figcaption>{image}</figcaption>
									</figure>
								{/each}
							</div>
						</div>
						<div>
							<div class="home-image-header">
								<strong>Mobile</strong>
								<button type="button" class="primary-action compact" disabled={uploading} on:click={() => pickImage("mobile")}>
									<Icon icon="material-symbols:upload-rounded" />
									上传
								</button>
							</div>
							<div class="home-image-grid mobile">
								{#each homeImages.mobile as image, index}
									<figure>
										<img src={image} alt="Mobile 首页图" />
										<button type="button" class="danger-icon" on:click={() => removeHomeImage("mobile", index)} title="删除图片">
											<Icon icon="material-symbols:delete-outline-rounded" />
										</button>
										<figcaption>{image}</figcaption>
									</figure>
								{/each}
							</div>
						</div>
					</div>
				</section>

				<section class="field-group">
					<header>
						<Icon icon="material-symbols:tune-rounded" />
						<div>
							<h2>横幅行为</h2>
							<p>位置、轮播、水波、图片 API、标题文案和来源标注。</p>
						</div>
					</header>
					<div class="form-grid">
						<label class="field">
							<span>图片位置 <small>object-position</small></span>
							<select bind:value={homeImages.position}>
								<option value="top">top</option>
								<option value="center">center</option>
								<option value="bottom">bottom</option>
							</select>
						</label>
						<label class="field">
							<span>轮播间隔 <small>秒</small></span>
							<input type="number" min="1" bind:value={homeImages.carousel.interval} />
						</label>
						<label class="toggle-field">
							<span>启用轮播 <small>carousel.enable</small></span>
							<input type="checkbox" bind:checked={homeImages.carousel.enable} />
						</label>
						<label class="toggle-field">
							<span>允许切换轮播 <small>carousel.switchable</small></span>
							<input type="checkbox" bind:checked={homeImages.carousel.switchable} />
						</label>
						<label class="toggle-field">
							<span>启用水波 <small>waves.enable</small></span>
							<input type="checkbox" bind:checked={homeImages.waves.enable} />
						</label>
						<label class="toggle-field">
							<span>性能模式 <small>waves.performanceMode</small></span>
							<input type="checkbox" bind:checked={homeImages.waves.performanceMode} />
						</label>
						<label class="toggle-field">
							<span>移动端禁用水波 <small>waves.mobileDisable</small></span>
							<input type="checkbox" bind:checked={homeImages.waves.mobileDisable} />
						</label>
						<label class="toggle-field">
							<span>允许切换水波 <small>waves.switchable</small></span>
							<input type="checkbox" bind:checked={homeImages.waves.switchable} />
						</label>
						<label class="toggle-field">
							<span>启用图片 API <small>imageApi.enable</small></span>
							<input type="checkbox" bind:checked={homeImages.imageApi.enable} />
						</label>
						<label class="field">
							<span>图片 API 地址 <small>format=text</small></span>
							<input bind:value={homeImages.imageApi.url} />
						</label>
						<label class="field">
							<span>导航透明模式 <small>navbar.transparentMode</small></span>
							<select bind:value={homeImages.navbar.transparentMode}>
								<option value="semi">semi</option>
								<option value="full">full</option>
								<option value="semifull">semifull</option>
							</select>
						</label>
					</div>
				</section>

				<section class="field-group">
					<header>
						<Icon icon="material-symbols:title-rounded" />
						<div>
							<h2>首页标题</h2>
							<p>横幅中央文字和打字机参数。</p>
						</div>
					</header>
					<div class="form-grid">
						<label class="toggle-field">
							<span>显示首页标题 <small>homeText.enable</small></span>
							<input type="checkbox" bind:checked={homeImages.homeText.enable} />
						</label>
						<label class="toggle-field">
							<span>允许访客切换 <small>homeText.switchable</small></span>
							<input type="checkbox" bind:checked={homeImages.homeText.switchable} />
						</label>
						<label class="field">
							<span>主标题 <small>title</small></span>
							<input bind:value={homeImages.homeText.title} />
						</label>
						<label class="field textarea-field">
							<span>副标题 <small>每行一个</small></span>
							<textarea rows="5" value={homeImages.homeText.subtitle.join("\n")} on:input={(event) => (homeImages = { ...homeImages, homeText: { ...homeImages.homeText, subtitle: linesFromValue((event.currentTarget as HTMLTextAreaElement).value) } })}></textarea>
						</label>
						<label class="toggle-field">
							<span>启用打字机 <small>typewriter.enable</small></span>
							<input type="checkbox" bind:checked={homeImages.homeText.typewriter.enable} />
						</label>
						<label class="field">
							<span>打字速度 <small>ms</small></span>
							<input type="number" min="1" bind:value={homeImages.homeText.typewriter.speed} />
						</label>
						<label class="field">
							<span>删除速度 <small>ms</small></span>
							<input type="number" min="1" bind:value={homeImages.homeText.typewriter.deleteSpeed} />
						</label>
						<label class="field">
							<span>停顿时间 <small>ms</small></span>
							<input type="number" min="1" bind:value={homeImages.homeText.typewriter.pauseTime} />
						</label>
					</div>
				</section>

				<section class="field-group">
					<header>
						<Icon icon="material-symbols:copyright-rounded" />
						<div>
							<h2>图片来源</h2>
							<p>是否显示横幅来源文字和链接。</p>
						</div>
					</header>
					<div class="form-grid">
						<label class="toggle-field">
							<span>显示来源 <small>credit.enable</small></span>
							<input type="checkbox" bind:checked={homeImages.credit.enable} />
						</label>
						<label class="field">
							<span>来源文字 <small>credit.text</small></span>
							<input bind:value={homeImages.credit.text} />
						</label>
						<label class="field textarea-field">
							<span>来源链接 <small>credit.url</small></span>
							<input bind:value={homeImages.credit.url} />
						</label>
					</div>
				</section>
			</div>
		{/if}
	</div>

	<input
		bind:this={imageInput}
		class="hidden-file"
		type="file"
		accept="image/*"
		multiple={imageTarget === "desktop" || imageTarget === "mobile"}
		disabled={uploading}
		on:change={addSiteImages}
	/>
	<input
		bind:this={musicInput}
		class="hidden-file"
		type="file"
		accept="audio/*,.mp3,.m4a,.aac,.ogg,.oga,.opus,.wav,.flac,.webm"
		multiple
		disabled={uploading}
		on:change={addMusicFiles}
	/>

	<div class="publish-bar">
		<span>{category.path}</span>
		<button type="button" class="danger-action" disabled={!selectedId || activeCategory === "home" || activeCategory === "site"} on:click={deleteItem} title="删除当前条目">
			<Icon icon="material-symbols:delete-outline-rounded" />
		</button>
		<button type="button" class="primary-action compact" disabled={saving || uploading || loading} on:click={saveCurrentCategory}>
			<Icon icon="material-symbols:upload-file-rounded" />
			<span>{uploading ? "图片上传中..." : saving ? "保存中..." : source === "local" ? "保存到本地" : "提交到 GitHub"}</span>
		</button>
	</div>
</section>

<aside class="preview-panel other-preview">
	<div class="preview-header">
		<span>{category.title}预览</span>
		<small>{loading ? "读取中..." : category.path}</small>
	</div>
	<div class="post-preview-scroll">
		{#if activeCategory === "site"}
			<article class="post-preview-card mini-preview-card">
				<div class="site-preview-profile">
					{#if siteInfo.profile.avatar}
						<img src={previewImageUrl(siteInfo.profile.avatar)} alt={siteInfo.profile.name || "站长头像"} />
					{:else}
						<div class="avatar-placeholder">
							<Icon icon="material-symbols:person-rounded" />
						</div>
					{/if}
					<h1>{siteInfo.profile.name || "站长名称"}</h1>
					<p>{siteInfo.profile.bio || "暂无站长介绍"}</p>
					{#if siteInfo.profile.links.length}
						<div class="site-preview-links">
							{#each siteInfo.profile.links as link}
								<span><Icon icon={link.icon || "material-symbols:link-rounded"} />{link.name || "链接"}</span>
							{/each}
						</div>
					{/if}
				</div>
				<div class={`announcement-preview ${siteInfo.announcement.type}`}>
					<div class="announcement-preview-title">
						{#if siteInfo.announcement.icon}
							<Icon icon={siteInfo.announcement.icon} />
						{:else}
							<Icon icon="material-symbols:campaign-outline-rounded" />
						{/if}
						<strong>{siteInfo.announcement.title || "公告"}</strong>
						{#if siteInfo.announcement.closable}<small>可关闭</small>{/if}
					</div>
					<p>{siteInfo.announcement.content || "暂无公告内容"}</p>
					{#if siteInfo.announcement.link.enable}
						<span class="announcement-link-preview">{siteInfo.announcement.link.text || "查看详情"} -> {siteInfo.announcement.link.url || "未设置链接"}</span>
					{/if}
				</div>
			</article>
		{:else if activeCategory === "music"}
			{@const track = music.find((item) => String(item.id) === selectedId)}
			<article class="post-preview-card mini-preview-card">
				<div class="preview-meta">
					<span>{music.length} tracks</span>
					{#if pendingMusicDeletePaths.length}<span>{pendingMusicDeletePaths.length} pending audio delete</span>{/if}
					{#if pendingMusicCoverDeleteKeys.length}<span>{pendingMusicCoverDeleteKeys.length} pending cover delete</span>{/if}
				</div>
				{#if track}
					<div class="music-preview-head">
						{#if track.cover}
							<img src={displayMusicUrl(track.cover)} alt={track.title || "音乐封面"} />
						{:else}
							<div class="music-cover-placeholder">
								<Icon icon="material-symbols:photo-album-rounded" />
							</div>
						{/if}
						<div>
							<h1>{track.title || "未命名音乐"}</h1>
							<p>{track.artist || "未填写歌手"}</p>
						</div>
					</div>
					<div class="preview-meta">
						<span>ID {track.id}</span>
						<span>{track.duration ? `${track.duration}s` : "auto duration"}</span>
						{#if track.size}<span>{formatBytes(track.size)}</span>{/if}
					</div>
					{#if track.url}
						<audio class="music-preview-audio" controls preload="metadata" src={displayMusicUrl(track.url)}></audio>
						<p>{displayMusicUrl(track.url)}</p>
					{:else}
						<p>还没有选择音频文件。</p>
					{/if}
				{:else}
					<div class="music-empty-wave">
						<Icon icon="material-symbols:queue-music-rounded" />
						<span>还没有选择音乐条目</span>
					</div>
				{/if}
			</article>
		{:else if activeCategory === "friends"}
			{@const friend = friends.find((item) => String(item.id) === selectedId)}
			<article class="post-preview-card mini-preview-card">
				{#if friend}
					<div class="friend-preview-head">
						{#if friend.imgurl}<img src={friend.imgurl} alt={friend.title} />{/if}
						<div>
							<h1>{friend.title || "未命名友链"}</h1>
							<p>{friend.siteurl}</p>
						</div>
					</div>
					<p>{friend.desc || "暂无描述"}</p>
					<div class="preview-tags">{#each friend.tags as tag}<span>{tag}</span>{/each}</div>
				{/if}
			</article>
		{:else if activeCategory === "projects"}
			{@const project = projects.find((item) => item.id === selectedId)}
			<article class="post-preview-card mini-preview-card">
				{#if project}
					{#if project.image && project.showImage !== false}
						<img class="preview-cover" src={project.image} alt={project.title} />
					{/if}
					<div class="preview-meta">
						<span>{project.category}</span>
						<span>{project.status}</span>
						{#if project.featured}<span>featured</span>{/if}
					</div>
					<h1>{project.title || "未命名项目"}</h1>
					<p>{project.description || "暂无描述"}</p>
					<div class="preview-tags">{#each project.techStack as tech}<span>{tech}</span>{/each}</div>
				{/if}
			</article>
		{:else if activeCategory === "skills"}
			{@const skill = skills.find((item) => item.id === selectedId)}
			<article class="post-preview-card mini-preview-card">
				{#if skill}
					<div class="skill-preview-icon" style={`--skill-color: ${skill.color ?? "#1f9d8a"}`}>
						<Icon icon={skill.icon || "material-symbols:widgets-outline-rounded"} />
					</div>
					<div class="preview-meta">
						<span>{skill.category}</span>
						<span>{skill.level}</span>
						<span>{skill.experience.years} 年 {skill.experience.months} 月</span>
					</div>
					<h1>{skill.name || "未命名技能"}</h1>
					<p>{skill.description || "暂无描述"}</p>
				{/if}
			</article>
		{:else if activeCategory === "timeline"}
			{@const entry = timeline.find((item) => item.id === selectedId)}
			<article class="post-preview-card mini-preview-card">
				{#if entry}
					<div class="preview-meta">
						<span>{entry.type}</span>
						<span>{entry.startDate} - {entry.endDate || "Present"}</span>
						{#if entry.featured}<span>featured</span>{/if}
					</div>
					<h1>{entry.title || "未命名节点"}</h1>
					<p>{entry.description || "暂无描述"}</p>
					<div class="preview-tags">{#each entry.skills ?? [] as skill}<span>{skill}</span>{/each}</div>
				{/if}
			</article>
		{:else}
			<article class="post-preview-card mini-preview-card">
				{#if homeImages.desktop[0]}
					<img class="preview-cover" src={homeImages.desktop[0]} alt="Desktop 首页图" />
				{/if}
				<div class="preview-meta">
					<span>{homeImages.position}</span>
					<span>{homeImages.carousel.enable ? "carousel" : "single"}</span>
					<span>{homeImages.navbar.transparentMode}</span>
				</div>
				<h1>{homeImages.homeText.title || "首页标题"}</h1>
				<p>{homeImages.homeText.subtitle[0] || "首页副标题"}</p>
				{#if homeImages.mobile[0]}
					<img class="mobile-preview-img" src={homeImages.mobile[0]} alt="Mobile 首页图" />
				{/if}
			</article>
		{/if}
	</div>
</aside>

<style>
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

	.danger-action,
	.danger-icon {
		width: 40px;
		height: 40px;
		border: 0;
		border-radius: 8px;
		background: rgba(232, 93, 117, 0.12);
		color: #d73f59;
	}

	.danger-icon {
		width: 30px;
		height: 30px;
		display: inline-grid;
		place-items: center;
	}

	.sidebar,
	.editor-panel,
	.preview-panel,
	.meta-shell,
	.field-group {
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

	.editor-panel {
		padding: 14px;
	}

	.preview-panel {
		position: sticky;
		top: 18px;
		max-height: calc(100vh - 48px);
		overflow: hidden;
		display: grid;
		grid-template-rows: auto 1fr;
	}

	.sidebar-actions {
		display: flex;
		gap: 8px;
		margin-bottom: 12px;
	}

	.boundary-note {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 10px 0;
		padding: 10px 12px;
		border-radius: 8px;
		background: rgba(31, 157, 138, 0.1);
		color: var(--text-50, #667085);
		font-size: 12px;
	}

	.search-box {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 40px;
		padding: 0 11px;
		margin-bottom: 12px;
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

	.post-list {
		display: grid;
		gap: 6px;
	}

	.post-list article {
		display: grid;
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
		gap: 7px;
		min-width: 0;
	}

	.post-open strong :global(svg) {
		flex: 0 0 auto;
		width: 17px;
		height: 17px;
		color: #1f9d8a;
	}

	.post-open .post-title {
		display: block;
		flex: 1 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: #000;
		font-size: 16px;
		font-weight: 900;
		line-height: 1.25;
	}

	.post-open span,
	.post-open small,
	.preview-header small,
	.publish-bar span,
	label small,
	.empty,
	.field-group p {
		color: var(--text-50, #667085);
		font-size: 12px;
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

	.field-groups {
		display: grid;
		gap: 12px;
		padding: 12px;
	}

	.diary-field-groups {
		padding-top: 12px;
	}

	.field-group {
		padding: 12px;
		box-shadow: none;
	}

	.field-group header {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-bottom: 12px;
	}

	.field-group header > :global(svg) {
		width: 24px;
		height: 24px;
		color: #1f9d8a;
	}

	.field-group header .primary-action {
		margin-left: auto;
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

	.toggle-field input {
		width: 17px;
		height: 17px;
		accent-color: #1f9d8a;
	}

	.publish-bar {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 12px;
		margin-top: 14px;
		padding-top: 14px;
		border-top: 1px solid rgba(32, 36, 44, 0.1);
	}

	.publish-bar > span {
		margin-right: auto;
	}

	.publish-bar .primary-action,
	.publish-bar .primary-action span,
	.publish-bar .primary-action :global(svg) {
		color: #fff;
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

	.hidden-file {
		display: none;
	}

	.other-category-list {
		display: grid;
		gap: 6px;
		margin-bottom: 10px;
	}

	.other-category-list button {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 42px;
		padding: 8px 10px;
		border: 0;
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.55);
		color: var(--text, #20242c);
		text-align: left;
	}

	.other-category-list button :global(svg) {
		flex: 0 0 auto;
	}

	.other-category-list button span {
		min-width: 0;
		flex: 1 1 auto;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		writing-mode: horizontal-tb;
	}

	.other-category-list button.active,
	.other-category-list button:hover {
		background: rgba(31, 157, 138, 0.12);
	}

	.other-category-list small {
		flex: 0 0 auto;
		white-space: nowrap;
		color: var(--text-50, #667085);
	}

	.inline-upload {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 38px;
		gap: 8px;
	}

	.music-file-strip {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}

	.music-file-strip button {
		display: grid;
		grid-template-columns: 34px minmax(0, 1fr);
		grid-template-rows: auto auto;
		align-items: center;
		gap: 2px 10px;
		min-height: 62px;
		padding: 10px;
		border: 1px solid rgba(32, 36, 44, 0.1);
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.58);
		color: var(--text, #20242c);
		text-align: left;
	}

	.music-file-strip button :global(svg) {
		grid-row: 1 / span 2;
		width: 26px;
		height: 26px;
		color: #1f9d8a;
	}

	.music-file-strip button span,
	.music-file-strip button small {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.music-file-strip button span {
		font-weight: 800;
	}

	.music-file-strip button small {
		color: var(--text-50, #667085);
		font-size: 12px;
	}

	.music-file-strip button.active,
	.music-file-strip button:hover {
		border-color: rgba(31, 157, 138, 0.35);
		background: rgba(31, 157, 138, 0.1);
	}

	.music-audio-box {
		display: grid;
		gap: 8px;
		padding: 12px;
		border: 1px solid rgba(32, 36, 44, 0.1);
		border-radius: 8px;
		background: rgba(31, 157, 138, 0.06);
	}

	.music-audio-box audio,
	.music-preview-audio {
		width: 100%;
	}

	.music-audio-box p {
		margin: 0;
		overflow-wrap: anywhere;
		color: var(--text-50, #667085);
		font-size: 12px;
	}

	.music-empty-wave {
		min-height: 104px;
		display: grid;
		place-items: center;
		gap: 8px;
		border: 1px dashed rgba(32, 36, 44, 0.18);
		border-radius: 8px;
		color: var(--text-50, #667085);
		text-align: center;
	}

	.music-empty-wave :global(svg) {
		width: 34px;
		height: 34px;
		color: #1f9d8a;
	}

	.link-list {
		display: grid;
		gap: 10px;
	}

	.link-row {
		display: grid;
		grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr) minmax(130px, 0.45fr) 40px;
		gap: 10px;
		align-items: end;
	}

	.profile-editor-grid {
		display: grid;
		grid-template-columns: 180px minmax(0, 1fr);
		gap: 14px;
		align-items: start;
	}

	.profile-avatar-editor {
		display: grid;
		gap: 10px;
	}

	.profile-avatar-editor img,
	.site-preview-profile > img,
	.avatar-placeholder {
		width: 100%;
		aspect-ratio: 1;
		object-fit: cover;
		border-radius: 8px;
		border: 1px solid rgba(32, 36, 44, 0.1);
		background: var(--btn-regular-bg, #edf1f7);
	}

	.avatar-placeholder {
		display: grid;
		place-items: center;
		color: var(--text-50, #667085);
		font-size: 46px;
	}

	.profile-avatar-actions {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 40px;
		gap: 8px;
	}

	.profile-link-list {
		display: grid;
		gap: 10px;
	}

	.profile-link-row {
		display: grid;
		grid-template-columns: minmax(0, 0.7fr) minmax(0, 0.8fr) minmax(0, 1.2fr) 40px;
		gap: 10px;
		align-items: end;
	}

	.home-image-columns {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 14px;
	}

	.home-image-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		margin-bottom: 10px;
	}

	.home-image-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}

	.home-image-grid.mobile {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}

	.home-image-grid figure {
		position: relative;
		margin: 0;
		border: 1px solid rgba(32, 36, 44, 0.1);
		border-radius: 8px;
		overflow: hidden;
		background: rgba(255, 255, 255, 0.48);
	}

	.home-image-grid img {
		width: 100%;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		display: block;
	}

	.home-image-grid.mobile img {
		aspect-ratio: 9 / 16;
	}

	.home-image-grid .danger-icon {
		position: absolute;
		top: 8px;
		right: 8px;
		background: rgba(232, 93, 117, 0.88);
		color: #fff;
	}

	.home-image-grid figcaption {
		padding: 6px 8px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--text-50, #667085);
		font-size: 12px;
	}

	.mini-preview-card > p {
		color: var(--text-50, #667085);
		line-height: 1.8;
		white-space: pre-wrap;
	}

	.friend-preview-head {
		display: grid;
		grid-template-columns: 68px minmax(0, 1fr);
		align-items: center;
		gap: 12px;
		margin-bottom: 14px;
	}

	.friend-preview-head img {
		width: 68px;
		aspect-ratio: 1;
		object-fit: cover;
		border-radius: 8px;
	}

	.music-preview-head {
		display: grid;
		grid-template-columns: 92px minmax(0, 1fr);
		align-items: center;
		gap: 14px;
		margin-bottom: 14px;
	}

	.music-preview-head img,
	.music-cover-placeholder {
		width: 92px;
		aspect-ratio: 1;
		object-fit: cover;
		border-radius: 8px;
		border: 1px solid rgba(32, 36, 44, 0.1);
		background: var(--btn-regular-bg, #edf1f7);
	}

	.music-cover-placeholder {
		display: grid;
		place-items: center;
		color: #1f9d8a;
		font-size: 44px;
	}

	.music-preview-head h1 {
		margin: 0 0 6px;
		font-size: 24px;
		color: var(--text, #20242c);
	}

	.skill-preview-icon {
		width: 60px;
		height: 60px;
		display: grid;
		place-items: center;
		border-radius: 8px;
		background: color-mix(in srgb, var(--skill-color) 16%, transparent);
		color: var(--skill-color);
		font-size: 34px;
		margin-bottom: 12px;
	}

	.mobile-preview-img {
		width: min(180px, 100%);
		aspect-ratio: 9 / 16;
		object-fit: cover;
		border-radius: 8px;
		margin-top: 12px;
	}

	.site-preview-profile {
		display: grid;
		justify-items: center;
		text-align: center;
		gap: 10px;
		margin-bottom: 18px;
	}

	.site-preview-profile > img,
	.site-preview-profile > .avatar-placeholder {
		width: 128px;
	}

	.site-preview-profile h1 {
		margin: 0;
		font-size: 24px;
	}

	.site-preview-links {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}

	.site-preview-links span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 9px;
		border-radius: 8px;
		background: var(--btn-regular-bg, #edf1f7);
		color: var(--text-50, #667085);
		font-size: 12px;
	}

	.announcement-preview {
		display: grid;
		gap: 9px;
		padding: 12px;
		border-radius: 8px;
		border: 1px solid rgba(31, 157, 138, 0.18);
		background: rgba(31, 157, 138, 0.08);
	}

	.announcement-preview.warning {
		border-color: rgba(217, 119, 6, 0.22);
		background: rgba(217, 119, 6, 0.09);
	}

	.announcement-preview.success {
		border-color: rgba(22, 163, 74, 0.22);
		background: rgba(22, 163, 74, 0.09);
	}

	.announcement-preview.error {
		border-color: rgba(232, 93, 117, 0.22);
		background: rgba(232, 93, 117, 0.09);
	}

	.announcement-preview-title {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.announcement-preview-title small {
		margin-left: auto;
	}

	.announcement-link-preview {
		color: #1f9d8a;
		font-size: 12px;
		font-weight: 800;
		word-break: break-all;
	}

	:global(.dark) .other-category-list button,
	:global(.dark) .music-file-strip button,
	:global(.dark) .music-audio-box,
	:global(.dark) .sidebar,
	:global(.dark) .editor-panel,
	:global(.dark) .preview-panel,
	:global(.dark) .meta-shell,
	:global(.dark) .field-group,
	:global(.dark) .field input,
	:global(.dark) .field textarea,
	:global(.dark) .field select,
	:global(.dark) .toggle-field,
	:global(.dark) .post-preview-card,
	:global(.dark) .search-box,
	:global(.dark) .home-image-grid figure,
	:global(.dark) .profile-avatar-editor img,
	:global(.dark) .avatar-placeholder,
	:global(.dark) .music-cover-placeholder {
		background: color-mix(in oklch, #0f172a 94%, transparent);
		color: #e5eefb;
		border-color: rgba(148, 163, 184, 0.18);
	}

	:global(.dark) .other-category-list button.active,
	:global(.dark) .other-category-list button:hover,
	:global(.dark) .music-file-strip button.active,
	:global(.dark) .music-file-strip button:hover {
		background: rgba(20, 184, 166, 0.16);
	}

	:global(.dark) .mini-preview-card > p,
	:global(.dark) .home-image-grid figcaption,
	:global(.dark) .other-category-list small,
	:global(.dark) .music-file-strip button small,
	:global(.dark) .music-audio-box p,
	:global(.dark) .post-open span,
	:global(.dark) .post-open small,
	:global(.dark) .preview-header small,
	:global(.dark) .publish-bar span,
	:global(.dark) label small,
	:global(.dark) .empty,
	:global(.dark) .field-group p,
	:global(.dark) .preview-meta,
	:global(.dark) .preview-tags,
	:global(.dark) .site-preview-links span {
		color: #94a3b8;
	}

	:global(.dark) .post-open .post-title,
	:global(.dark) .meta-toggle,
	:global(.dark) .meta-toggle span,
	:global(.dark) .field-group h2,
	:global(.dark) .music-preview-head h1,
	:global(.dark) .field > span,
	:global(.dark) .toggle-field > span,
	:global(.dark) .preview-header span,
	:global(.dark) .post-preview-card > h1 {
		color: #f8fafc;
	}

	:global(.dark) .meta-toggle {
		background: linear-gradient(90deg, rgba(20, 184, 166, 0.16), rgba(236, 72, 153, 0.12));
	}

	:global(.dark) .post-preview-scroll {
		background:
			linear-gradient(180deg, rgba(31, 157, 138, 0.08), transparent 170px),
			#0b1220;
	}

	@media (max-width: 1280px) and (min-width: 861px) {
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
	}

	@media (max-width: 860px) {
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

		.form-grid,
		.publish-bar {
			grid-template-columns: 1fr;
		}

		.publish-bar {
			align-items: stretch;
			flex-direction: column;
		}

		.home-image-columns,
		.home-image-grid,
		.home-image-grid.mobile,
		.music-file-strip,
		.music-preview-head,
		.link-row,
		.profile-editor-grid,
		.profile-link-row {
			grid-template-columns: 1fr;
		}
	}
</style>
