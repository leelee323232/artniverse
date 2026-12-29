// 公開方案與創作者後台使用相同欄位；日後可直接改用 API 回傳資料。
export type SuperSubscriptionPlan = {
  enabled: boolean;
  price: number;
  benefits: string[];
};

// 僅供前端預覽，不代表此創作者實際開通的方案。
export const MOCK_SUPER_SUBSCRIPTION_PLAN: SuperSubscriptionPlan = {
  enabled: true,
  price: 99,
  benefits: ["每月獨家桌布", "新品搶先看", "專屬折扣碼", "創作幕後分享"],
};
