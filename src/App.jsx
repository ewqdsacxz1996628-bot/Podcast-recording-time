import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Clock,
  Users,
  Plus,
  Trash2,
  Edit3,
  Download,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  X,
  Info,
  MessageSquare,
  UserPlus,
  Settings,
  LayoutGrid,
  Filter,
  User,
  ArrowRight,
  LogOut,
  Lock
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  onSnapshot,
  setDoc
} from 'firebase/firestore';

// Firebase 設定（來自你的專案 Podcast recording time）
const firebaseConfig = {
  apiKey: 'AIzaSyALgP0Swqc281GlMAIEjpAr0PjX5vZUPK0',
  authDomain: 'podcast-recording-time.firebaseapp.com',
  projectId: 'podcast-recording-time',
  storageBucket: 'podcast-recording-time.firebasestorage.app',
  messagingSenderId: '98635439526',
  appId: '1:98635439526:web:1591b0d8c24ca79ae78367',
  measurementId: 'G-WN84G0VJ87'
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const DOC_REF = doc(db, 'bookingData', 'main');

// 預設儲存鍵值（僅暱稱存於瀏覽器）
const USER_NAME_KEY = 'rallly_plus_user_name_v1';

// 預設範例資料（已移除 Email 欄位）
const DEFAULT_DATA = {
  eventTitle: '團體諮詢與時段預約',
  eventDescription:
    '歡迎選擇適合您的時段進行預約！每個時段皆有人數上限與專屬注意事項，額滿後系統將自動鎖定。若行程有變動，您也可以直接點擊名單旁的移除按鈕取消報名，將名額釋出給其他夥伴。',
  maxSlotsPerUser: null, // null 代表不限制每人可選時段數
  isLocked: false, // 手動鎖定編輯／報名
  deadline: '', // 截止報名時間 (YYYY-MM-DDTHH:mm)
  dateSubtitles: {
    '2026-12-22': '台北松菸・實體見面場',
    '2026-12-23': '線上 Google Meet・協作主題',
    '2026-12-25': '線上深度個案討論',
    '2026-12-26': '新北板橋・輕鬆咖啡交流'
  },
  dateDescriptions: {
    '2026-12-22': '地點：台北松菸文創 A 會議室。請攜帶筆記型電腦或近期遇到問題的專案資料，適合初階創業者與自由工作者。',
    '2026-12-23': '地點：線上 Google Meet（報名後於活動前一日公告連結）。主題聚焦於時間管理與遠距團隊協作工具。',
    '2026-12-25': '地點：線上 Google Meet。深度個案討論時段，建議事先準備 2-3 個核心提問，以利充分交流。',
    '2026-12-26': '地點：新北板橋共用空間 3F。輕鬆的咖啡交流場，不限主題，適合想認識同好與擴展人脈的夥伴。'
  },
  slots: [
    {
      id: 'slot-1',
      date: '2026-12-22',
      startTime: '14:00',
      endTime: '15:30',
      capacity: 3,
      participants: [
        { id: 'p-1', name: '林小美', note: '想了解品牌定位', createdAt: '2026/12/18 14:20' },
        { id: 'p-2', name: '陳大宇', note: '', createdAt: '2026/12/18 16:05' }
      ]
    },
    {
      id: 'slot-2',
      date: '2026-12-23',
      startTime: '19:00',
      endTime: '20:30',
      capacity: 4,
      participants: [
        { id: 'p-3', name: '張雅婷', note: '第一次參加', createdAt: '2026/12/19 09:30' }
      ]
    },
    {
      id: 'slot-3',
      date: '2026-12-25',
      startTime: '10:00',
      endTime: '11:30',
      capacity: 2,
      participants: [
        { id: 'p-4', name: '王建宏', note: '', createdAt: '2026/12/19 10:15' },
        { id: 'p-5', name: '李思妤', note: '想討論轉職規劃', createdAt: '2026/12/19 11:42' }
      ]
    },
    {
      id: 'slot-4',
      date: '2026-12-26',
      startTime: '15:00',
      endTime: '16:30',
      capacity: 5,
      participants: []
    }
  ]
};

// 格式化日期顯示（例如：2026/12/22 (二)）
const formatDateWithWeekday = (dateStr) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  const dayName = weekdays[dateObj.getDay()];
  return `${parts[0]}/${parts[1]}/${parts[2]} (${dayName})`;
};

// 取得名額狀態資訊
const getSlotStatus = (booked, capacity) => {
  const remaining = Math.max(0, capacity - booked);
  if (remaining === 0) {
    return {
      key: 'full',
      label: '已額滿',
      badgeClass: 'bg-rose-50/90 text-rose-700 border-rose-200/80',
      barClass: 'bg-rose-400',
      remaining
    };
  }
  if (remaining === 1 || booked / capacity >= 0.66) {
    return {
      key: 'almost',
      label: '即將額滿',
      badgeClass: 'bg-orange-50/90 text-orange-800 border-orange-200/80',
      barClass: 'bg-orange-500',
      remaining
    };
  }
  return {
    key: 'available',
    label: '尚有名額',
    badgeClass: 'bg-amber-50/90 text-amber-900 border-amber-200/90',
    barClass: 'bg-amber-700',
    remaining
  };
};

// 產生簡易唯一 ID
const generateId = (prefix = 'id') => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

// 輔助函式：將 HH:mm 往後加 1 小時（預設整點，仍可自由調整分鐘）
const addOneHour = (timeStr = '14:00') => {
  const [hStr, mStr] = (timeStr || '14:00').split(':');
  const h = Math.min(23, (parseInt(hStr, 10) || 0) + 1);
  const m = parseInt(mStr, 10) || 0;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const createEmptyBatchRow = (date = '2026-12-28', startTime = '14:00', capacity = 3) => ({
  key: generateId('batch'),
  date,
  startTime,
  endTime: addOneHour(startTime),
  capacity
});

// 依姓名穩定對應的莫蘭迪／焦糖奶茶暖色系標籤調色盤
const PARTICIPANT_TAG_PALETTES = [
  'bg-[#F7EFE6] border-[#E6D3BF] text-[#6B4E3B]', // 燕麥焦糖
  'bg-[#F4EAE6] border-[#E3CDC4] text-[#7A4B3E]', // 肉桂拿鐵
  'bg-[#EEF2EC] border-[#D3DDD0] text-[#465943]', // 鼠尾草綠
  'bg-[#EEF0F4] border-[#D3D9E4] text-[#465266]', // 莫蘭迪藍灰
  'bg-[#F6ECEF] border-[#E6CFD6] text-[#754856]', // 煙燻玫瑰
  'bg-[#F7F2E2] border-[#E6DBB8] text-[#6E5C2E]', // 蜂蜜奶油
  'bg-[#F0ECF4] border-[#D8CFE2] text-[#574966]', // 芋香奶茶
  'bg-[#EBF3F2] border-[#CEE0DD] text-[#3F5E5A]', // 霧灰青瓷
  'bg-[#F9EDE4] border-[#EAD0BE] text-[#804E2E]', // 烘焙杏仁
  'bg-[#F2EFEA] border-[#DCD5CA] text-[#595044]'  // 暖石米灰
];

const getParticipantTagStyle = (name) => {
  const safeName = String(name || '');
  let hash = 0;
  for (let i = 0; i < safeName.length; i += 1) {
    hash = safeName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % PARTICIPANT_TAG_PALETTES.length;
  return PARTICIPANT_TAG_PALETTES[index];
};

// 取得目前時間字串
const getNowString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}/${m}/${d} ${hh}:${mm}`;
};

export default function App() {
  // 核心資料狀態（改由 Firebase Firestore 即時同步）
  const [data, setData] = useState(DEFAULT_DATA);
  const [isLoading, setIsLoading] = useState(true);

  // 介面切換與篩選狀態
  const [activeTab, setActiveTab] = useState('front'); // 'front' | 'admin'
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'available' | 'mine'

  // 參與者目前暱稱狀態（從 localStorage 初始化）
  const [userName, setUserName] = useState(() => {
    try {
      return localStorage.getItem(USER_NAME_KEY) || '';
    } catch (error) {
      return '';
    }
  });
  const [welcomeNameInput, setWelcomeNameInput] = useState('');
  const [welcomeError, setWelcomeError] = useState('');

  // 通知 Toast 狀態
  const [toast, setToast] = useState(null);

  // 報名彈窗狀態（不含 Email，且直接使用已輸入的 userName）
  const [bookingSlot, setBookingSlot] = useState(null);
  const [bookingNote, setBookingNote] = useState('');

  // 自訂確認視窗狀態（取代原生 confirm）
  const [confirmDialog, setConfirmDialog] = useState(null);

  // 後台：活動資訊編輯表單
  const [eventForm, setEventForm] = useState({
    eventTitle: data.eventTitle,
    eventDescription: data.eventDescription,
    limitEnabled: Boolean(data.maxSlotsPerUser && data.maxSlotsPerUser > 0),
    maxSlotsPerUser: data.maxSlotsPerUser || 1,
    isLocked: Boolean(data.isLocked),
    deadlineEnabled: Boolean(data.deadline),
    deadline: data.deadline || ''
  });

  // 後台：日期小標題編輯表單
  const [subtitleInputs, setSubtitleInputs] = useState(data.dateSubtitles || {});
  // 後台：日期詳細說明編輯表單
  const [descriptionInputs, setDescriptionInputs] = useState(data.dateDescriptions || {});

  // 後台：單筆編輯時段彈窗狀態
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState(null);
  const [slotForm, setSlotForm] = useState({
    date: '2026-12-28',
    startTime: '14:00',
    endTime: '15:00',
    capacity: 3
  });
  const [slotFormError, setSlotFormError] = useState('');

  // 後台：分批新增時段彈窗狀態
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchRows, setBatchRows] = useState([createEmptyBatchRow()]);
  const [batchError, setBatchError] = useState('');

  // 顯示 Toast 提示
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 3200);
  };

  // 監聽 Firebase 即時資料
  useEffect(() => {
    const unsub = onSnapshot(
      DOC_REF,
      (snap) => {
        if (snap.exists()) {
          const remote = snap.data();
          setData({
            ...DEFAULT_DATA,
            ...remote,
            slots: Array.isArray(remote.slots) ? remote.slots : DEFAULT_DATA.slots
          });
        } else {
          setDoc(DOC_REF, DEFAULT_DATA).catch((err) => {
            console.error('初始化資料庫失敗:', err);
          });
          setData(DEFAULT_DATA);
        }
        setIsLoading(false);
      },
      (err) => {
        console.error('讀取 Firebase 失敗:', err);
        setIsLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // 更新並同步寫入 Firebase
  const updateData = (updater) => {
    setData((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      setDoc(DOC_REF, next).catch((err) => {
        console.error('寫入 Firebase 失敗:', err);
        showToast('同步雲端失敗，請稍後再試', 'error');
      });
      return next;
    });
  };

  // 同步活動資訊表單
  useEffect(() => {
    setEventForm({
      eventTitle: data.eventTitle,
      eventDescription: data.eventDescription,
      limitEnabled: Boolean(data.maxSlotsPerUser && data.maxSlotsPerUser > 0),
      maxSlotsPerUser: data.maxSlotsPerUser || 1,
      isLocked: Boolean(data.isLocked),
      deadlineEnabled: Boolean(data.deadline),
      deadline: data.deadline || ''
    });
  }, [data.eventTitle, data.eventDescription, data.maxSlotsPerUser, data.isLocked, data.deadline]);

  useEffect(() => {
    setSubtitleInputs(data.dateSubtitles || {});
  }, [data.dateSubtitles]);

  // 同步日期說明表單
  useEffect(() => {
    setDescriptionInputs(data.dateDescriptions || {});
  }, [data.dateDescriptions]);

  // 參與者輸入暱稱進入前台
  const handleEnterWithNickname = (e) => {
    e.preventDefault();
    const trimmed = welcomeNameInput.trim();
    if (!trimmed) {
      setWelcomeError('請輸入您的姓名或暱稱才能繼續');
      return;
    }
    setUserName(trimmed);
    setWelcomeError('');
    try {
      localStorage.setItem(USER_NAME_KEY, trimmed);
    } catch (error) {
      console.error('儲存暱稱失敗:', error);
    }
    showToast(`你好，${trimmed}！歡迎選擇適合的時段`);
  };

  // 更換暱稱（回到歡迎頁）
  const handleChangeNickname = () => {
    setWelcomeNameInput(userName);
    setWelcomeError('');
    setUserName('');
    try {
      localStorage.removeItem(USER_NAME_KEY);
    } catch (error) {
      console.error('移除暱稱失敗:', error);
    }
    setActiveTab('front');
  };

  // 依日期與時間排序後的時段
  const sortedSlots = useMemo(() => {
    return [...(data.slots || [])].sort((a, b) => {
      const dateCompare = a.date.localeCompare(b.date);
      if (dateCompare !== 0) return dateCompare;
      return a.startTime.localeCompare(b.startTime);
    });
  }, [data.slots]);

  // 前台篩選後的時段
  const filteredSlots = useMemo(() => {
    if (filterMode === 'available') {
      return sortedSlots.filter((slot) => slot.participants.length < slot.capacity);
    }
    if (filterMode === 'mine') {
      const trimmed = userName.trim();
      if (!trimmed) return [];
      return sortedSlots.filter((slot) =>
        slot.participants.some((p) => p.name.trim() === trimmed)
      );
    }
    return sortedSlots;
  }, [sortedSlots, filterMode, userName]);

  // 依日期將篩選後的時段分組
  const groupedSlotsByDate = useMemo(() => {
    const groups = [];
    const dateMap = new Map();
    filteredSlots.forEach((slot) => {
      if (!dateMap.has(slot.date)) {
        const group = {
          date: slot.date,
          subtitle: (data.dateSubtitles && data.dateSubtitles[slot.date]) || '',
          description: (data.dateDescriptions && data.dateDescriptions[slot.date]) || '',
          slots: []
        };
        dateMap.set(slot.date, group);
        groups.push(group);
      }
      dateMap.get(slot.date).slots.push(slot);
    });
    return groups;
  }, [filteredSlots, data.dateSubtitles, data.dateDescriptions]);

  // 後台用：取得目前所有不重複且已排序的日期
  const uniqueDates = useMemo(() => {
    return Array.from(new Set(sortedSlots.map((s) => s.date)));
  }, [sortedSlots]);

  // 計算目前使用者已報名的時段數量與是否達上限
  const myBookedCount = useMemo(() => {
    const trimmed = userName.trim();
    if (!trimmed) return 0;
    return (data.slots || []).filter((s) =>
      s.participants.some((p) => p.name.trim() === trimmed)
    ).length;
  }, [data.slots, userName]);

  const maxSlotsPerUser = data.maxSlotsPerUser && data.maxSlotsPerUser > 0 ? Number(data.maxSlotsPerUser) : null;
  const hasReachedUserLimit = maxSlotsPerUser !== null && myBookedCount >= maxSlotsPerUser;

  // 判斷目前是否已鎖定編輯或超過截止報名時間
  const isDeadlinePassed = useMemo(() => {
    if (!data.deadline) return false;
    const deadlineTime = new Date(data.deadline).getTime();
    if (Number.isNaN(deadlineTime)) return false;
    return Date.now() >= deadlineTime;
  }, [data.deadline]);

  const isBookingClosed = Boolean(data.isLocked) || isDeadlinePassed;

  // 格式化截止時間顯示
  const formattedDeadline = useMemo(() => {
    if (!data.deadline) return '';
    return data.deadline.replace('T', ' ').replace(/-/g, '/');
  }, [data.deadline]);

  // 開啟報名彈窗
  const openBookingModal = (slot) => {
    if (isBookingClosed) {
      showToast('目前已截止報名或鎖定編輯', 'error');
      return;
    }
    if (slot.participants.length >= slot.capacity) return;
    if (hasReachedUserLimit) {
      showToast(`每人最多只能選擇 ${maxSlotsPerUser} 個時段，您已達上限`, 'error');
      return;
    }
    setBookingSlot(slot);
    setBookingNote('');
  };

  // 提交報名（直接使用目前登入的 userName）
  const handleBookingSubmit = (e) => {
    e.preventDefault();
    const trimmedName = userName.trim();
    if (!trimmedName) {
      setBookingSlot(null);
      return;
    }
    if (hasReachedUserLimit) {
      setBookingSlot(null);
      showToast(`每人最多只能選擇 ${maxSlotsPerUser} 個時段，您已達上限`, 'error');
      return;
    }

    updateData((prev) => {
      const updatedSlots = prev.slots.map((slot) => {
        if (slot.id !== bookingSlot.id) return slot;
        if (slot.participants.length >= slot.capacity) return slot;
        return {
          ...slot,
          participants: [
            ...slot.participants,
            {
              id: generateId('p'),
              name: trimmedName,
              note: bookingNote.trim(),
              createdAt: getNowString()
            }
          ]
        };
      });
      return { ...prev, slots: updatedSlots };
    });

    setBookingSlot(null);
    showToast(`已成功為「${trimmedName}」完成預約！`);
  };

  // 移除報名者（前台取消報名／後台移除）
  const requestRemoveParticipant = (slotId, participant) => {
    if (activeTab === 'front' && isBookingClosed) {
      showToast('目前已截止報名或鎖定編輯，無法取消報名', 'error');
      return;
    }
    setConfirmDialog({
      title: '確認取消報名？',
      description: `確定要移除「${participant.name}」於此時段的預約嗎？移除後名額將即時釋出。`,
      confirmLabel: '確定移除',
      variant: 'danger',
      onConfirm: () => {
        updateData((prev) => ({
          ...prev,
          slots: prev.slots.map((slot) =>
            slot.id === slotId
              ? {
                  ...slot,
                  participants: slot.participants.filter((p) => p.id !== participant.id)
                }
              : slot
          )
        }));
        setConfirmDialog(null);
        showToast(`已移除「${participant.name}」的預約，名額已釋出。`);
      }
    });
  };

  // 後台：儲存活動標題與說明
  const handleSaveEventInfo = (e) => {
    e.preventDefault();
    if (!eventForm.eventTitle.trim()) {
      showToast('活動標題不可為空', 'error');
      return;
    }
    let parsedLimit = null;
    if (eventForm.limitEnabled) {
      const num = Number(eventForm.maxSlotsPerUser);
      if (!Number.isInteger(num) || num < 1) {
        showToast('每人上限時段數請輸入至少 1 的整數', 'error');
        return;
      }
      parsedLimit = num;
    }
    let parsedDeadline = '';
    if (eventForm.deadlineEnabled) {
      if (!eventForm.deadline) {
        showToast('請選擇截止報名日期與時間', 'error');
        return;
      }
      parsedDeadline = eventForm.deadline;
    }
    updateData((prev) => ({
      ...prev,
      eventTitle: eventForm.eventTitle.trim(),
      eventDescription: eventForm.eventDescription.trim(),
      maxSlotsPerUser: parsedLimit,
      isLocked: Boolean(eventForm.isLocked),
      deadline: parsedDeadline
    }));
    showToast('已更新活動基本設定！');
  };

  // 後台：儲存各日期的小標題與說明
  const handleSaveDateSubtitles = (e) => {
    e.preventDefault();
    const cleanedSubtitles = {};
    Object.entries(subtitleInputs).forEach(([dateKey, val]) => {
      const trimmed = String(val || '').trim();
      if (trimmed) {
        cleanedSubtitles[dateKey] = trimmed;
      }
    });
    const cleanedDescriptions = {};
    Object.entries(descriptionInputs).forEach(([dateKey, val]) => {
      const trimmed = String(val || '').trim();
      if (trimmed) {
        cleanedDescriptions[dateKey] = trimmed;
      }
    });
    updateData((prev) => ({
      ...prev,
      dateSubtitles: cleanedSubtitles,
      dateDescriptions: cleanedDescriptions
    }));
    showToast('已更新日期小標題與說明！');
  };

  // 後台：開啟分批新增時段彈窗
  const openCreateSlotModal = () => {
    const lastSlot = sortedSlots[sortedSlots.length - 1];
    const defaultDate = lastSlot?.date || '2026-12-28';
    const defaultStart = lastSlot?.endTime || '14:00';
    const defaultCap = lastSlot?.capacity || 3;
    setBatchRows([createEmptyBatchRow(defaultDate, defaultStart, defaultCap)]);
    setBatchError('');
    setBatchModalOpen(true);
  };

  const handleAddBatchRow = () => {
    setBatchRows((prev) => {
      const last = prev[prev.length - 1];
      return [
        ...prev,
        createEmptyBatchRow(last?.date || '2026-12-28', last?.endTime || '14:00', last?.capacity || 3)
      ];
    });
  };

  const handleUpdateBatchRow = (key, field, value) => {
    setBatchRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        if (field === 'startTime') {
          return { ...row, startTime: value };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleRemoveBatchRow = (key) => {
    setBatchRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  };

  const handleSaveBatchSlots = (e) => {
    e.preventDefault();
    for (let i = 0; i < batchRows.length; i += 1) {
      const r = batchRows[i];
      const cap = Number(r.capacity);
      if (!r.date || !r.startTime || !r.endTime) {
        setBatchError(`第 ${i + 1} 列尚未完整填寫日期與開始／結束時間`);
        return;
      }
      if (r.endTime <= r.startTime) {
        setBatchError(`第 ${i + 1} 列的結束時間必須晚於開始時間`);
        return;
      }
      if (!Number.isInteger(cap) || cap < 1) {
        setBatchError(`第 ${i + 1} 列的人數上限請輸入至少 1 人的整數`);
        return;
      }
    }

    const newSlots = batchRows.map((r) => ({
      id: generateId('slot'),
      date: r.date,
      startTime: r.startTime,
      endTime: r.endTime,
      capacity: Number(r.capacity),
      participants: []
    }));

    updateData((prev) => ({
      ...prev,
      slots: [...prev.slots, ...newSlots]
    }));
    setBatchModalOpen(false);
    showToast(`已成功批次新增 ${newSlots.length} 個時段！`);
  };

  // 後台：開啟編輯時段彈窗
  const openEditSlotModal = (slot) => {
    setEditingSlotId(slot.id);
    setSlotForm({
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      capacity: slot.capacity
    });
    setSlotFormError('');
    setSlotModalOpen(true);
  };

  // 後台：儲存單筆編輯時段
  const handleSaveSlot = (e) => {
    e.preventDefault();
    const cap = Number(slotForm.capacity);
    if (!slotForm.date || !slotForm.startTime || !slotForm.endTime) {
      setSlotFormError('請完整填寫日期與開始／結束時間');
      return;
    }
    if (slotForm.endTime <= slotForm.startTime) {
      setSlotFormError('結束時間必須晚於開始時間');
      return;
    }
    if (!Number.isInteger(cap) || cap < 1) {
      setSlotFormError('人數上限請輸入至少 1 人的整數');
      return;
    }

    const targetSlot = data.slots.find((s) => s.id === editingSlotId);
    if (targetSlot && cap < targetSlot.participants.length) {
      setSlotFormError(
        `人數上限不可小於目前已報名人數（目前已有 ${targetSlot.participants.length} 人）`
      );
      return;
    }

    updateData((prev) => ({
      ...prev,
      slots: prev.slots.map((s) =>
        s.id === editingSlotId
          ? {
              ...s,
              date: slotForm.date,
              startTime: slotForm.startTime,
              endTime: slotForm.endTime,
              capacity: cap
            }
          : s
      )
    }));
    showToast('已更新時段設定！');
    setSlotModalOpen(false);
  };

  // 後台：刪除時段
  const requestDeleteSlot = (slot) => {
    setConfirmDialog({
      title: '確認刪除此時段？',
      description: `確定要刪除「${formatDateWithWeekday(slot.date)} ${slot.startTime}-${slot.endTime}」嗎？此操作將一併移除該時段的 ${slot.participants.length} 筆報名資料。`,
      confirmLabel: '確定刪除',
      variant: 'danger',
      onConfirm: () => {
        updateData((prev) => ({
          ...prev,
          slots: prev.slots.filter((s) => s.id !== slot.id)
        }));
        setConfirmDialog(null);
        showToast('已刪除該時段。');
      }
    });
  };

  // 後台：重設為範例資料
  const requestResetData = () => {
    setConfirmDialog({
      title: '重設為預設範例資料？',
      description: '這將會清除您目前所有自訂的活動資訊、新增的時段與報名紀錄，並還原成系統預設範例。',
      confirmLabel: '確認重設',
      variant: 'danger',
      onConfirm: () => {
        updateData(DEFAULT_DATA);
        setConfirmDialog(null);
        showToast('已還原為預設範例資料。');
      }
    });
  };

  // 後台：一鍵匯出 CSV（UTF-8 BOM 確保 Excel 開啟不亂碼，不含 Email）
  const handleExportCSV = () => {
    try {
      const escapeCSV = (value) => {
        const str = String(value ?? '');
        if (str.includes('"') || str.includes(',') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const headers = ['時段', '日期時間', '名額上限', '報名者姓名', '備註', '報名時間'];
      const rows = [headers.join(',')];

      sortedSlots.forEach((slot) => {
        const dateTimeText = `${formatDateWithWeekday(slot.date)} ${slot.startTime} - ${slot.endTime}`;
        const slotDesc = (data.dateDescriptions && data.dateDescriptions[slot.date]) || '一般預約時段';
        if (slot.participants.length === 0) {
          rows.push(
            [
              escapeCSV(slotDesc),
              escapeCSV(dateTimeText),
              slot.capacity,
              escapeCSV('（尚無報名）'),
              '',
              ''
            ].join(',')
          );
        } else {
          slot.participants.forEach((p) => {
            rows.push(
              [
                escapeCSV(slotDesc),
                escapeCSV(dateTimeText),
                slot.capacity,
                escapeCSV(p.name),
                escapeCSV(p.note || ''),
                escapeCSV(p.createdAt || '')
              ].join(',')
            );
          });
        }
      });

      const csvContent = '\uFEFF' + rows.join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeTitle = (data.eventTitle || '時段預約名單').replace(/[\\/:*?"<>|]/g, '_');
      link.href = url;
      link.setAttribute('download', `${safeTitle}_名單.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('已匯出 CSV 名單（支援 Excel 正確顯示中文）');
    } catch (error) {
      console.error('匯出 CSV 失敗:', error);
      showToast('匯出失敗，請稍後再試', 'error');
    }
  };

  // 若處於前台模式且尚未輸入暱稱，顯示乾淨的歡迎與輸入暱稱頁面
  if (activeTab === 'front' && !userName) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] text-[#3E2F26] font-sans antialiased flex flex-col justify-between p-4 sm:p-6">
        {/* 右上角低調管理後台入口 */}
        <div className="w-full max-w-5xl mx-auto flex justify-end">
          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-[#7A6454] hover:text-[#3E2F26] hover:bg-white/90 border border-transparent hover:border-[#E6DAD0] transition-all"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>管理後台</span>
          </button>
        </div>

        {/* 中央歡迎卡片 */}
        <main className="w-full max-w-lg mx-auto my-8">
          <div className="bg-white rounded-3xl border border-[#E8DCD0] shadow-[0_8px_30px_rgb(92,67,50,0.06)] p-6 sm:p-10 space-y-6">
            <div className="space-y-2.5">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#3E2F26] tracking-tight">
                {data.eventTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#6D5A4C] leading-relaxed whitespace-pre-line">
                {data.eventDescription}
              </p>
            </div>

            <form onSubmit={handleEnterWithNickname} className="space-y-4 pt-2 border-t border-[#F0E6DC]">
              <div>
                <label className="block text-sm font-semibold text-[#4A3528] mb-1.5">
                  請先輸入您的姓名或暱稱 <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#A48B78] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    value={welcomeNameInput}
                    onChange={(e) => {
                      setWelcomeNameInput(e.target.value);
                      setWelcomeError('');
                    }}
                    placeholder="例如：王小明"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#DFD1C4] bg-[#FCF9F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700/20 focus:border-amber-700 text-sm sm:text-base transition-colors"
                  />
                </div>
                {welcomeError && (
                  <p className="text-xs font-medium text-rose-600 mt-1.5">{welcomeError}</p>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl bg-[#4A3528] hover:bg-[#3A281E] active:scale-[0.99] text-[#FCF9F5] text-sm sm:text-base font-semibold shadow-sm flex items-center justify-center gap-2 transition-all"
              >
                <span>進入選擇時段</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </main>

        {/* 底部空間維持視覺平衡 */}
        <footer className="pb-2" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#3E2F26] font-sans antialiased">
      {/* 頂部導覽列 */}
      <header className="sticky top-0 z-30 bg-[#FAF6F0]/90 backdrop-blur-md border-b border-[#E8DCD0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-end gap-4">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* 前台顯示目前使用者身分與更換暱稱按鈕 */}
            {userName && activeTab === 'front' && (
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#E6D7C8] text-xs shadow-sm">
                <User className="w-3.5 h-3.5 text-amber-700" />
                <span className="text-[#6D5A4C]">
                  你好，<strong className="text-[#3E2F26]">{userName}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleChangeNickname}
                  className="inline-flex items-center gap-1 ml-1 pl-2 border-l border-[#E6D7C8] text-amber-800 hover:text-amber-950 font-medium transition-colors"
                >
                  <LogOut className="w-3 h-3" />
                  <span>更換暱稱</span>
                </button>
              </div>
            )}

            {/* 前台／後台切換分頁 */}
            <nav className="flex items-center bg-[#EFE5DA] p-1 rounded-xl border border-[#E2D4C6] shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('front')}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  activeTab === 'front'
                    ? 'bg-white text-[#3E2F26] shadow-sm'
                    : 'text-[#7A6454] hover:text-[#3E2F26]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>預約前台</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  activeTab === 'admin'
                    ? 'bg-white text-[#3E2F26] shadow-sm'
                    : 'text-[#7A6454] hover:text-[#3E2F26]'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>管理後台</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {isLoading && (
          <div className="text-center py-4 text-xs text-[#8B7361]">
            正在同步雲端資料...
          </div>
        )}

        {/* ==================== 參與者前台 ==================== */}
        {activeTab === 'front' && (
          <div className="space-y-6">
            {/* 手機版顯示目前使用者身分列 */}
            <div className="sm:hidden flex items-center justify-between px-4 py-2.5 rounded-xl bg-white border border-[#E6D7C8] text-xs shadow-sm">
              <span className="flex items-center gap-1.5 text-[#6D5A4C]">
                <User className="w-3.5 h-3.5 text-amber-700" />
                你好，<strong className="text-[#3E2F26]">{userName}</strong>
              </span>
              <button
                type="button"
                onClick={handleChangeNickname}
                className="inline-flex items-center gap-1 text-amber-800 font-medium"
              >
                <LogOut className="w-3 h-3" />
                <span>更換暱稱</span>
              </button>
            </div>

            {/* 活動標題與總說明卡片 */}
            <section className="bg-white rounded-2xl border border-[#E8DCD0] p-6 sm:p-8 shadow-[0_4px_20px_rgb(92,67,50,0.04)]">
              <div className="space-y-2.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#F4ECE3] text-[#6B4E3B] border border-[#E6D7C8]">
                    <Clock className="w-3.5 h-3.5 text-amber-700" />
                    線上即時名額預約
                  </span>
                  {maxSlotsPerUser !== null && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                        hasReachedUserLimit
                          ? 'bg-rose-50/90 text-rose-700 border-rose-200/80'
                          : 'bg-amber-50/90 text-amber-900 border-amber-200/90'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      每人限選 {maxSlotsPerUser} 個時段（已選 {myBookedCount}/{maxSlotsPerUser}）
                    </span>
                  )}
                  {data.deadline && !isBookingClosed && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#F4ECE3] text-[#6B4E3B] border border-[#E6D7C8]">
                      <Clock className="w-3.5 h-3.5 text-amber-700" />
                      截止時間：{formattedDeadline}
                    </span>
                  )}
                  {isBookingClosed && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      <Lock className="w-3.5 h-3.5" />
                      已鎖定／截止報名
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#3E2F26] tracking-tight">
                  {data.eventTitle}
                </h2>
                <p className="text-[#6D5A4C] leading-relaxed whitespace-pre-line">
                  {data.eventDescription}
                </p>
                {isBookingClosed && (
                  <div className="mt-3 p-3.5 rounded-xl bg-rose-50/90 border border-rose-200/90 text-sm text-rose-800 flex items-center gap-2.5">
                    <Lock className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>
                      {data.isLocked
                        ? '管理員已手動鎖定此表單，目前僅供檢視，無法新增或取消報名。'
                        : `已超過截止報名時間（${formattedDeadline}），目前僅供檢視，無法新增或取消報名。`}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* 篩選列 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-[#6D5A4C]">
                <Filter className="w-4 h-4 text-[#A48B78]" />
                <span>共顯示 <strong className="text-[#3E2F26]">{filteredSlots.length}</strong> 個時段</span>
              </div>

              <div className="inline-flex flex-wrap items-center bg-white border border-[#E6D7C8] rounded-xl p-1 shadow-sm self-start sm:self-auto gap-0.5">
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    filterMode === 'all'
                      ? 'bg-[#4A3528] text-[#FCF9F5]'
                      : 'text-[#6D5A4C] hover:bg-[#F5EDE4]'
                  }`}
                >
                  全部時段
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('available')}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    filterMode === 'available'
                      ? 'bg-[#4A3528] text-[#FCF9F5]'
                      : 'text-[#6D5A4C] hover:bg-[#F5EDE4]'
                  }`}
                >
                  僅顯示尚有名額
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('mine')}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    filterMode === 'mine'
                      ? 'bg-[#4A3528] text-[#FCF9F5]'
                      : 'text-[#6D5A4C] hover:bg-[#F5EDE4]'
                  }`}
                >
                  只看我已報名的時段 ({myBookedCount})
                </button>
              </div>
            </div>

            {/* 時段卡片列表（依日期分組） */}
            {groupedSlotsByDate.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-[#DFD1C4] p-12 text-center">
                <Calendar className="w-10 h-10 text-[#CBB7A6] mx-auto mb-3" />
                <p className="text-[#6D5A4C] font-medium">
                  {filterMode === 'mine'
                    ? '您目前尚未報名任何時段'
                    : '目前沒有符合篩選條件的時段'}
                </p>
                {filterMode !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setFilterMode('all')}
                    className="mt-3 text-sm text-amber-800 hover:text-amber-950 font-medium"
                  >
                    顯示全部時段
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {groupedSlotsByDate.map((group) => (
                  <section
                    key={group.date}
                    className="bg-white rounded-2xl border border-[#E8DCD0] shadow-[0_4px_20px_rgb(92,67,50,0.04)] overflow-hidden"
                  >
                    {/* 日期標頭 */}
                    <div className="px-5 sm:px-6 py-4 bg-[#FAF5EE] border-b border-[#EDE1D5] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-[#4A3528] text-[#FCF9F5] flex items-center justify-center shrink-0">
                            <Calendar className="w-4 h-4" />
                          </div>
                          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
                            <h3 className="text-base sm:text-lg font-bold text-[#3E2F26]">
                              {formatDateWithWeekday(group.date)}
                            </h3>
                            {group.subtitle && (
                              <span className="text-sm font-medium text-amber-800/90">
                                {group.subtitle}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="text-xs font-medium text-[#7A6454] bg-white px-2.5 py-1 rounded-full border border-[#E6D7C8] shrink-0">
                          共 {group.slots.length} 個時段
                        </span>
                      </div>

                      {/* 該日期專屬說明 */}
                      {group.description && (
                        <div className="flex items-start gap-2 text-sm text-[#5C493C] leading-relaxed pl-0.5">
                          <Info className="w-4 h-4 text-amber-700/70 shrink-0 mt-0.5" />
                          <p className="whitespace-pre-line">{group.description}</p>
                        </div>
                      )}
                    </div>

                    {/* 該日期底下的時段列表 */}
                    <div className="divide-y divide-[#F0E6DC]">
                      {group.slots.map((slot) => {
                        const booked = slot.participants.length;
                        const status = getSlotStatus(booked, slot.capacity);
                        const progressPct = Math.min(100, Math.round((booked / slot.capacity) * 100));
                        const isFull = status.key === 'full';
                        const myBooking = slot.participants.find(
                          (p) => p.name.trim() === userName.trim()
                        );
                        const isBookedByMe = Boolean(myBooking);

                        return (
                          <div
                            key={slot.id}
                            className={`p-5 sm:p-6 transition-colors ${
                              isBookedByMe
                                ? 'bg-amber-50/40'
                                : isFull
                                  ? 'bg-[#FCF9F5]/60 opacity-90'
                                  : 'hover:bg-[#FCF9F5]/70'
                            }`}
                          >
                            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                              {/* 左側：時間、說明、進度條與已報名名單 */}
                              <div className="flex-1 space-y-3 min-w-0">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span className="inline-flex items-center gap-1.5 text-base sm:text-lg font-bold text-[#3E2F26]">
                                    <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                                    {slot.startTime} - {slot.endTime}
                                  </span>
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${status.badgeClass}`}
                                  >
                                    {status.label}
                                  </span>
                                  {isBookedByMe && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-800 text-[#FCF9F5] shadow-sm">
                                      <CheckCircle2 className="w-3 h-3" />
                                      你已報名
                                    </span>
                                  )}
                                </div>

                                {/* 名額進度條 */}
                                <div className="max-w-md space-y-1.5 pt-0.5">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="flex items-center gap-1.5 font-medium text-[#5C493C]">
                                      <Users className="w-3.5 h-3.5 text-[#A48B78]" />
                                      已報名 <strong className="text-[#3E2F26]">{booked}</strong> / {slot.capacity} 人
                                    </span>
                                    <span
                                      className={`font-medium ${
                                        isFull ? 'text-rose-600' : 'text-[#8B7361]'
                                      }`}
                                    >
                                      {isFull ? '名額已滿' : `剩餘 ${status.remaining} 名`}
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 bg-[#F2E9DF] rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-500 ${status.barClass}`}
                                      style={{ width: `${progressPct}%` }}
                                    />
                                  </div>
                                </div>

                                {/* 已報名名單標籤（每人不同莫蘭迪暖色系底色） */}
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                  <span className="text-xs font-medium text-[#8B7361] mr-1">
                                    已報名：
                                  </span>
                                  {slot.participants.length === 0 ? (
                                    <span className="text-xs text-[#A48B78] italic">
                                      目前尚無人報名
                                    </span>
                                  ) : (
                                    slot.participants.map((p) => {
                                      const isMe = p.name.trim() === userName.trim();
                                      const tagColorClass = getParticipantTagStyle(p.name);
                                      return (
                                        <span
                                          key={p.id}
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-xs font-medium transition-shadow ${tagColorClass} ${
                                            isMe ? 'ring-1 ring-[#4A3528]/30 shadow-sm' : ''
                                          }`}
                                          title={p.note ? `備註：${p.note}` : '點擊右側 × 可取消報名'}
                                        >
                                          <span>{p.name}{isMe ? ' (你)' : ''}</span>
                                          {!isBookingClosed && (
                                            <button
                                              type="button"
                                              onClick={() => requestRemoveParticipant(slot.id, p)}
                                              className="opacity-60 hover:opacity-100 hover:text-rose-600 transition-all p-0.5 rounded-full hover:bg-white/60"
                                              aria-label={`取消 ${p.name} 的報名`}
                                            >
                                              <X className="w-3 h-3" />
                                            </button>
                                          )}
                                        </span>
                                      );
                                    })
                                  )}
                                </div>
                              </div>

                              {/* 右側：報名／取消報名按鈕 */}
                              <div className="shrink-0 lg:w-36 flex lg:justify-end">
                                {isBookingClosed ? (
                                  <button
                                    type="button"
                                    disabled
                                    className="w-full lg:w-auto py-2.5 px-5 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 bg-[#F2E9DF] text-[#B09B8A] cursor-not-allowed border border-[#E6D7C8]"
                                  >
                                    <Lock className="w-4 h-4" />
                                    <span>{isBookedByMe ? '已鎖定' : '已截止'}</span>
                                  </button>
                                ) : isBookedByMe ? (
                                  <button
                                    type="button"
                                    onClick={() => requestRemoveParticipant(slot.id, myBooking)}
                                    className="w-full lg:w-auto py-2.5 px-5 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-all bg-rose-50/80 hover:bg-rose-100 text-rose-700 border border-rose-200/80"
                                  >
                                    <X className="w-4 h-4" />
                                    <span>取消報名</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isFull || hasReachedUserLimit}
                                    onClick={() => openBookingModal(slot)}
                                    className={`w-full lg:w-auto py-2.5 px-5 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-all ${
                                      isFull || hasReachedUserLimit
                                        ? 'bg-[#F2E9DF] text-[#B09B8A] cursor-not-allowed border border-[#E6D7C8]'
                                        : 'bg-[#4A3528] hover:bg-[#3A281E] active:scale-[0.99] text-[#FCF9F5] shadow-sm'
                                    }`}
                                  >
                                    {isFull ? (
                                      <>
                                        <AlertCircle className="w-4 h-4" />
                                        <span>已額滿</span>
                                      </>
                                    ) : hasReachedUserLimit ? (
                                      <>
                                        <AlertCircle className="w-4 h-4" />
                                        <span>已達上限</span>
                                      </>
                                    ) : (
                                      <>
                                        <UserPlus className="w-4 h-4" />
                                        <span>我要報名</span>
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== 管理員後台 ==================== */}
        {activeTab === 'admin' && (
          <div className="space-y-6">
            {/* 後台標題與全域操作按鈕 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">管理員後台</h2>
                <p className="text-sm text-slate-500 mt-1">
                  編輯活動資訊、管理預約時段與人數上限，所有變更皆會即時同步至雲端資料庫。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm transition-colors"
                >
                  <Download className="w-4 h-4 text-indigo-600" />
                  <span>匯出 CSV 名單</span>
                </button>
                <button
                  type="button"
                  onClick={requestResetData}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-white border border-slate-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200 shadow-sm transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>重設為範例資料</span>
                </button>
              </div>
            </div>

            {/* 1. 編輯活動標題與總說明 */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-indigo-600" />
                活動基本設定
              </h3>
              <form onSubmit={handleSaveEventInfo} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    活動標題
                  </label>
                  <input
                    type="text"
                    value={eventForm.eventTitle}
                    onChange={(e) =>
                      setEventForm((prev) => ({ ...prev, eventTitle: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                    placeholder="輸入活動標題"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    活動整體說明
                  </label>
                  <textarea
                    rows={3}
                    value={eventForm.eventDescription}
                    onChange={(e) =>
                      setEventForm((prev) => ({ ...prev, eventDescription: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm resize-y"
                    placeholder="輸入給參與者看的整體注意事項"
                  />
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        限制每人最多可選時段數
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        開啟後，參與者達上限時將無法再報名其他時段（取消報名後可重選）。
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEventForm((prev) => ({
                          ...prev,
                          limitEnabled: !prev.limitEnabled
                        }))
                      }
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        eventForm.limitEnabled
                          ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {eventForm.limitEnabled ? '已開啟限制' : '不限制（點擊開啟）'}
                    </button>
                  </div>
                  {eventForm.limitEnabled && (
                    <div className="flex items-center gap-2.5 pt-1">
                      <label className="text-sm text-slate-700 font-medium">
                        每人最多可選：
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={eventForm.maxSlotsPerUser}
                        onChange={(e) =>
                          setEventForm((prev) => ({
                            ...prev,
                            maxSlotsPerUser: e.target.value
                          }))
                        }
                        className="w-20 px-3 py-1.5 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm text-center font-semibold"
                      />
                      <span className="text-sm text-slate-600">個時段</span>
                    </div>
                  )}
                </div>

                {/* 鎖定編輯／截止報名時間 */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                        <Lock className="w-4 h-4 text-slate-600" />
                        鎖定編輯／報名
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        手動開啟後，前台將立即鎖定，參與者無法再新增或取消報名。
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEventForm((prev) => ({
                          ...prev,
                          isLocked: !prev.isLocked
                        }))
                      }
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        eventForm.isLocked
                          ? 'bg-rose-600 text-white border-rose-600 hover:bg-rose-700'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {eventForm.isLocked ? '已鎖定（點擊解除）' : '未鎖定（點擊鎖定）'}
                    </button>
                  </div>

                  <div className="border-t border-slate-200 pt-3 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          設定截止報名時間
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          到達指定時間後，系統會自動鎖定前台報名與取消功能。
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEventForm((prev) => ({
                            ...prev,
                            deadlineEnabled: !prev.deadlineEnabled
                          }))
                        }
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                          eventForm.deadlineEnabled
                            ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                            : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {eventForm.deadlineEnabled ? '已開啟截止時間' : '未設定（點擊設定）'}
                      </button>
                    </div>

                    {eventForm.deadlineEnabled && (
                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <label className="text-sm text-slate-700 font-medium">
                          截止時間：
                        </label>
                        <input
                          type="datetime-local"
                          value={eventForm.deadline}
                          onChange={(e) =>
                            setEventForm((prev) => ({
                              ...prev,
                              deadline: e.target.value
                            }))
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                        />
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>儲存活動設定</span>
                  </button>
                </div>
              </form>
            </section>

            {/* 1.5 日期小標題與說明設定 */}
            {uniqueDates.length > 0 && (
              <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <h3 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-indigo-600" />
                  日期小標題與說明設定
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  為每個日期加上簡短的小標題與詳細說明（例如：地點、注意事項），會統一顯示在前台該日期卡片的標頭中。
                </p>
                <form onSubmit={handleSaveDateSubtitles} className="space-y-4">
                  {uniqueDates.map((dateStr) => (
                    <div
                      key={dateStr}
                      className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                        <label className="sm:w-36 text-sm font-semibold text-slate-700 shrink-0">
                          {formatDateWithWeekday(dateStr)}
                        </label>
                        <input
                          type="text"
                          value={subtitleInputs[dateStr] || ''}
                          onChange={(e) =>
                            setSubtitleInputs((prev) => ({
                              ...prev,
                              [dateStr]: e.target.value
                            }))
                          }
                          placeholder="輸入此日期的小標題（選填）"
                          className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={descriptionInputs[dateStr] || ''}
                        onChange={(e) =>
                          setDescriptionInputs((prev) => ({
                            ...prev,
                            [dateStr]: e.target.value
                          }))
                        }
                        placeholder="輸入此日期的詳細說明，例如：地點、攜帶物品或注意事項（選填）"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm resize-y"
                      />
                    </div>
                  ))}
                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>儲存日期小標題與說明</span>
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* 2. 時段與名額管理列表 */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-indigo-600" />
                    時段與名額管理 ({sortedSlots.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    可分批新增、編輯、刪除時段，或直接移除特定報名者。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreateSlotModal}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>新增時段</span>
                </button>
              </div>

              {sortedSlots.length === 0 ? (
                <div className="border border-dashed border-slate-300 rounded-xl p-10 text-center text-slate-500 text-sm">
                  目前還沒有任何時段，請點擊右上角「新增時段」建立。
                </div>
              ) : (
                <div className="space-y-4">
                  {sortedSlots.map((slot) => {
                    const booked = slot.participants.length;
                    const status = getSlotStatus(booked, slot.capacity);

                    return (
                      <div
                        key={slot.id}
                        className="border border-slate-200 rounded-xl p-4 sm:p-5 bg-slate-50/50 space-y-4"
                      >
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-900">
                                {formatDateWithWeekday(slot.date)} {slot.startTime} - {slot.endTime}
                              </span>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${status.badgeClass}`}
                              >
                                {status.label} ({booked}/{slot.capacity})
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditSlotModal(slot)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>編輯</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteSlot(slot)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>刪除</span>
                            </button>
                          </div>
                        </div>

                        {/* 該時段報名者明細表（僅顯示姓名、備註與報名時間，不含 Email） */}
                        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
                          <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                            報名者名單（{booked} 人）
                          </div>
                          {slot.participants.length === 0 ? (
                            <div className="px-3.5 py-3 text-xs text-slate-400">
                              此時段尚無人報名
                            </div>
                          ) : (
                            <ul className="divide-y divide-slate-100">
                              {slot.participants.map((p) => (
                                <li
                                  key={p.id}
                                  className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                                >
                                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                    <span className="font-semibold text-slate-900">{p.name}</span>
                                    {p.note && (
                                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                        <MessageSquare className="w-3 h-3" />
                                        {p.note}
                                      </span>
                                    )}
                                    {p.createdAt && (
                                      <span className="text-[11px] text-slate-400">
                                        {p.createdAt}
                                      </span>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => requestRemoveParticipant(slot.id, p)}
                                    className="self-end sm:self-auto text-xs font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg transition-colors"
                                  >
                                    移除報名者
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* ==================== 報名確認彈窗（直接使用目前暱稱，無需重填姓名） ==================== */}
      {bookingSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3E2F26]/45 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E8DCD0] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-[#F0E6DC] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#3E2F26]">確認預約時段</h3>
              <button
                type="button"
                onClick={() => setBookingSlot(null)}
                className="text-[#A48B78] hover:text-[#3E2F26] p-1 rounded-lg hover:bg-[#F5EDE4] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBookingSubmit} className="p-6 space-y-4">
              {/* 顯示所選時段資訊 */}
              <div className="bg-[#FAF5EE] border border-[#EDE1D5] rounded-xl p-3.5 text-sm space-y-1">
                <div className="font-bold text-[#3E2F26]">
                  {formatDateWithWeekday(bookingSlot.date)} {bookingSlot.startTime} - {bookingSlot.endTime}
                </div>
                <div className="text-amber-800 text-xs font-medium">
                  剩餘名額：{bookingSlot.capacity - bookingSlot.participants.length} 名
                </div>
              </div>

              {/* 顯示即將報名的身分 */}
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200/70 text-sm text-[#5C493C]">
                <User className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  將以「<strong className="text-[#3E2F26]">{userName}</strong>」身分報名此時段
                </span>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#4A3528] mb-1">
                  備註或想討論的事項 <span className="text-[#9C8675] font-normal">(選填)</span>
                </label>
                <textarea
                  rows={2}
                  autoFocus
                  value={bookingNote}
                  onChange={(e) => setBookingNote(e.target.value)}
                  placeholder="有什麼需要主辦人事先知道的嗎？"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD1C4] bg-[#FCF9F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700/20 focus:border-amber-700 text-sm resize-none transition-colors"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingSlot(null)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#6D5A4C] hover:bg-[#F5EDE4] transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#4A3528] hover:bg-[#3A281E] text-[#FCF9F5] shadow-sm transition-colors"
                >
                  確認報名
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== 後台分批新增時段彈窗（預設整點，可自由調整分鐘） ==================== */}
      {batchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">分批新增預約時段</h3>
              <button
                type="button"
                onClick={() => setBatchModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBatchSlots} className="p-6 space-y-4 overflow-y-auto">
              <p className="text-xs text-slate-500">
                預設為整點開始與整點結束，你也可以直接點時間框自由選擇分鐘數與時長。
              </p>

              {batchError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                  {batchError}
                </div>
              )}

              <div className="space-y-3">
                {batchRows.map((row, idx) => (
                  <div
                    key={row.key}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end p-3.5 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        日期 #{idx + 1}
                      </label>
                      <input
                        type="date"
                        value={row.date}
                        onChange={(e) => handleUpdateBatchRow(row.key, 'date', e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        開始時間
                      </label>
                      <input
                        type="time"
                        value={row.startTime}
                        onChange={(e) => handleUpdateBatchRow(row.key, 'startTime', e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        結束時間
                      </label>
                      <input
                        type="time"
                        value={row.endTime}
                        onChange={(e) => handleUpdateBatchRow(row.key, 'endTime', e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        人數上限
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={row.capacity}
                        onChange={(e) => handleUpdateBatchRow(row.key, 'capacity', e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm text-center"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        disabled={batchRows.length === 1}
                        onClick={() => handleRemoveBatchRow(row.key)}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-30 transition-colors"
                        title="移除此列"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddBatchRow}
                className="w-full py-2.5 rounded-xl border border-dashed border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>再加一個時段</span>
              </button>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBatchModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors"
                >
                  批次新增 ({batchRows.length} 筆)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== 後台單筆編輯時段彈窗 ==================== */}
      {slotModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">編輯時段</h3>
              <button
                type="button"
                onClick={() => setSlotModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSlot} className="p-6 space-y-4">
              {slotFormError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                  {slotFormError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">日期</label>
                <input
                  type="date"
                  value={slotForm.date}
                  onChange={(e) => setSlotForm((prev) => ({ ...prev, date: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">開始時間</label>
                  <input
                    type="time"
                    value={slotForm.startTime}
                    onChange={(e) =>
                      setSlotForm((prev) => ({ ...prev, startTime: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">結束時間</label>
                  <input
                    type="time"
                    value={slotForm.endTime}
                    onChange={(e) =>
                      setSlotForm((prev) => ({ ...prev, endTime: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">人數上限</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={slotForm.capacity}
                  onChange={(e) =>
                    setSlotForm((prev) => ({ ...prev, capacity: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSlotModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors"
                >
                  儲存變更
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== 自訂確認對話框 ==================== */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-sm p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">{confirmDialog.title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{confirmDialog.description}</p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
              >
                取消
              </button>
              <button
                type="submit"
                onClick={confirmDialog.onConfirm}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition-colors"
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 通知 Toast ==================== */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50">
          <div
            className={`flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
              toast.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-[#4A3528] text-[#FCF9F5] border-[#3A281E]'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
