const types: Record<string, [string, string]> = {
  sick: ["ลาป่วย", "Sick leave"], annual: ["ลาพักร้อน", "Annual leave"], unpaid: ["ลาไม่รับค่าจ้าง", "Unpaid leave"],
  maternity: ["ลาคลอด", "Maternity leave"], paternity: ["ลาเพื่อดูแลบุตร", "Paternity leave"],
  emergency: ["ลาฉุกเฉิน", "Emergency leave"], other: ["ลาอื่น ๆ", "Other leave"], personal: ["ลากิจ", "Personal leave"],
};

export function leaveTypeLabel(type: string, thai: boolean) {
  return types[type.toLowerCase()]?.[thai ? 0 : 1] ?? type;
}

export function leaveDuration(days: string | null | undefined, thai: boolean) {
  if (days == null || String(days).trim() === "") return thai ? "ไม่ระบุจำนวนวัน" : "Duration not provided";
  const dayCount = Number(days);
  if (!Number.isFinite(dayCount) || dayCount < 0) return thai ? "ไม่ระบุจำนวนวัน" : "Duration not provided";
  const hours = Number((dayCount * 8).toFixed(2));
  return `${hours.toLocaleString(thai ? "th-TH" : "en-US", { maximumFractionDigits: 2 })} ${thai ? "ชั่วโมง" : hours === 1 ? "hour" : "hours"}`;
}

export function leaveReason(reason: string | null, thai: boolean) {
  const original = reason?.trim() ?? "";
  const marker = original.match(/^\[half-day (morning|afternoon)\]/i);
  const detail = marker ? original.slice(marker[0].length).trim() : original;
  const session = marker ? (marker[1].toLowerCase() === "morning" ? (thai ? "ครึ่งวันเช้า" : "Morning half-day") : (thai ? "ครึ่งวันบ่าย" : "Afternoon half-day")) : null;
  return { detail, session };
}
