import type { SeasonName } from './dates.ts';
import type { SeasonDoodle } from './doodles.ts';

/**
 * The Chinese on this site: classical lines, each with its English one tap away.
 * The pen font holds only the characters used in this file. After adding new ones, run
 * `npm run font:pen` (see README).
 */
export type Saying = { text: string; meaning: string; source?: string };

export const WORDS = {
	about: { text: '觀己', meaning: 'Looking at oneself.' },
	work: {
		text: '知行合一',
		meaning: 'Knowing and doing are one.',
		source: 'Wang Yangming'
	},
	life: {
		text: '行遠自邇',
		meaning: 'To go far, begin close by.',
		source: 'The Doctrine of the Mean'
	},
	notes: {
		text: '學而不厭',
		meaning: 'Learning, and never tiring of it.',
		source: 'The Analects'
	},
	school: {
		text: '負笈從師',
		meaning: 'Books on your back, off to follow a teacher.',
		source: 'An old saying'
	},
	photographs: { text: '觀物', meaning: 'Looking at things.' },
	boat: {
		text: '縱一葦之所如',
		meaning: 'Let this reed of a boat go where it will.',
		source: 'Su Shi, The Red Cliff'
	},
	peaks: {
		text: '相看兩不厭',
		meaning: 'We look at each other, and neither tires.',
		source: 'Li Bai'
	},
	duck: {
		text: '春江水暖鴨先知',
		meaning: 'When the spring river warms, the ducks know first.',
		source: 'Su Shi'
	},
	home: {
		text: '滿船空載月明歸',
		meaning: 'The boat goes home empty, full of moonlight.',
		source: 'Decheng, boat monk'
	},
	cat: { text: '我與狸奴不出門', meaning: 'The cat and I are staying in.', source: 'Lu You' },
	cloud: {
		text: '坐看雲起時',
		meaning: 'Sit, and watch the clouds come up.',
		source: 'Wang Wei'
	}
} satisfies Record<string, Saying>;

/** The quote on the scroll, from Yi Yi. The English is a translation made for this site. */
export const QUOTE = {
	line: '我（们）只能看到前面，看不到后面，这样不是就有一半的事情看不到了吗？',
	by: '《一一》·简洋洋',
	meaning:
		"We can only see what is in front, not what is behind. So doesn't that mean we miss half of everything?",
	source: 'Yang-Yang in Yi Yi'
};

export type SeasonStyle = { name: Saying; verse: Saying; doodle: SeasonDoodle };

/**
 * Every season gets an old name, a verse and a drawing. The first of each list goes to the oldest
 * year, and so on; after the last one the list starts again. Add to the end of a list, so that the
 * seasons before it keep theirs.
 */
export const SEASONS: Record<SeasonName, SeasonStyle[]> = {
	winter: [
		{
			name: { text: '玄英', meaning: 'Winter: black and clear.', source: 'Erya' },
			verse: {
				text: '晚來天欲雪',
				meaning: 'Evening comes, and the sky is about to snow.',
				source: 'Bai Juyi'
			},
			doodle: 'tree'
		},
		{
			name: { text: '安寧', meaning: 'Winter: at rest.', source: 'Erya' },
			verse: {
				text: '相親相近水中鷗',
				meaning: 'Close and easy together, the gulls on the water.',
				source: 'Du Fu'
			},
			doodle: 'gull'
		}
	],
	spring: [
		{
			name: { text: '青陽', meaning: 'Spring: green and warm.', source: 'Erya' },
			verse: {
				text: '聊贈一枝春',
				meaning: 'All I can send you is a branch of spring.',
				source: 'Lu Kai'
			},
			doodle: 'branch'
		},
		{
			name: { text: '發生', meaning: 'Spring: things begin.', source: 'Erya' },
			verse: { text: '好雨知時節', meaning: 'Good rain knows its season.', source: 'Du Fu' },
			doodle: 'rain'
		}
	],
	summer: [
		{
			name: { text: '長嬴', meaning: 'Summer: everything grows and fills.', source: 'Erya' },
			verse: {
				text: '長河落日圓',
				meaning: 'Over the long river, the setting sun is round.',
				source: 'Wang Wei'
			},
			doodle: 'sun'
		},
		{
			name: { text: '朱明', meaning: 'Summer: red and bright.', source: 'Erya' },
			verse: {
				text: '早有蜻蜓立上頭',
				meaning: 'Already a dragonfly is standing on the tip.',
				source: 'Yang Wanli'
			},
			doodle: 'dragonfly'
		}
	],
	autumn: [
		{
			name: {
				text: '素秋',
				meaning: 'Autumn, plain as undyed silk.',
				source: 'An old name'
			},
			verse: {
				text: '長風萬里送秋雁',
				meaning: 'A long wind sees the autumn geese off, ten thousand miles.',
				source: 'Li Bai'
			},
			doodle: 'geese'
		},
		{
			name: {
				text: '素商',
				meaning: 'Autumn: plain white, and one note of the old scale.',
				source: 'An old name'
			},
			verse: {
				text: '柿葉翻紅霜景秋',
				meaning: 'Persimmon leaves turn red in the frost light of autumn.',
				source: 'Li Yi'
			},
			doodle: 'persimmon'
		},
		{
			name: { text: '白藏', meaning: 'Autumn: white, and stored away.', source: 'Erya' },
			verse: {
				text: '一葉落知天下秋',
				meaning: 'One leaf falls, and all under heaven know it is autumn.',
				source: 'Tang, unsigned'
			},
			doodle: 'leaf'
		}
	]
};
