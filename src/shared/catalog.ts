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
    controlHint: '點擊左右車道 / 方向鍵 A・D・空白鍵加速',
    description: '同場閃避路障與油漬、搶吃氮氣加速墊，看誰先衝破 1000 公尺終點線。',
    rules: [
      '雙方共享相同隨機種子賽道，完全公平競速',
      '撞擊路障會短暫減速，吃到氮氣墊可累計加速次數',
      '先抵達 1000m 或時間結束時領先者獲勝',
    ],
    coverImage: coverRacing,
    accentColor: '#2563EB',
  },
  {
    id: 'sketch',
    title: '你畫我猜',
    subtitle: '4 回合輪流畫猜',
    duration: '約 3 分鐘',
    controlHint: '觸控 / 滑鼠即時繪圖與輸入猜詞',
    description: '輪流擔任畫家與猜題者，畫筆軌跡即時同步給同事，越快猜出題目得分越高。',
    rules: [
      '共 4 回合，雙方輪流各畫 2 題辦公室與日常詞彙',
      '畫家從 3 個詞中挑選 1 題作畫，30 秒後顯示首字提示',
      '猜中後雙方皆依剩餘秒數獲得對應積分',
    ],
    coverImage: coverSketch,
    accentColor: '#0D9488',
  },
  {
    id: 'bingo',
    title: '賓果連線',
    subtitle: '5×5 策略選號對決',
    duration: '約 2 分鐘',
    controlHint: '輪流點擊盤面數字 1–25',
    description: '雙方各自擁有獨立隨機 5×5 盤面，輪流喊出數字並同步標記，率先連成 3 條線者勝出。',
    rules: [
      '每人每回合限時 20 秒選擇一個未喊過的數字',
      '喊出的數字會同時標記在雙方盤面上',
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
    description: '溫潤木紋棋盤搭配雙人即時對弈，黑先白後，率先將五顆同色棋子連成一線即可勝出。',
    rules: [
      '房主執黑棋先行，挑戰者執白棋後手',
      '橫、直、斜向任意方向連成 5 子立即獲勝',
      '手機版可開啟「二次確認落子」避免誤觸',
    ],
    coverImage: coverGomoku,
    accentColor: '#1E293B',
  },
];

export const SKETCH_WORD_BANK: { word: string; category: string }[] = [
  { word: '珍珠奶茶', category: '飲品' },
  { word: '咖啡機', category: '茶水間' },
  { word: '鍵盤', category: '辦公桌' },
  { word: '滑鼠', category: '辦公桌' },
  { word: '筆電', category: '辦公桌' },
  { word: '投影機', category: '會議室' },
  { word: '便利貼', category: '文具' },
  { word: '釘書機', category: '文具' },
  { word: '電梯', category: '辦公室' },
  { word: '冷氣', category: '電器' },
  { word: '印表機', category: '辦公室' },
  { word: '加班', category: '職場日常' },
  { word: '午睡', category: '職場日常' },
  { word: '開會', category: '職場日常' },
  { word: '打卡', category: '職場日常' },
  { word: '便當', category: '美食' },
  { word: '披薩', category: '美食' },
  { word: '漢堡', category: '美食' },
  { word: '小籠包', category: '美食' },
  { word: '西瓜', category: '水果' },
  { word: '鳳梨', category: '水果' },
  { word: '貓咪', category: '動物' },
  { word: '柴犬', category: '動物' },
  { word: '企鵝', category: '動物' },
  { word: '長頸鹿', category: '動物' },
  { word: '腳踏車', category: '交通' },
  { word: '高鐵', category: '交通' },
  { word: '雨傘', category: '生活' },
  { word: '眼鏡', category: '生活' },
  { word: '耳機', category: '3C' },
  { word: '仙人掌', category: '植物' },
  { word: '太陽眼鏡', category: '生活' },
  { word: '摩天輪', category: '景點' },
  { word: '安全帽', category: '交通' },
  { word: '壽司', category: '美食' },
  { word: '蛋餅', category: '早餐' },
];
