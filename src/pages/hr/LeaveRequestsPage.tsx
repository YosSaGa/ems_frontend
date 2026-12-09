import { useState } from "react";
import { CalendarOff } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { ReviewLeaveRequestDialog } from "./_components/ReviewLeaveRequestDialog.tsx";
import { useLeaveRequests, type LeaveRequest } from "@/api/leave.ts";

const ALL = "__all__";

export default function LeaveRequestsPage() {
  const [statusFilter, setStatusFilter] = useState(ALL);
  const { data: requests, isLoading } = useLeaveRequests(statusFilter === ALL ? undefined : { status: statusFilter });
  const [reviewTarget, setReviewTarget] = useState<LeaveRequest | null>(null);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Leave Requests"
        description="Review and approve/reject leave. Paid vs unpaid is decided here, not by the employee's own request."
      />

      <div className="max-w-48">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : !requests || requests.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarOff />
                </EmptyMedia>
                <EmptyTitle>No leave requests</EmptyTitle>
                <EmptyDescription>Requests submitted from My Work will show up here.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Days</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payroll Treatment</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.employeeName}</TableCell>
                    <TableCell className="text-sm">{r.type}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {r.startDate} — {r.endDate}
                    </TableCell>
                    <TableCell>{r.days}</TableCell>
                    <TableCell>
                      <StatusBadge value={r.status} />
                    </TableCell>
                    <TableCell>{r.payrollTreatment ? <StatusBadge value={r.payrollTreatment} /> : "—"}</TableCell>
                    <TableCell>
                      {r.status === "pending" && (
                        <Button size="sm" variant="outline" onClick={() => setReviewTarget(r)}>
                          Review
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {reviewTarget && <ReviewLeaveRequestDialog open={!!reviewTarget} onOpenChange={(open) => !open && setReviewTarget(null)} request={reviewTarget} />}
    </div>
  );
}
