export const sexLabels = {
  unknown: "未知",
  male: "男孩",
  female: "女孩",
} as const;

export const statusLabels = {
  normal: "正常",
  watch: "观察中",
  sick: "生病",
  recovering: "恢复中",
  other: "其他",
} as const;

export const statusTones = {
  normal: "green",
  watch: "amber",
  sick: "red",
  recovering: "blue",
  other: "slate",
} as const;

export const preferenceLabels = {
  love: "超爱",
  like: "喜欢",
  neutral: "普通",
  dislike: "不喜欢",
  refuse: "拒吃",
  unknown: "未知",
} as const;

export const healthEventLabels = {
  vomit: "呕吐",
  soft_stool: "软便",
  diarrhea: "腹泻",
  appetite_loss: "食欲下降",
  medicine: "用药",
  vet_visit: "就医",
  vaccine: "疫苗",
  deworming: "驱虫",
  weight: "体重",
  cough: "咳嗽",
  skin: "皮肤",
  other: "其他",
} as const;

export const severityLabels = {
  low: "轻微",
  medium: "中等",
  high: "严重",
} as const;

export const severityTones = {
  low: "slate",
  medium: "amber",
  high: "red",
} as const;
