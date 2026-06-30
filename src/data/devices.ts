// 设备数据配置文件

export interface Device {
	name: string;
	image: string;
	specs: string;
	description: string;
	link: string;
}

// 设备类别类型，支持品牌和自定义类别
export type DeviceCategory = Record<string, Device[]> & {
	自定义?: Device[];
};

export const devicesData: DeviceCategory = {
	Laptop: [
		{
			name: "Example Laptop",
			image: "/images/device/laptop.webp",
			specs: "16GB RAM / 512GB SSD",
			description: "A sample workstation entry for the devices page.",
			link: "https://example.com/devices/laptop",
		},
	],
	Accessories: [
		{
			name: "Example Keyboard",
			image: "/images/device/keyboard.webp",
			specs: "Wireless / Compact",
			description: "A sample accessory entry for layout demonstration.",
			link: "https://example.com/devices/keyboard",
		},
	],
};
