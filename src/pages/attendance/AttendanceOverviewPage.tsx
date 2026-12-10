import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, Search, UserCheck, UserMinus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { FilterToolbar, type FilterChip } from "@/components/ui/filter-toolbar.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { RefreshStatus } from "@/components/shared/RefreshStatus.tsx";
import { ApiError } from "@/api/client.ts";
import { useAttendanceTeamMembers } from "@/api/team-members.ts";
import { useDailyDeviceScans, type DeviceScan } from "@/api/attendance.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { AttendanceDatePicker } from "./AttendanceDatePicker.tsx";

const bangkokTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false });
function today() { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
function shiftDate(value: string, amount: number) { const [year, month, day] = value.split("-").map(Number); return new Date(Date.UTC(year, month - 1, day + amount)).toISOString().slice(0, 10); }
function displayTime(scan: DeviceScan | undefined) { if (!scan) return "—"; const parsed = new Date(scan.scannedAt); return Number.isNaN(parsed.getTime()) ? "—" : bangkokTime.format(parsed); }

function MultiFilter({ label, options, selected, onChange, th }: { label: string; options: { value: string; label: string; detail?: string }[]; selected: string[]; onChange: (values: string[]) => void; th: boolean }) {
  const [query, setQuery] = useState("");
  const matching = options.filter((option) => `${option.label} ${option.detail ?? ""}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <Popover onOpenChange={(open) => { if (!open) setQuery(""); }}>
    <PopoverTrigger asChild><Button variant="outline" className="h-9 w-full justify-between font-normal sm:min-w-44" aria-label={`${label}: ${selected.length ? selected.length : (th ? "ทั้งหมด" : "all")}`}><span className="truncate">{selected.length ? (th ? `เลือก ${selected.length} รายการ` : `${selected.length} selected`) : (th ? "ทั้งหมด" : "All")}</span><ChevronDown className="ml-2 size-4 text-muted-foreground" aria-hidden="true" /></Button></PopoverTrigger>
    <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] overflow-hidden p-0">
      <div className="border-b p-3"><div className="flex items-center gap-2 rounded-lg border px-3"><Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><Input autoFocus aria-label={th ? `ค้นหา${label}` : `Search ${label}`} placeholder={th ? "ค้นหา..." : "Search..."} value={query} onChange={(event) => setQuery(event.target.value)} className="h-10 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0" /></div><p className="mt-2 text-xs text-muted-foreground">{th ? "ไม่เลือกหมายถึงทั้งหมด" : "No selection includes all."}</p></div>
      <div className="max-h-64 overflow-y-auto p-2">{matching.length ? matching.map((option) => <label key={option.value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-muted"><input type="checkbox" checked={selected.includes(option.value)} onChange={(event) => onChange(event.target.checked ? [...selected, option.value] : selected.filter((value) => value !== option.value))} className="size-4 accent-primary" /><span className="min-w-0"><span className="block truncate">{option.label}</span>{option.detail && <span className="block truncate text-xs text-muted-foreground">{option.detail}</span>}</span></label>) : <p className="p-4 text-center text-sm text-muted-foreground">{th ? "ไม่พบรายการ" : "No matches found."}</p>}</div>
      <div className="flex items-center justify-between border-t px-4 py-2"><span className="text-xs text-muted-foreground">{th ? `เลือก ${selected.length} รายการ` : `${selected.length} selected`}</span><Button type="button" variant="ghost" size="sm" disabled={!selected.length} onClick={() => onChange([])}>{th ? "ล้าง" : "Clear"}</Button></div>
    </PopoverContent>
  </Popover>;
}

export default function AttendanceOverviewPage() {
  const { hasPermission } = useCurrentUser();
  const lang = "en" as const;
  const th = false;
  const [date, setDate] = useState(today);
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const allowed = hasPermission("attendance.update") && hasPermission("device_scans.read");
  const membersQuery = useAttendanceTeamMembers();
  const scansQuery = useDailyDeviceScans(date, allowed);
  const rows = useMemo(() => {
    const byUser = new Map<string, DeviceScan[]>();
    for (const scan of scansQuery.data ?? []) {
      if (!scan.teamMemberId) continue;
      const list = byUser.get(scan.teamMemberId) ?? [];
      list.push(scan);
      byUser.set(scan.teamMemberId, list);
    }
    return (membersQuery.data ?? []).map((member) => {
      const scans = byUser.get(member.userId ?? member.id) ?? [];
      const counted = scans.filter((scan) => scan.counted);
      const chronological = counted.slice().sort((a, b) => Date.parse(a.scannedAt) - Date.parse(b.scannedAt));
      const clockIn = chronological.find((scan) => scan.windowCode === "morning_in");
      const clockOut = chronological.filter((scan) => scan.windowCode === "leave").at(-1);
      const reviewReason = scans.length > 0 && counted.length === 0 ? "uncounted_only" : clockIn && !clockOut ? "no_clock_out" : null;
      return { member, scans, counted, clockIn, clockOut, reviewReason };
    }).sort((a, b) => (a.member.name ?? "").localeCompare(b.member.name ?? ""));
  }, [membersQuery.data, scansQuery.data]);
  const memberIds = new Set((membersQuery.data ?? []).map((member) => member.userId ?? member.id));
  const unmatched = (scansQuery.data ?? []).filter((scan) => !scan.teamMemberId || !memberIds.has(scan.teamMemberId)).length;
  const withCounted = rows.filter((row) => row.counted.length > 0).length;
  const withoutCounted = rows.length - withCounted;
  const needsReview = rows.filter((row) => row.reviewReason !== null).length;
  const employeeOptions = (membersQuery.data ?? []).map((member) => ({ value: member.id, label: member.name?.trim() || (th ? "ไม่มีชื่อในข้อมูล" : "Name not on file"), detail: [member.role, member.department].filter(Boolean).join(" · ") })).sort((a, b) => a.label.localeCompare(b.label));
  const departmentOptions = [...new Set((membersQuery.data ?? []).map((member) => member.department?.trim() || ""))].map((department) => ({ value: department, label: department || (th ? "ไม่ระบุแผนก" : "No department") })).sort((a, b) => a.label.localeCompare(b.label));
  const selectionChips: FilterChip[] = [
    ...(selectedEmployees.length ? [{ id: "employees", label: th ? "พนักงาน" : "Employees", value: selectedEmployees.length === 1 ? (employeeOptions.find((option) => option.value === selectedEmployees[0])?.label ?? (th ? "เลือกแล้ว" : "Selected")) : (th ? `${selectedEmployees.length} คน` : `${selectedEmployees.length} selected`) }] : []),
    ...(selectedDepartments.length ? [{ id: "departments", label: th ? "แผนก" : "Departments", value: selectedDepartments.length === 1 ? (departmentOptions.find((option) => option.value === selectedDepartments[0])?.label ?? (th ? "เลือกแล้ว" : "Selected")) : (th ? `${selectedDepartments.length} แผนก` : `${selectedDepartments.length} selected`) }] : []),
  ];
  const matching = rows.filter((row) => {
    const matchesStatus = filter === "all" || (filter === "counted" && row.counted.length > 0) || (filter === "none" && row.counted.length === 0) || (filter === "review" && row.reviewReason !== null);
    const matchesEmployee = selectedEmployees.length === 0 || selectedEmployees.includes(row.member.id);
    const matchesDepartment = selectedDepartments.length === 0 || selectedDepartments.includes(row.member.department?.trim() || "");
    return matchesEmployee && matchesDepartment && matchesStatus;
  });
  const pageCount = Math.max(1, Math.ceil(matching.length / 15));
  const currentPage = Math.min(page, pageCount);
  const loading = membersQuery.isLoading || (allowed && scansQuery.isLoading);
  const accessDenied = scansQuery.error instanceof ApiError && [401, 403].includes(scansQuery.error.statusCode);
  const failed = membersQuery.isError || (scansQuery.isError && (!scansQuery.data || accessDenied));
  const updateDate = (value: string) => { setDate(value); setPage(1); };
  const profileLink = (id: string) => `/hr/attendance?${new URLSearchParams({ employeeId: id, month: date.slice(0, 7) })}`;

  return <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-5">
    <PageHeader title="Attendance Overview" description="Review employee scans by work date." />
    <div className="space-y-4">
      {!allowed ? <div role="alert" className="rounded-xl border bg-card p-6 text-sm">{th ? "บัญชีนี้ต้องมีสิทธิ์ดูภาพรวมและประวัติการสแกน" : "Attendance overview and device scan permissions are required."}</div> : <>
        <section className="rounded-2xl border border-border/90 bg-card shadow-sm" aria-label={th ? "ภาพรวมวันที่เลือก" : "Selected date overview"}>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border/70 px-5 py-4 sm:px-6">
          <div><label htmlFor="overview-date" className="mb-2 block text-sm font-semibold">{th ? "วันที่ทำงาน" : "Work date"}</label><div className="flex flex-wrap items-center gap-1"><Button variant="outline" size="icon" aria-label={th ? "วันก่อนหน้า" : "Previous day"} onClick={() => updateDate(shiftDate(date, -1))}><ChevronLeft className="size-4" /></Button><AttendanceDatePicker id="overview-date" value={date} today={today()} onChange={updateDate} lang={lang} /><Button variant="outline" size="icon" aria-label={th ? "วันถัดไป" : "Next day"} onClick={() => updateDate(shiftDate(date, 1))}><ChevronRight className="size-4" /></Button><Button variant="ghost" size="sm" disabled={date === today()} onClick={() => updateDate(today())}>{th ? "วันนี้" : "Today"}</Button></div></div>
          {scansQuery.data && !accessDenied && <RefreshStatus updatedAt={scansQuery.dataUpdatedAt} isFetching={scansQuery.isFetching} failed={scansQuery.isError} onRefresh={() => void scansQuery.refetch({ cancelRefetch: false })} />}
        </div>
        <div className="px-5 pb-5 pt-4 sm:px-6"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{th ? "ภาพรวมวันที่เลือก" : "Selected date at a glance"}</p><p className="text-xs text-muted-foreground">{loading || failed ? "—" : th ? `${rows.length} โปรไฟล์ทั้งหมด · สรุปไม่ขึ้นกับตัวกรอง` : `${rows.length} profiles · Summary is independent of filters`}</p></div>
        <div className="grid gap-3 sm:grid-cols-3">
          {([{ key: "counted", label: th ? "มีสแกนที่นับ" : "With counted scans", value: withCounted, icon: UserCheck, tone: "text-status-success bg-status-success/10" }, { key: "none", label: th ? "ยังไม่มีสแกนที่นับ" : "No counted scans", value: withoutCounted, icon: UserMinus, tone: "text-primary bg-primary/10" }, { key: "review", label: th ? "ควรตรวจ" : "Needs review", value: needsReview, icon: ClipboardCheck, tone: "text-status-warning bg-status-warning/10" }] as const).map(({ key, label, value, icon: Icon, tone }) => <button key={key} type="button" disabled={loading || failed} aria-pressed={filter === key} onClick={() => { setFilter((current) => current === key ? "all" : key); setPage(1); }} className={`flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-muted/20 p-4 text-left transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 ${filter === key ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "border-border/80 hover:border-primary/50 hover:bg-muted/40"}`}><span><span className="block text-sm font-medium text-muted-foreground">{label}</span><span className="mt-2 block text-3xl font-semibold tracking-tight tabular-nums">{loading || failed ? "—" : value}</span><span className="mt-1 block text-xs text-muted-foreground">{filter === key ? (th ? "กำลังกรอง · กดอีกครั้งเพื่อล้าง" : "Filtering · select again to clear") : (th ? "กดเพื่อดูรายการ" : "Select to view")}</span></span><span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon className="size-5" aria-hidden="true" /></span></button>)}
        </div></div></section>
        <section className="overflow-hidden rounded-2xl border border-border/90 bg-card shadow-sm" aria-label={th ? "รายการลงเวลาและตัวกรอง" : "Attendance records and filters"}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-5 sm:px-6"><div><h2 className="text-lg font-semibold">{th ? "รายการตามวันที่" : "Daily scans"}</h2><p className="mt-1 text-sm text-muted-foreground">{th ? "แสดงสแกนเข้าแรกและสแกนออกล่าสุดที่ระบบนับ" : "First counted clock-in and last counted clock-out."}</p></div><span className="inline-flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm font-medium text-foreground"><CalendarDays className="size-4 text-primary" aria-hidden="true" />{date}</span></div>
        <div className="border-b border-border/70 bg-muted/20 px-5 py-4 sm:px-6" aria-label={th ? "ตัวกรองภาพรวม" : "Overview filters"}>
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-full sm:w-auto"><span className="mb-1.5 block text-xs font-medium">{th ? "พนักงาน" : "Employees"}</span><MultiFilter label={th ? "พนักงาน" : "employees"} options={employeeOptions} selected={selectedEmployees} onChange={(values) => { setSelectedEmployees(values); setPage(1); }} th={th} /></div>
            <div className="w-full sm:w-auto"><span className="mb-1.5 block text-xs font-medium">{th ? "แผนก" : "Departments"}</span><MultiFilter label={th ? "แผนก" : "departments"} options={departmentOptions} selected={selectedDepartments} onChange={(values) => { setSelectedDepartments(values); setPage(1); }} th={th} /></div>
            {(selectedEmployees.length > 0 || selectedDepartments.length > 0 || filter !== "all") && <Button type="button" variant="ghost" size="sm" onClick={() => { setSelectedEmployees([]); setSelectedDepartments([]); setFilter("all"); setPage(1); }}>{th ? "ล้างตัวกรอง" : "Clear filters"}</Button>}
          </div>
          <div className="mt-3"><FilterToolbar filters={selectionChips} locale={lang} label={th ? "ตัวกรองพนักงานและแผนก" : "Employee and department filters"} emptyLabel={th ? "แสดงพนักงานและแผนกทั้งหมด" : "All employees and departments"} onRemove={(id) => { if (id === "employees") setSelectedEmployees([]); else if (id === "departments") setSelectedDepartments([]); setPage(1); }} /></div>
          {!loading && !failed && <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">{th ? `แสดง ${matching.length} จาก ${rows.length} โปรไฟล์` : `Showing ${matching.length} of ${rows.length} profiles`}</p>}
        </div>
          {failed ? <div role="alert" className="space-y-3 p-6 text-sm"><p>{th ? "ไม่สามารถโหลดภาพรวมได้" : "Could not load attendance overview."}</p><Button variant="outline" size="sm" onClick={() => { if (membersQuery.isError) void membersQuery.refetch(); if (scansQuery.isError) void scansQuery.refetch(); }}>{th ? "ลองอีกครั้ง" : "Try again"}</Button></div> : loading ? <div role="status" className="space-y-2 p-5"><span className="sr-only">{th ? "กำลังโหลด" : "Loading"}</span><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div> : <>
            <div className="divide-y divide-border md:hidden">
              {matching.length === 0 ? (
                <div className="py-10 px-4 text-center text-sm text-muted-foreground">
                  {th ? "ไม่พบพนักงานที่ตรงกับตัวกรอง" : "No employees match these filters."}
                </div>
              ) : (
                matching.slice((currentPage - 1) * 15, currentPage * 15).map((row) => (
                  <div key={row.member.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{row.member.name || (th ? "ไม่ระบุชื่อ" : "Unnamed")}</div>
                        {(row.member.role || row.member.department) && (
                          <div className="text-xs text-muted-foreground truncate">
                            {[row.member.role, row.member.department].filter(Boolean).join(" · ")}
                          </div>
                        )}
                      </div>
                      <Button variant="outline" size="sm" asChild className="shrink-0">
                        <Link to={profileLink(row.member.id)} aria-label={`${th ? "ดูประวัติของ" : "View history for"} ${row.member.name || row.member.id}`}>
                          {th ? "ดูประวัติ" : "View history"}
                        </Link>
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/30 px-3 py-2 text-xs">
                      <div>
                        <span className="block text-muted-foreground">{th ? "เข้าแรก" : "First in"}</span>
                        <span className="font-semibold tabular-nums text-sm">{displayTime(row.clockIn)}</span>
                      </div>
                      <div>
                        <span className="block text-muted-foreground">{th ? "ออกล่าสุด" : "Last out"}</span>
                        <span className="font-semibold tabular-nums text-sm">{displayTime(row.clockOut)}</span>
                      </div>
                    </div>
                    <div className="text-xs">
                      {row.reviewReason ? (
                        <div>
                          <span className="font-medium text-foreground">{th ? "ควรตรวจ" : "Needs review"}</span>
                          <span className="mt-0.5 block leading-relaxed text-muted-foreground">
                            {row.reviewReason === "uncounted_only"
                              ? (th ? "มีแต่สแกนที่ไม่นับ" : "Only uncounted scans found")
                              : (th ? "มีสแกนเข้า แต่ยังไม่พบสแกนออกที่นับ" : "Counted clock-in; no counted clock-out found")}
                          </span>
                        </div>
                      ) : row.counted.length ? (
                        <span className="font-medium text-status-success">{th ? `${row.counted.length} รายการที่นับ` : `${row.counted.length} counted`}</span>
                      ) : (
                        <span className="text-muted-foreground">{th ? "ไม่พบสแกน" : "No scans found"}</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="hidden md:block">
              <Table className="min-w-[720px] [&_td]:!py-3.5"><TableHeader><TableRow><TableHead>{th ? "พนักงาน" : "Employee"}</TableHead><TableHead>{th ? "แผนก" : "Department"}</TableHead><TableHead>{th ? "เข้าแรก" : "First in"}</TableHead><TableHead>{th ? "ออกล่าสุด" : "Last out"}</TableHead><TableHead>{th ? "รายการสแกน" : "Scans"}</TableHead><TableHead><span className="sr-only">{th ? "ประวัติ" : "History"}</span></TableHead></TableRow></TableHeader><TableBody>{matching.length === 0 ? <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">{th ? "ไม่พบพนักงานที่ตรงกับตัวกรอง" : "No employees match these filters."}</TableCell></TableRow> : matching.slice((currentPage - 1) * 15, currentPage * 15).map((row) => <TableRow key={row.member.id}><TableCell><span className="font-semibold">{row.member.name || (th ? "ไม่ระบุชื่อ" : "Unnamed")}</span>{row.member.role && <span className="mt-1 block text-xs text-muted-foreground">{row.member.role}</span>}</TableCell><TableCell className="text-muted-foreground">{row.member.department || "—"}</TableCell><TableCell className="font-medium tabular-nums">{displayTime(row.clockIn)}</TableCell><TableCell className="font-medium tabular-nums">{displayTime(row.clockOut)}</TableCell><TableCell className="min-w-48 whitespace-normal">{row.reviewReason ? <div><span className="font-medium text-foreground">{th ? "ควรตรวจ" : "Needs review"}</span><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{row.reviewReason === "uncounted_only" ? (th ? "มีแต่สแกนที่ไม่นับ" : "Only uncounted scans found") : (th ? "มีสแกนเข้า แต่ยังไม่พบสแกนออกที่นับ" : "Counted clock-in; no counted clock-out found")}</span></div> : row.counted.length ? <span className="font-medium text-status-success">{th ? `${row.counted.length} รายการที่นับ` : `${row.counted.length} counted`}</span> : <span className="text-muted-foreground">{th ? "ไม่พบสแกน" : "No scans found"}</span>}</TableCell><TableCell className="text-right"><Button variant="outline" size="sm" asChild><Link to={profileLink(row.member.id)} aria-label={`${th ? "ดูประวัติของ" : "View history for"} ${row.member.name || row.member.id}`}>{th ? "ดูประวัติ" : "View history"}</Link></Button></TableCell></TableRow>)}</TableBody></Table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 text-xs text-muted-foreground"><span>{th ? `หน้า ${currentPage} จาก ${pageCount} · ${matching.length} คน` : `Page ${currentPage} of ${pageCount} · ${matching.length} profiles`}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>{th ? "ก่อนหน้า" : "Previous"}</Button><Button variant="outline" size="sm" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>{th ? "ถัดไป" : "Next"}</Button></div></div>
          </>}
        </section>
        <p className="text-xs leading-relaxed text-muted-foreground">{th ? "ไม่มีสแกนที่นับไม่ได้หมายถึงขาดงาน สแกนที่ไม่ถูกนับยังดูได้ในประวัติรายบุคคล เวลาแสดงตามเขตเวลาประเทศไทย" : "No counted scans does not mean absence. Uncounted scans remain available in individual history. Times use the Bangkok time zone."}{!loading && !failed && unmatched > 0 && (th ? ` มี ${unmatched} รายการที่ไม่ตรงกับรายชื่อที่โหลด` : ` ${unmatched} scans could not be matched to a loaded profile.`)}</p>
      </>}
    </div>
  </div>;
}
