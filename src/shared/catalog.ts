import type { GameId } from './types';
import coverBasketball from '../assets/images/game_cover_basketball_1797490656307.jpg';
import coverRacing from '../assets/images/game_cover_racing_1797490657231.jpg';
import coverSketch from '../assets/images/game_cover_sketch_1797490656195.jpg';
import coverBingo from '../assets/images/game_cover_bingo_1797490658805.jpg';
import coverGomoku from '../assets/images/game_cover_gomoku_1797490657868.jpg';

export interface GameCatalogItem {
  id: GameId;
  title: string;
  subtitle: string;
  duration: string;
  controlHint: string;
  description: string;
  rules: string[];
  coverImage: string;
  accentColor: string;
}

export const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: 'basketball',
    title: '投籃對決',
    subtitle: '60 秒限時神射',
    duration: '60 秒',
    controlHint: '滑鼠 / 手指向上滑動拋射',
    description: '滑動螢幕或拖曳拋物線將籃球投入移動籃框，連續空心進球可觸發 3 分連擊加分。',
    rules: [
      '雙方同時進行 60 秒限時投籃競賽',
      '普通進球得 2 分，連進 3 球以上每球額外 +1 分',
      '最後 20 秒籃框會開始左右移動考驗準度',
    ],
    coverImage: coverBasketball,
    accentColor: '#EA580C',
  },
  {
    id: 'racing',
    title: '極速賽道',
    subtitle: '雙人三線閃避競速',
    duration: '45 秒',
    controlHint: '滑動換道・雙按鈕・A/D/空白鍵加速',
    description: '升級極速賽道體驗：倒數起跑、賽車過彎傾斜、護盾防撞與氮氣衝刺，搶先衝過 1000 公尺終點線。',
    rules: [
      '雙方共享相同隨機種子賽道，3-2-1 同時起跑',
      '搶吃⚡氮氣可隨時衝刺，吃到🛡️護盾可抵擋一次路障',
      '先抵達 1000m 或時間結束時領先者獲勝',
    ],
    coverImage: coverRacing,
    accentColor: '#2563EB',
  },
  {
    id: 'sketch',
    title: '你畫我猜',
    subtitle: '自訂回合輪流畫猜',
    duration: '依回合數',
    controlHint: '觸控 / 滑鼠即時繪圖與輸入猜詞',
    description: '超過 120 題辦公室與生活創意題庫，支援自訂回合數，可與同事或 AI 輪流作畫猜題。',
    rules: [
      '可自由設定回合數（1–12 回合），雙方輪流作畫與猜題',
      '畫家從 3 個詞中挑選 1 題作畫，30 秒後顯示首字提示',
      '猜中後雙方皆依剩餘秒數獲得對應積分',
    ],
    coverImage: coverSketch,
    accentColor: '#0D9488',
  },
  {
    id: 'bingo',
    title: '賓果連線',
    subtitle: '5×5 自選擺盤對決',
    duration: '約 2 分鐘',
    controlHint: '可自由手填數字或隨機排列',
    description: '開局可選擇「手動自填 1–25」排陣或「一鍵隨機擺盤」，接著輪流喊號搶先連成 3 條線。',
    rules: [
      '開局先佈置自己的 5×5 盤面（可手填或一鍵自動填入）',
      '每人每回合限時 20 秒喊出一個未開出的數字',
      '橫、直或對角線率先湊滿 3 條連線即獲勝',
    ],
    coverImage: coverBingo,
    accentColor: '#D97706',
  },
  {
    id: 'gomoku',
    title: '五子棋',
    subtitle: '15×15 經典連珠',
    duration: '不限時',
    controlHint: '點擊棋盤交叉點落子（手機支援確認落子）',
    description: '溫潤木紋棋盤搭配即時對弈，支援雙人連線與聰明攻守的 AI 對手，先連成五子獲勝。',
    rules: [
      '房主執黑棋先行，挑戰者或 AI 執白棋後手',
      '橫、直、斜向任意方向連成 5 子立即獲勝',
      '手機版可開啟「二次確認落子」避免誤觸',
    ],
    coverImage: coverGomoku,
    accentColor: '#1E293B',
  },
];

export const SKETCH_WORD_BANK: { word: string; category: string }[] = [
  // 茶水間 & 飲品
  { word: '珍珠奶茶', category: '飲品' },
  { word: '咖啡機', category: '茶水間' },
  { word: '手搖杯', category: '飲品' },
  { word: '拿鐵咖啡', category: '飲品' },
  { word: '飲水機', category: '茶水間' },
  { word: '馬克杯', category: '茶水間' },
  { word: '保溫瓶', category: '生活' },
  { word: '微波爐', category: '茶水間' },
  { word: '冰箱', category: '家電' },
  { word: '抹茶拿鐵', category: '飲品' },
  { word: '檸檬紅茶', category: '飲品' },
  { word: '豆漿', category: '早餐' },

  // 辦公室 & 3C
  { word: '鍵盤', category: '辦公桌' },
  { word: '滑鼠', category: '辦公桌' },
  { word: '筆電', category: '辦公桌' },
  { word: '投影機', category: '會議室' },
  { word: '便利貼', category: '文具' },
  { word: '釘書機', category: '文具' },
  { word: '電梯', category: '辦公室' },
  { word: '冷氣', category: '電器' },
  { word: '印表機', category: '辦公室' },
  { word: '打卡機', category: '辦公室' },
  { word: '白板筆', category: '會議室' },
  { word: '迴紋針', category: '文具' },
  { word: '剪刀', category: '文具' },
  { word: '膠帶台', category: '文具' },
  { word: '螢光筆', category: '文具' },
  { word: '辦公椅', category: '辦公室' },
  { word: '耳機', category: '3C' },
  { word: '充電線', category: '3C' },
  { word: '行動電源', category: '3C' },
  { word: '智慧手錶', category: '3C' },
  { word: '平板電腦', category: '3C' },
  { word: '視訊鏡頭', category: '3C' },
  { word: '加班', category: '職場日常' },
  { word: '午睡', category: '職場日常' },
  { word: '開會', category: '職場日常' },
  { word: '領薪水', category: '職場日常' },
  { word: '報表', category: '職場日常' },
  { word: '名片', category: '職場日常' },

  // 美食 & 小吃
  { word: '便當', category: '美食' },
  { word: '披薩', category: '美食' },
  { word: '漢堡', category: '美食' },
  { word: '小籠包', category: '美食' },
  { word: '壽司', category: '美食' },
  { word: '蛋餅', category: '早餐' },
  { word: '雞排', category: '小吃' },
  { word: '臭豆腐', category: '小吃' },
  { word: '牛肉麵', category: '美食' },
  { word: '滷肉飯', category: '美食' },
  { word: '水餃', category: '美食' },
  { word: '拉麵', category: '美食' },
  { word: '薯條', category: '點心' },
  { word: '甜甜圈', category: '甜點' },
  { word: '冰淇淋', category: '甜點' },
  { word: '蛋糕', category: '甜點' },
  { word: '爆米花', category: '零食' },
  { word: '荷包蛋', category: '早餐' },
  { word: '三明治', category: '早餐' },
  { word: '飯糰', category: '早餐' },

  // 水果 & 植物
  { word: '西瓜', category: '水果' },
  { word: '鳳梨', category: '水果' },
  { word: '香蕉', category: '水果' },
  { word: '草莓', category: '水果' },
  { word: '蘋果', category: '水果' },
  { word: '芒果', category: '水果' },
  { word: '葡萄', category: '水果' },
  { word: '櫻桃', category: '水果' },
  { word: '仙人掌', category: '植物' },
  { word: '向日葵', category: '植物' },
  { word: '聖誕樹', category: '節慶' },
  { word: '四葉草', category: '植物' },

  // 動物
  { word: '貓咪', category: '動物' },
  { word: '柴犬', category: '動物' },
  { word: '企鵝', category: '動物' },
  { word: '長頸鹿', category: '動物' },
  { word: '水豚', category: '動物' },
  { word: '兔子', category: '動物' },
  { word: '熊貓', category: '動物' },
  { word: '無尾熊', category: '動物' },
  { word: '大象', category: '動物' },
  { word: '海豚', category: '海洋' },
  { word: '章魚', category: '海洋' },
  { word: '烏龜', category: '動物' },
  { word: '蝴蝶', category: '昆蟲' },
  { word: '蜜蜂', category: '昆蟲' },
  { word: '恐龍', category: '生物' },
  { word: '獨角獸', category: '奇幻' },

  // 交通 & 旅遊 & 景點
  { word: '腳踏車', category: '交通' },
  { word: '高鐵', category: '交通' },
  { word: '安全帽', category: '交通' },
  { word: '飛機', category: '交通' },
  { word: '捷運', category: '交通' },
  { word: '紅綠燈', category: '交通' },
  { word: '摩天輪', category: '景點' },
  { word: '行李箱', category: '旅遊' },
  { word: '照相機', category: '旅遊' },
  { word: '露營帳篷', category: '旅遊' },
  { word: '熱氣球', category: '旅遊' },
  { word: '火箭', category: '太空' },

  // 生活 & 運動 & 自然
  { word: '雨傘', category: '生活' },
  { word: '眼鏡', category: '生活' },
  { word: '太陽眼鏡', category: '生活' },
  { word: '牙刷', category: '生活' },
  { word: '吹風機', category: '家電' },
  { word: '電風扇', category: '家電' },
  { word: '吸塵器', category: '家電' },
  { word: '鬧鐘', category: '生活' },
  { word: '鑰匙', category: '生活' },
  { word: '背包', category: '生活' },
  { word: '籃球', category: '運動' },
  { word: '羽毛球', category: '運動' },
  { word: '乒乓球', category: '運動' },
  { word: '保齡球', category: '運動' },
  { word: '吉他', category: '樂器' },
  { word: '鋼琴', category: '樂器' },
  { word: '彩虹', category: '自然' },
  { word: '太陽', category: '自然' },
  { word: '閃電', category: '自然' },
  { word: '雪人', category: '自然' },
  { word: '火山', category: '自然' },
  { word: '月亮', category: '自然' },
  { word: '房子', category: '建築' },
  { word: '燈塔', category: '建築' },
];
