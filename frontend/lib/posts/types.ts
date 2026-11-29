export interface Comment {
  id: string;
  userName: string;
  userAvatar?: string;
  content: string;
  createdAt: string;
}

export interface Post {
  authorType?: "official" | "creator";
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  isVerified?: boolean;
  content: string;
  images: string[];
  likes: number;
  isLiked?: boolean;
  isSaved?: boolean;
  comments: Comment[];
  createdAt: string;
}


export function formatPostDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  const parts = new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value ?? "";
  return `${part("year")}/${part("month")}/${part("day")} ${part("hour")}:${part("minute")}`;
}
