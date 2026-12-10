import { useState } from "react";
import { AlertTriangle, CalendarDays, Check, FileDown, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog.tsx";
import { EmployeeCombobox } from "@/components/shared/EmployeeCombobox.tsx";
import { useDeviceScans } from "@/api/attendance.ts";
import type { TeamMember } from "@/api/team-members.ts";
import { MonthPicker } from "./MonthPicker.tsx";
import { attendancePayPeriod, printAttendanceReport, shiftReportMonth } from "./printAttendanceReport.ts";

export function AttendanceReportDialog({ members, membersLoading, membersError, retryMembers, canChooseEmployee, currentUserId, initialEmployeeId, initialPaymentMonth, thai }: {
  members: TeamMember[] | undefined; membersLoading: boolean; membersError: boolean; retryMembers: () => void;
  canChooseEmployee: boolean; currentUserId?: string; initialEmployeeId: string; initialPaymentMonth: string; thai: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [employeeId, setEmployeeId] = useState("");
  const [paymentMonth, setPaymentMonth] = useState(initialPaymentMonth);
  const employee = members?.find((member) => member.id === employeeId);
  const userId = canChooseEmployee ? (employee?.userId ?? employee?.id ?? "") : (currentUserId ?? "");
  const period = attendancePayPeriod(paymentMonth);
  const dateFormat = new Intl.DateTimeFormat(thai ? "th-TH-u-ca-gregory" : "en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
  const displayDate = (date: string) => dateFormat.format(new Date(`${date}T00:00:00Z`));
  const bangkokDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const datePart = (type: "year" | "month" | "day") => bangkokDate.find((part) => part.type === type)?.value ?? "";
  const today = `${datePart("year")}-${datePart("month")}-${datePart("day")}`;
  const futurePeriod = period.from > today;
  const currentPaymentMonth = shiftReportMonth(today.slice(0, 7), Number(datePart("day")) >= 26 ? 2 : 1);
  const scans = useDeviceScans(userId, period.from, period.to, open && step === 2 && !!employee && !!userId);
  const canContinue = !!employee && !!userId && !membersLoading && !membersError;

  return <Dialog open={open} onOpenChange={(next) => { if (next) { setStep(1); setEmployeeId(initialEmployeeId); setPaymentMonth(initialPaymentMonth); } setOpen(next); }}>
    <DialogTrigger asChild><Button type="button" className="h-11 gap-2 px-4 text-sm shadow-sm motion-reduce:transition-none motion-reduce:active:scale-100"><FileDown className="size-4" aria-hidden="true" />{thai ? "รายงาน PDF" : "PDF report"}</Button></DialogTrigger>
    <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
      <DialogHeader className="border-b border-border bg-muted/20 px-5 py-5 pr-12 sm:px-6 sm:pr-12"><div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><FileDown className="size-5" aria-hidden="true" /></span><div className="space-y-1"><DialogTitle className="text-lg">{thai ? "รายงานลงเวลาตามรอบเงินเดือน" : "Attendance pay-period report"}</DialogTitle><DialogDescription>{thai ? "เตรียมรายงานสำหรับพิมพ์หรือบันทึก PDF" : "Prepare a report to print or save as PDF."}</DialogDescription></div></div></DialogHeader>
      <div className="min-h-0 overflow-y-auto px-5 py-5 sm:px-6">
      <ol aria-label={thai ? "ขั้นตอนรายงาน" : "Report steps"} className="mb-6 flex items-center gap-2 text-xs font-medium"><li aria-current={step === 1 ? "step" : undefined} className={`flex items-center gap-2 ${step === 1 ? "text-primary" : "text-muted-foreground"}`}><span className={`flex size-7 items-center justify-center rounded-full ${step === 1 ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"}`}>{step === 2 ? <Check className="size-4" aria-hidden="true" /> : "1"}</span>{thai ? "พนักงาน" : "Employee"}</li><li aria-hidden="true" className="h-px flex-1 bg-border" /><li aria-current={step === 2 ? "step" : undefined} className={`flex items-center gap-2 ${step === 2 ? "text-primary" : "text-muted-foreground"}`}><span className={`flex size-7 items-center justify-center rounded-full ${step === 2 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>2</span>{thai ? "รอบลงเวลา" : "Pay period"}</li></ol>
      {step === 1 ? <div className="space-y-3">
        {membersLoading ? <p role="status" className="text-sm text-muted-foreground">{thai ? "กำลังโหลดรายชื่อพนักงาน..." : "Loading employees..."}</p> : membersError ? <div role="alert" className="text-sm text-destructive">{thai ? "โหลดรายชื่อพนักงานไม่สำเร็จ" : "Could not load employees."} <Button type="button" variant="ghost" size="sm" onClick={retryMembers}>{thai ? "ลองอีกครั้ง" : "Retry"}</Button></div> : canChooseEmployee ? <><p className="text-sm font-medium">{thai ? "พนักงาน" : "Employee"}</p><EmployeeCombobox members={members} value={employeeId} onChange={setEmployeeId} placeholder={thai ? "เลือกพนักงาน" : "Choose an employee"} /></> : <p className="rounded-lg border bg-muted/20 p-4 text-sm">{employee?.name || (thai ? "ไม่พบโปรไฟล์พนักงานที่เชื่อมกับบัญชี" : "No employee profile linked to this account.")}</p>}
        <p className="text-xs text-muted-foreground">{thai ? "รายงานหนึ่งฉบับต่อพนักงานหนึ่งคน" : "One report per employee."}</p>
      </div> : <div className="space-y-4">
        <div><label htmlFor="report-payment-month" className="mb-1.5 block text-sm font-medium">{thai ? "เดือนที่จ่ายเงินเดือน" : "Salary payment month"}</label><MonthPicker id="report-payment-month" value={paymentMonth} onChange={setPaymentMonth} lang={thai ? "th" : "en"} minYear={2} /><p className="mt-2 text-xs text-muted-foreground">{thai ? "เดือนจ่ายกำหนดรอบลงเวลาในรายงาน ตรวจสอบช่วงวันที่ด้านล่างก่อนพิมพ์" : "The payment month determines the report period. Check the dates below before printing."}</p></div>
        <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-4 text-sm"><div className="flex items-center gap-2 font-medium"><UserRound className="size-4 text-primary" aria-hidden="true" />{employee?.name || (thai ? "ไม่ระบุชื่อ" : "Name not on file")}</div><div className="mt-3 flex items-start gap-2 border-t border-primary/10 pt-3"><CalendarDays className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" /><div><p className="text-xs text-muted-foreground">{thai ? "วันจ่ายตามรอบ" : "Scheduled pay date"}</p><p className="mt-1 font-semibold">{displayDate(period.payDate)}</p><p className="mt-2 text-xs text-muted-foreground">{thai ? "ข้อมูลลงเวลาในรายงาน" : "Attendance included in this report"}</p><p className="mt-1 font-semibold">{displayDate(period.from)} – {displayDate(period.to)}</p><p className="mt-2 text-xs text-muted-foreground">{thai ? "ตัดรอบวันที่ 25 และจ่ายวันที่ 5 ของเดือนถัดไป" : "The period closes on the 25th; the scheduled pay date is the 5th of the following month."}</p></div></div></div>
        {futurePeriod && <div role="status" className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><div><p className="font-semibold">{thai ? "รอบลงเวลานี้ยังมาไม่ถึง" : "This attendance period is in the future"}</p><p className="mt-1">{thai ? "ตรวจสอบเดือนและปีที่เลือก หากต้องการข้อมูลปัจจุบัน ให้เลือกรอบปัจจุบัน" : "Check the selected month and year, or switch to the current attendance period."}</p><Button type="button" variant="outline" size="sm" className="mt-2 border-amber-400 bg-white text-amber-950 hover:bg-amber-100" onClick={() => setPaymentMonth(currentPaymentMonth)}>{thai ? "เลือกรอบปัจจุบัน" : "Use current period"}</Button></div></div>}
        {scans.isError ? <div role="alert" className="text-sm text-destructive">{thai ? "โหลดข้อมูลรอบนี้ไม่สำเร็จ" : "Could not load scans for this period."} <Button type="button" variant="ghost" size="sm" onClick={() => void scans.refetch()}>{thai ? "ลองอีกครั้ง" : "Retry"}</Button></div> : scans.isFetching || !scans.data ? <p role="status" className="text-sm text-muted-foreground">{thai ? "กำลังโหลดข้อมูลรอบลงเวลา..." : "Loading attendance period..."}</p> : <><p role="status" className="text-sm font-medium">{scans.data.length ? (thai ? `พบ ${scans.data.length} รายการสแกนในรอบนี้` : `${scans.data.length} scans found in this period`) : (thai ? "ไม่พบสแกนในรอบนี้ ตรวจสอบเดือนที่จ่ายหรือพนักงานที่เลือก" : "No scans found for this period. Check the payment month or selected employee.")}</p><p className="text-xs text-muted-foreground">{thai ? "รวมทุกวันและทุกช่องทาง ไม่อิงตัวกรองบนหน้าจอ" : "Includes all days and scan sources, regardless of screen filters."}</p></>}
      </div>}
      </div>
      <DialogFooter className="border-t bg-muted/10 px-5 py-4 sm:px-6">{step === 1 ? <><Button type="button" variant="ghost" onClick={() => setOpen(false)}>{thai ? "ยกเลิก" : "Cancel"}</Button><Button type="button" disabled={!canContinue} onClick={() => setStep(2)}>{thai ? "ถัดไป" : "Next"}</Button></> : <><Button type="button" variant="outline" onClick={() => setStep(1)}>{thai ? "ย้อนกลับ" : "Back"}</Button><Button type="button" disabled={!canContinue || !scans.data || scans.isFetching || scans.isError} onClick={() => { if (scans.data && employee && !printAttendanceReport({ paymentMonth, employeeName: employee.name ?? "", department: employee.department, scans: scans.data, updatedAt: scans.dataUpdatedAt, thai })) toast.error(thai ? "ไม่สามารถเปิดรายงานได้ กรุณาอนุญาตป๊อปอัปแล้วลองอีกครั้ง" : "Could not open the report. Allow pop-ups and try again."); }}>{thai ? "พิมพ์ / บันทึก PDF" : "Print / Save PDF"}</Button></>}</DialogFooter>
    </DialogContent>
  </Dialog>;
}
