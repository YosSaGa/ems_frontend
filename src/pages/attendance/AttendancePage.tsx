import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays, ChevronRight, ClipboardCheck, Clock4, Fingerprint, Smartphone, X } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { EmployeeCombobox } from "@/components/shared/EmployeeCombobox.tsx";
import { RefreshStatus } from "@/components/shared/RefreshStatus.tsx";
import { ApiError } from "@/api/client.ts";
import { useAttendanceTeamMembers, useMyTeamMember } from "@/api/team-members.ts";
import { useDeviceScans } from "@/api/attendance.ts";
import type { DeviceScan } from "@/api/attendance.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { AttendanceReportDialog } from "./AttendanceReportDialog.tsx";
import { MonthPicker } from "./MonthPicker.tsx";
import { attendancePayPeriod, shiftReportMonth } from "./printAttendanceReport.ts";

function paymentMonthForCalendar(month: string) {
  return month >= "9999-12" ? "9999-12" : month < "0001-12" ? "0002-01" : shiftReportMonth(month, 1);
}

function ScanHistory({ userId, from, to, employeeName }: { userId: string; from: string; to: string; employeeName?: string }) {
  const [page, setPage] = useState(1);
  const [dayFilter, setDayFilter] = useState<"all" | "uncounted" | "incomplete">("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | "app" | "fingerprint">("all");
  const [detailDate, setDetailDate] = useState<string | null>(null);
  const th = false;
  const { data, isLoading, isError: refreshError, error, refetch, dataUpdatedAt, isFetching } = useDeviceScans(userId, from, to, true);
  const accessDenied = error instanceof ApiError && [401, 403].includes(error.statusCode);
  const isError = refreshError && (!data || accessDenied);
  const timeFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false });
  const scanTime = (value?: string) => { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : timeFormat.format(date); };
  const groups = new Map<string, DeviceScan[]>();
  for (const scan of data ?? []) {
    const list = groups.get(scan.workDate) ?? [];
    list.push(scan);
    groups.set(scan.workDate, list);
  }
  const days = [...groups.entries()].sort(([a], [b]) => b.localeCompare(a));
  const uncountedDaysCount = days.filter(([, scans]) => scans.some((scan) => !scan.counted)).length;
  const incompleteDaysCount = days.filter(
    ([, scans]) =>
      !scans.some((scan) => scan.counted && scan.windowCode === "morning_in") ||
      !scans.some((scan) => scan.counted && scan.windowCode === "leave"),
  ).length;
  const matches = days.filter(([, scans]) => {
    if (dayFilter === "uncounted") return scans.some((scan) => !scan.counted);
    if (dayFilter === "incomplete") return !scans.some((scan) => scan.counted && scan.windowCode === "morning_in") || !scans.some((scan) => scan.counted && scan.windowCode === "leave");
    return true;
  });
  const pageCount = Math.max(1, Math.ceil(matches.length / 10));
  const currentPage = Math.min(page, pageCount);
  const pagedMatches = matches.slice((currentPage - 1) * 10, currentPage * 10);
  const detailEntry = detailDate ? matches.find(([d]) => d === detailDate) ?? days.find(([d]) => d === detailDate) ?? null : null;
  const openDetails = (date: string) => {
    setSourceFilter("all");
    setDetailDate(date);
  };
  const reason = (value: string | null) => {
    if (value === "duplicate_in_window") return th ? "สแกนซ้ำในช่วงเวลาเดียวกัน" : "Duplicate scan in the same time window";
    if (value === "outside_window") return th ? "นอกช่วงเวลาลงเวลา" : "Outside the attendance window";
    return value?.replaceAll("_", " ") ?? "—";
  };
  const windowLabel = (value: string | null) => {
    const labels: Record<string, [string, string]> = {
      morning_in: ["เข้างาน", "Clock in"],
      lunch_out: ["ออกพักกลางวัน", "Lunch out"],
      afternoon_in: ["กลับจากพัก", "Return from lunch"],
      leave: ["ลงเวลาออกงาน", "Clock out"],
    };
    return value && labels[value] ? labels[value][th ? 0 : 1] : value?.replaceAll("_", " ") ?? "—";
  };
  return (
    <section className="overflow-hidden rounded-2xl border border-border/90 bg-card shadow-sm" aria-labelledby="scan-history-title">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 px-5 py-5 sm:px-6">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><CalendarDays className="size-5" aria-hidden="true" /></span>
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">{employeeName || (th ? "พนักงานที่เลือก" : "Selected employee")}</p>
            <h2 id="scan-history-title" className="text-lg font-semibold tracking-tight">{th ? "ประวัติการลงเวลา" : "Attendance history"}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{from} – {to} · {th ? "เข้าแรกและออกล่าสุดที่ระบบนับ · เวลาไทย" : "First counted in and last counted out · Bangkok time"}</p>
          </div>
        </div>
        {data && !accessDenied && <RefreshStatus updatedAt={dataUpdatedAt} isFetching={isFetching} failed={refreshError} onRefresh={() => void refetch({ cancelRefetch: false })} />}
      </div>
      {!isError && (
        <div className="border-b border-border/70 bg-muted/20 px-5 py-4 sm:px-6 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                { key: "all", label: th ? "วันที่มีสแกน" : "Days with scans", value: days.length, icon: CalendarDays, tone: "text-primary bg-primary/10" },
                { key: "uncounted", label: th ? "มีสแกนที่ไม่นับ" : "With uncounted scans", value: uncountedDaysCount, icon: ClipboardCheck, tone: "text-status-warning bg-status-warning/10" },
                { key: "incomplete", label: th ? "เข้า หรือ ออกไม่ครบ" : "Missing in or out", value: incompleteDaysCount, icon: Clock4, tone: "text-status-warning bg-status-warning/10" },
              ] as const
            ).map(({ key, label, value, icon: Icon, tone }) => {
              const pressed = dayFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={isLoading}
                  aria-pressed={pressed}
                  onClick={() => {
                    setDayFilter((current) => (key === "all" ? "all" : current === key ? "all" : key));
                    setPage(1);
                  }}
                  className={`flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-card p-4 text-left transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 ${pressed ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "border-border/80 hover:border-primary/50 hover:bg-muted/40"}`}
                >
                  <span>
                    <span className="block text-sm font-medium text-muted-foreground">{label}</span>
                    <span className="mt-2 block text-3xl font-semibold tracking-tight tabular-nums">{isLoading ? "—" : value}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {key === "all"
                        ? pressed
                          ? (th ? "แสดงทั้งหมด" : "Showing all")
                          : (th ? "กดเพื่อดูทั้งหมด" : "Select for all")
                        : pressed
                          ? (th ? "กำลังกรอง · กดอีกครั้งเพื่อล้าง" : "Filtering · select again to clear")
                          : (th ? "กดเพื่อดูรายการ" : "Select to view")}
                    </span>
                  </span>
                  <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!isLoading ? (
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {th ? `แสดง ${matches.length} จาก ${days.length} วันที่มีสแกน` : `Showing ${matches.length} of ${days.length} days with scans`}
              </p>
            ) : <span />}
            {dayFilter !== "all" && (
              <Button type="button" variant="ghost" size="sm" onClick={() => { setDayFilter("all"); setPage(1); }}>
                {th ? "ล้างตัวกรอง" : "Clear filter"}
              </Button>
            )}
          </div>
        </div>
      )}
      {isError ? <div role="alert" className="space-y-3 p-6 text-sm"><p>{error instanceof ApiError && error.statusCode === 403 ? (th ? "บัญชีนี้ไม่มีสิทธิ์ดูประวัติการสแกน" : "You do not have permission to view scan history.") : (th ? "ไม่สามารถโหลดประวัติการลงเวลาได้" : "Could not load attendance history.")}</p><Button variant="outline" size="sm" onClick={() => void refetch()}>{th ? "ลองอีกครั้ง" : "Try again"}</Button></div> : (
        <>
          <div className="divide-y divide-border md:hidden">
            {isLoading ? (
              <div role="status" className="space-y-2 p-4">
                <span className="sr-only">{th ? "กำลังโหลดประวัติ" : "Loading attendance history"}</span>
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : !matches.length ? (
              <div className="py-10 px-4 text-center text-sm text-muted-foreground">
                {!days.length ? (th ? "ไม่พบรายการสแกนในช่วงที่เลือก" : "No scans found in the selected period.") : (th ? "ไม่มีวันที่ตรงกับตัวกรอง" : "No days match this filter.")}
              </div>
            ) : (
              pagedMatches.map(([date, scans]) => {
                const sorted = scans.slice().sort((a, b) => Date.parse(a.scannedAt) - Date.parse(b.scannedAt));
                const counted = sorted.filter((scan) => scan.counted);
                const clockIn = counted.find((scan) => scan.windowCode === "morning_in");
                const clockOut = counted.filter((scan) => scan.windowCode === "leave").at(-1);
                return (
                  <div key={date} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold tabular-nums text-sm">{date}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="border-primary/20 text-primary hover:border-primary/40 hover:text-primary shrink-0"
                        onClick={() => openDetails(date)}
                        aria-label={`${th ? "ดูรายการวันที่" : "View scans for"} ${date}`}
                      >
                        {th ? "ดูรายการ" : "View scans"}
                        <ChevronRight className="ml-1 size-4" aria-hidden="true" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/30 px-3 py-2 text-xs">
                      <div>
                        <span className="block text-muted-foreground">{th ? "เวลาเข้า" : "In"}</span>
                        <span className="text-base font-semibold tabular-nums">{scanTime(clockIn?.scannedAt)}</span>
                      </div>
                      <div>
                        <span className="block text-muted-foreground">{th ? "เวลาออก" : "Out"}</span>
                        <span className="text-base font-semibold tabular-nums">{scanTime(clockOut?.scannedAt)}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="font-medium">{th ? `สแกนที่นับ ${counted.length} รายการ` : `${counted.length} counted scans`}</span>
                      {counted.length < scans.length && (
                        <span className="text-muted-foreground">{th ? `ไม่นับ ${scans.length - counted.length} รายการ` : `${scans.length - counted.length} not counted`}</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="hidden md:block">
            <Table className="min-w-[620px] [&_td]:!py-3.5">
              <TableHeader><TableRow><TableHead>{th ? "วันที่ทำงาน" : "Work date"}</TableHead><TableHead>{th ? "เวลาเข้า" : "In"}</TableHead><TableHead>{th ? "เวลาออก" : "Out"}</TableHead><TableHead>{th ? "สแกนที่นับ" : "Counted scans"}</TableHead><TableHead><span className="sr-only">{th ? "รายละเอียด" : "Details"}</span></TableHead></TableRow></TableHeader>
              <TableBody>
                {isLoading ? <TableRow><TableCell colSpan={5}><div role="status" className="space-y-2 py-4"><span className="sr-only">{th ? "กำลังโหลดประวัติ" : "Loading attendance history"}</span><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /></div></TableCell></TableRow> : !matches.length ? <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">{!days.length ? (th ? "ไม่พบรายการสแกนในช่วงที่เลือก" : "No scans found in the selected period.") : (th ? "ไม่มีวันที่ตรงกับตัวกรอง" : "No days match this filter.")}</TableCell></TableRow> : pagedMatches.map(([date, scans]) => {
                  const sorted = scans.slice().sort((a, b) => Date.parse(a.scannedAt) - Date.parse(b.scannedAt));
                  const counted = sorted.filter((scan) => scan.counted);
                  const clockIn = counted.find((scan) => scan.windowCode === "morning_in");
                  const clockOut = counted.filter((scan) => scan.windowCode === "leave").at(-1);
                  return <TableRow key={date}>
                    <TableCell className="font-semibold tabular-nums">{date}</TableCell><TableCell className="font-medium tabular-nums">{scanTime(clockIn?.scannedAt)}</TableCell><TableCell className="font-medium tabular-nums">{scanTime(clockOut?.scannedAt)}</TableCell><TableCell><span className={counted.length === scans.length ? "font-medium text-status-success" : "font-medium"}>{th ? `${counted.length} รายการ` : `${counted.length} scans`}</span>{counted.length < scans.length && <span className="mt-1 block text-xs text-muted-foreground">{th ? `ไม่นับ ${scans.length - counted.length} รายการ` : `${scans.length - counted.length} not counted`}</span>}</TableCell>
                    <TableCell className="text-right"><Button type="button" variant="outline" size="sm" onClick={() => openDetails(date)} aria-label={`${th ? "ดูรายการวันที่" : "View scans for"} ${date}`}>{th ? "ดูรายการ" : "View scans"}<ChevronRight className="ml-1 size-4" aria-hidden="true" /></Button></TableCell>
                  </TableRow>;
                })}
              </TableBody>
            </Table>
          </div>
          {(() => {
            if (!detailEntry) return null;
            const [date, scans] = detailEntry;
            const sorted = scans.slice().sort((a, b) => Date.parse(a.scannedAt) - Date.parse(b.scannedAt));
            const counted = sorted.filter((scan) => scan.counted);
            const visibleScans = sorted.filter((scan) => sourceFilter === "all" || scan.source === sourceFilter);
            return (
              <Dialog open onOpenChange={(open) => { if (!open) setDetailDate(null); }}>
                <DialogContent className="flex max-h-[85dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
                  <DialogHeader className="border-b px-5 py-5 pr-12 sm:px-6 sm:pr-12"><p className="mb-1 text-xs font-medium text-primary">{employeeName || (th ? "พนักงานที่เลือก" : "Selected employee")}</p><DialogTitle className="text-xl leading-normal">{th ? "รายการสแกน" : "Scan details"}</DialogTitle><DialogDescription className="text-sm">{date} · {th ? "เวลาไทย" : "Bangkok time"}</DialogDescription><div className="flex flex-wrap gap-x-4 gap-y-1 pt-3 text-xs text-muted-foreground"><span className="font-medium text-foreground">{th ? `${scans.length} รายการทั้งหมด` : `${scans.length} total`}</span><span>{th ? `นับแล้ว ${counted.length}` : `${counted.length} counted`}</span>{counted.length < scans.length && <span>{th ? `ไม่นับ ${scans.length - counted.length}` : `${scans.length - counted.length} not counted`}</span>}</div></DialogHeader>
                  <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3 sm:px-6"><label htmlFor={`scan-source-${date}`} className="text-xs font-medium">{th ? "ช่องทาง" : "Source"}</label><select id={`scan-source-${date}`} value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value as typeof sourceFilter)} className="h-9 rounded-md border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><option value="all">{th ? "ทุกช่องทาง" : "All sources"}</option><option value="app">{th ? "แอป" : "App"}</option><option value="fingerprint">{th ? "สแกนนิ้ว" : "Fingerprint"}</option></select><span className="text-xs text-muted-foreground" aria-live="polite">{th ? `แสดง ${visibleScans.length} จาก ${scans.length} รายการ` : `Showing ${visibleScans.length} of ${scans.length} scans`}</span></div>
                  <div className="min-h-0 overflow-y-auto">
                    <div className="divide-y divide-border md:hidden">
                      {visibleScans.length === 0 ? (
                        <div className="p-6 text-center text-sm text-muted-foreground">{th ? "ไม่พบสแกนจากช่องทางนี้" : "No scans from this source."}</div>
                      ) : (
                        visibleScans.map((scan) => (
                          <div key={scan.id} className="p-4 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold tabular-nums text-sm">{scanTime(scan.scannedAt)}</span>
                              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                                {scan.source === "app" ? <Smartphone className="size-3.5" aria-hidden="true" /> : scan.source === "fingerprint" ? <Fingerprint className="size-3.5" aria-hidden="true" /> : null}
                                {scan.source === "app" ? (th ? "แอป" : "App") : scan.source === "fingerprint" ? (th ? "สแกนนิ้ว" : "Fingerprint") : scan.source}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="text-foreground">{windowLabel(scan.windowCode)}</span>
                              {scan.counted ? (
                                <span className="inline-flex items-center gap-1.5 font-medium text-status-success">
                                  <span className="size-1.5 rounded-full bg-status-success" aria-hidden="true" />
                                  {th ? "นับแล้ว" : "Counted"}
                                </span>
                              ) : (
                                <span className="font-medium text-foreground">{th ? "ไม่นับรายการนี้" : "Not counted"}</span>
                              )}
                            </div>
                            {!scan.counted && (
                              <p className="text-xs text-muted-foreground">{reason(scan.notCountedReason)}</p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                    <div className="hidden md:block">
                      <Table className="min-w-[560px] [&_td]:!py-3.5"><TableHeader><TableRow><TableHead>{th ? "เวลา" : "Time"}</TableHead><TableHead>{th ? "ช่องทาง" : "Source"}</TableHead><TableHead>{th ? "ช่วงเวลา" : "Window"}</TableHead><TableHead>{th ? "ผลการนับ" : "Result"}</TableHead></TableRow></TableHeader><TableBody>{visibleScans.length === 0 ? <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">{th ? "ไม่พบสแกนจากช่องทางนี้" : "No scans from this source."}</TableCell></TableRow> : visibleScans.map((scan) => <TableRow key={scan.id}><TableCell className="font-semibold tabular-nums">{scanTime(scan.scannedAt)}</TableCell><TableCell><span className="inline-flex items-center gap-2 text-muted-foreground">{scan.source === "app" ? <Smartphone className="size-4" aria-hidden="true" /> : scan.source === "fingerprint" ? <Fingerprint className="size-4" aria-hidden="true" /> : null}{scan.source === "app" ? (th ? "แอป" : "App") : scan.source === "fingerprint" ? (th ? "สแกนนิ้ว" : "Fingerprint") : scan.source}</span></TableCell><TableCell>{windowLabel(scan.windowCode)}</TableCell><TableCell>{scan.counted ? <span className="inline-flex items-center gap-2 font-medium text-status-success"><span className="size-1.5 rounded-full bg-status-success" aria-hidden="true" />{th ? "นับแล้ว" : "Counted"}</span> : <span><span className="font-medium">{th ? "ไม่นับรายการนี้" : "Not counted"}</span><span className="mt-1 block whitespace-normal text-xs text-muted-foreground">{reason(scan.notCountedReason)}</span></span>}</TableCell></TableRow>)}</TableBody></Table>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            );
          })()}
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground sm:px-6">
        <span aria-live="polite">{isLoading ? (th ? "กำลังโหลด..." : "Loading...") : th ? `หน้า ${currentPage} จาก ${pageCount} · 10 วันต่อหน้า` : `Page ${currentPage} of ${pageCount} · 10 days per page`}</span>
        <div className="flex gap-2"><Button size="sm" variant="outline" disabled={currentPage <= 1 || isLoading || isError} onClick={() => setPage(currentPage - 1)}>{th ? "ก่อนหน้า" : "Previous"}</Button><Button size="sm" variant="outline" disabled={isLoading || isError || currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>{th ? "ถัดไป" : "Next"}</Button></div>
      </div>
    </section>
  );
}
export default function AttendancePage() {
  const { hasPermission, user } = useCurrentUser();
  const lang = "en" as const;
  const canSeeAll = hasPermission("attendance.update");
  const teamMembersQuery = useAttendanceTeamMembers();
  const { data: teamMembers } = teamMembersQuery;
  const { me } = useMyTeamMember();
  const [searchParams] = useSearchParams();
  const [pickedEmployeeId, setPickedEmployeeId] = useState(() => searchParams.get("employeeId") ?? "");
  const employeeId = canSeeAll ? pickedEmployeeId : (me?.id ?? teamMembers?.find((member) => member.id === user?.id)?.id ?? "");
  const selectedMember = teamMembers?.find((member) => member.id === employeeId);
  const userId = canSeeAll ? (selectedMember?.userId ?? selectedMember?.id ?? "") : (user?.id ?? "");
  const [month, setMonth] = useState(() => {
    const requested = searchParams.get("month");
    return requested && /^\d{4}-(0[1-9]|1[0-2])$/.test(requested) && requested >= "0001-01" ? requested : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit" }).format(new Date());
  });
  const [view, setView] = useState<"calendar" | "payPeriod">("calendar");
  const [paymentMonth, setPaymentMonth] = useState(() => paymentMonthForCalendar(month));
  const [calendarYear, calendarMonth] = month.split("-").map(Number);
  const leapYear = calendarYear % 4 === 0 && (calendarYear % 100 !== 0 || calendarYear % 400 === 0);
  const lastDay = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][calendarMonth - 1];
  const period = view === "payPeriod" ? attendancePayPeriod(paymentMonth) : { from: `${month}-01`, to: `${month}-${lastDay}` };
  const initialPaymentMonth = view === "payPeriod" ? paymentMonth : paymentMonthForCalendar(month);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title={canSeeAll ? "Attendance" : "My Attendance"}
        description="View attendance by calendar month or pay period."
        actions={hasPermission("device_scans.read") ? <AttendanceReportDialog members={teamMembers} membersLoading={teamMembersQuery.isLoading} membersError={teamMembersQuery.isError} retryMembers={() => void teamMembersQuery.refetch()} canChooseEmployee={canSeeAll} currentUserId={user?.id} initialEmployeeId={employeeId} initialPaymentMonth={initialPaymentMonth} thai={false} /> : undefined}
      />

      <div className="space-y-4">
        <section aria-label="Attendance filters" className="rounded-2xl border border-border/90 border-l-[3px] border-l-primary/60 bg-card p-5 shadow-sm sm:px-7 sm:py-6">
          <div role="group" aria-label="Time period view" className="mb-5 inline-flex flex-wrap gap-1 rounded-lg bg-muted p-1"><Button type="button" size="sm" variant={view === "calendar" ? "secondary" : "ghost"} aria-pressed={view === "calendar"} onClick={() => setView("calendar")}>Calendar month</Button><Button type="button" size="sm" variant={view === "payPeriod" ? "secondary" : "ghost"} aria-pressed={view === "payPeriod"} onClick={() => setView("payPeriod")}>Pay period 26–25</Button></div>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-5">
            {canSeeAll && (
              <div className="min-w-0 flex-1 sm:max-w-md">
                <p className="mb-1.5 text-xs font-medium text-foreground">Employee</p>
                <div className="flex items-center gap-2">
                  <EmployeeCombobox members={teamMembers} value={pickedEmployeeId} onChange={setPickedEmployeeId} placeholder="Choose an employee" className="h-11 w-full" />
                  {pickedEmployeeId && <Button type="button" variant="ghost" size="icon" onClick={() => setPickedEmployeeId("")} aria-label="Clear selection" title="Clear selection" className="shrink-0"><X className="size-4" aria-hidden="true" /></Button>}
                </div>
              </div>
            )}
            <div className="w-full sm:w-56">
              <label htmlFor="attendance-month" className="mb-1.5 block text-xs font-medium text-foreground">{view === "calendar" ? "Attendance month (calendar)" : "Salary payment month"}</label>
              <MonthPicker id="attendance-month" value={view === "calendar" ? month : paymentMonth} onChange={view === "calendar" ? (value) => { setMonth(value); setPaymentMonth(paymentMonthForCalendar(value)); } : setPaymentMonth} lang={lang} minYear={view === "payPeriod" ? 2 : 1} />
            </div>
          </div>
          <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">Showing dates: <span className="font-semibold tabular-nums text-foreground">{period.from} – {period.to}</span>{view === "payPeriod" && <span> · Scheduled pay date: <span className="font-medium text-foreground">{attendancePayPeriod(paymentMonth).payDate}</span></span>}</p>
        </section>

        {teamMembersQuery.isLoading ? <div role="status" className="space-y-2"><span className="sr-only">Loading employees</span><Skeleton className="h-12 w-full" /></div> : teamMembersQuery.isError ? <div role="alert" className="rounded-xl border bg-card p-5 text-sm"><p>Could not load employees.</p><Button variant="outline" size="sm" className="mt-3" onClick={() => void teamMembersQuery.refetch()}>Try again</Button></div> : canSeeAll && !employeeId ? <div className="flex min-h-56 flex-col items-center justify-center rounded-xl border border-border/90 bg-card px-5 py-10 text-center"><CalendarDays className="mb-4 size-6 text-primary" aria-hidden="true" /><p className="text-base font-semibold">Select an employee to view their history</p><p className="mt-1.5 text-sm text-muted-foreground">Choose an employee using the filter above.</p></div> : employeeId && userId ? (hasPermission("device_scans.read") ? <ScanHistory key={`${userId}-${period.from}-${period.to}`} userId={userId} from={period.from} to={period.to} employeeName={selectedMember?.name} /> : <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Scan history requires the device scans permission.</p>) : <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">No employee profile linked.</p>}
      </div>
    </div>
  );
}
