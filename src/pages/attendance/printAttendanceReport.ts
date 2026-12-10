import type { DeviceScan } from "@/api/attendance.ts";
import cirrusLogo from "@/assets/cirrus-group-logo.png";

type ReportInput = { paymentMonth: string; employeeName: string; department?: string | null; scans: DeviceScan[]; updatedAt: number; thai: boolean };

export function shiftReportMonth(month: string, offset: number): string {
  const [year, number] = month.split("-").map(Number);
  const absolute = year * 12 + number - 1 + offset;
  return `${String(Math.floor(absolute / 12)).padStart(4, "0")}-${String((absolute % 12) + 1).padStart(2, "0")}`;
}

export function attendancePayPeriod(paymentMonth: string) {
  return { from: `${shiftReportMonth(paymentMonth, -2)}-26`, to: `${shiftReportMonth(paymentMonth, -1)}-25`, payDate: `${paymentMonth}-05` };
}

export function printAttendanceReport({ paymentMonth, employeeName, department, scans, updatedAt, thai }: ReportInput): boolean {
  const { from, to, payDate } = attendancePayPeriod(paymentMonth);
  const report = window.open("", "_blank");
  if (!report) return false;

  const doc = report.document;
  doc.title = "Attendance report";
  const style = doc.createElement("style");
  style.textContent = `@page{size:A4;margin:10mm;@bottom-right{content:counter(page) " / " counter(pages);font-family:Arial,sans-serif;font-size:8pt;color:#475569}}*{box-sizing:border-box}body{font-family:Tahoma,Arial,sans-serif;color:#0b1e36;font-size:9pt;line-height:1.2;margin:0}h1{font-size:16pt;margin:0 0 2px}p{margin:2px 0}header{border-bottom:2px solid #0f766e;padding-bottom:5px;margin-bottom:6px}.eyebrow{font-size:8pt;letter-spacing:.08em;color:#0f766e;font-weight:bold}.meta{display:flex;flex-wrap:wrap;gap:3px 16px;margin:6px 0 7px;color:#334155}table{width:100%;border-collapse:collapse;font-size:8pt;line-height:1.15}thead{display:table-header-group}tr{break-inside:avoid}th,td{text-align:left;padding:2px 5px;border-bottom:1px solid #dbe3eb;vertical-align:top}th{background:#eef5f5;color:#12323b;font-weight:bold}td.time{font-variant-numeric:tabular-nums;white-space:nowrap}.foot{margin-top:6px;font-size:7.5pt;line-height:1.25;color:#475569}.acknowledgement{break-inside:avoid;margin-top:10px;font-size:9pt}.signature{display:flex;flex-wrap:wrap;gap:12px 28px;margin-top:18px}.signature-line{display:inline-block;border-bottom:1px solid #475569;width:150px;height:13px;vertical-align:bottom}.date-line{width:100px}@media screen{body{max-width:210mm;margin:24px auto;padding:10mm;border:1px solid #dbe3eb}}`;
  doc.head.appendChild(style);
  const logoStyle = doc.createElement("style");
  logoStyle.textContent = "header{display:flex;align-items:center;justify-content:space-between;gap:12px}.report-logo{position:relative;flex:none;width:150px;height:44px;overflow:hidden}.report-logo img{position:absolute;width:210px;height:210px;max-width:none;left:50%;top:50%;transform:translate(-50%,-50%)}";
  doc.head.appendChild(logoStyle);
  const el = <K extends keyof HTMLElementTagNameMap>(parent: Node, tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    parent.appendChild(node);
    return node;
  };
  const header = el(doc.body, "header");
  const heading = el(header, "div");
  el(heading, "p", "CIRRUS HR", "eyebrow");
  el(heading, "h1", thai ? "รายงานการลงเวลา" : "Attendance report");
  el(heading, "p", thai ? "สแกนเข้าแรกและออกล่าสุดที่ระบบนับ · เวลาไทย" : "First counted clock-in and last counted clock-out · Bangkok time");
  const logo = el(el(header, "div", undefined, "report-logo"), "img");
  logo.alt = "Cirrus Group";
  const logoReady = new Promise<void>((resolve) => { logo.onload = () => resolve(); logo.onerror = () => { logo.hidden = true; resolve(); }; });
  logo.src = cirrusLogo;
  const metadata = el(doc.body, "div", undefined, "meta");
  el(metadata, "span", `${thai ? "พนักงาน" : "Employee"}: ${employeeName || (thai ? "ไม่ระบุชื่อ" : "Name not on file")}`);
  el(metadata, "span", `${thai ? "แผนก" : "Department"}: ${department?.trim() || "—"}`);
  el(metadata, "span", `${thai ? "รอบลงเวลา" : "Attendance period"}: ${from} – ${to}`);
  el(metadata, "span", `${thai ? "วันจ่ายตามรอบ" : "Scheduled pay date"}: ${payDate}`);
  const stamp = new Intl.DateTimeFormat(thai ? "th-TH-u-ca-gregory" : "en-GB", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" });
  el(metadata, "span", `${thai ? "ข้อมูลอัปเดตล่าสุด" : "Data updated"}: ${stamp.format(updatedAt)}`);
  el(metadata, "span", `${thai ? "ออกรายงาน" : "Generated"}: ${stamp.format(new Date())}`);

  const table = el(doc.body, "table");
  const headerRow = el(el(table, "thead"), "tr");
  for (const label of thai ? ["วันที่", "วัน", "เข้าแรก", "ออกล่าสุด"] : ["Date", "Day", "First in", "Last out"]) el(headerRow, "th", label);
  const body = el(table, "tbody");
  const weekdays = new Intl.DateTimeFormat(thai ? "th-TH" : "en-GB", { timeZone: "UTC", weekday: "short" });
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false });
  const groups = new Map<string, DeviceScan[]>();
  for (const scan of scans) groups.set(scan.workDate, [...(groups.get(scan.workDate) ?? []), scan]);
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (cursor <= end) {
    const date = cursor.toISOString().slice(0, 10);
    const dayScans = groups.get(date) ?? [];
    const counted = dayScans.filter((scan) => scan.counted).sort((a, b) => Date.parse(a.scannedAt) - Date.parse(b.scannedAt));
    const firstIn = counted.find((scan) => scan.windowCode === "morning_in");
    const lastOut = counted.filter((scan) => scan.windowCode === "leave").at(-1);
    const scanTime = (scan?: DeviceScan) => scan && Number.isFinite(Date.parse(scan.scannedAt)) ? time.format(new Date(scan.scannedAt)) : "—";
    const row = el(body, "tr");
    el(row, "td", date, "time");
    el(row, "td", weekdays.format(cursor));
    el(row, "td", scanTime(firstIn), "time");
    el(row, "td", scanTime(lastOut), "time");
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  el(doc.body, "p", thai ? "รายงานแสดงทุกวันในรอบลงเวลาและสแกนทุกช่องทาง ไม่ขึ้นกับตัวกรองบนหน้าจอ วันจ่ายเป็นวันที่ตามรอบ ไม่ใช่การยืนยันการจ่ายเงินจริง การไม่พบสแกนไม่ได้หมายถึงขาดงาน" : "Includes every day in the attendance period and all scan sources, regardless of screen filters. The scheduled pay date does not confirm payment. No scan does not mean absence.", "foot");
  const acknowledgement = el(doc.body, "section", undefined, "acknowledgement");
  el(acknowledgement, "p", thai ? "ข้าพเจ้ารับทราบข้อมูลการลงเวลาตามรายงานฉบับนี้" : "I acknowledge receipt of this attendance record.");
  const signature = el(acknowledgement, "div", undefined, "signature");
  const signedBy = el(signature, "span", thai ? "ลงชื่อพนักงาน  " : "Employee signature  ");
  el(signedBy, "span", undefined, "signature-line");
  const signedDate = el(signature, "span", thai ? "วันที่  " : "Date  ");
  el(signedDate, "span", undefined, "signature-line date-line");
  void Promise.all([doc.fonts.ready.catch(() => undefined), logoReady]).then(() => { report.focus(); report.print(); });
  return true;
}
