import { useMemo, useState } from "react";
import {
  ContactIcon,
  Plus,
  Search,
  MoreHorizontal,
  Pencil,
  Building2,
  Mail,
  Phone,
  MapPin,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { ErrorState, ErrorStateHeader, ErrorStateMedia, ErrorStateTitle, ErrorStateDescription } from "@/components/ui/error-state.tsx";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu.tsx";
import { StatCard, StatStrip } from "@/components/shared/StatCard.tsx";
import { UserAvatar } from "@/components/shared/UserAvatar.tsx";
import { ClientFormDialog } from "./_components/ClientFormDialog.tsx";
import { useClients, type Client } from "@/api/clients.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

const ALL = "__all__";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function ClientsPage() {
  const { data: clients, isLoading, isError, error, refetch } = useClients();
  const { hasPermission } = useCurrentUser();
  // [permission-aware buttons] Same pattern as TechnicianReportsPage.tsx's
  // own canEdit/canDeleteAny -- this app already hides actions by
  // permission in several pages, so Clients follows the same convention
  // rather than always showing the button and relying only on the 403.
  const canCreate = hasPermission("crm.create");
  const canUpdate = hasPermission("crm.update");

  const [search, setSearch] = useState("");
  const [cityFilter, setCityFilter] = useState(ALL);
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Client | null>(null);

  const cityOptions = useMemo(() => {
    const set = new Set<string>();
    for (const c of clients ?? []) {
      const city = c.city?.trim();
      if (city) set.add(city);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [clients]);

  const stats = useMemo(() => {
    const list = clients ?? [];
    let companiesCount = 0;
    let withEmailCount = 0;
    for (const c of list) {
      if (c.companyName?.trim()) companiesCount += 1;
      if (c.email?.trim()) withEmailCount += 1;
    }
    return {
      totalCount: list.length,
      companiesCount,
      withEmailCount,
      citiesCount: cityOptions.length,
    };
  }, [clients, cityOptions]);

  // Server already returns clients sorted by name (ems-backend's own
  // findAll(), so a near-duplicate lands next to its twin); this client-side
  // filter preserves that order rather than re-sorting.
  const filtered = useMemo(() => {
    if (!clients) return [];
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (cityFilter !== ALL && (c.city?.trim() ?? "") !== cityFilter) {
        return false;
      }
      if (!q) return true;
      return [c.name, c.companyName, c.email, c.phone, c.city].some((v) =>
        v?.toLowerCase().includes(q),
      );
    });
  }, [clients, search, cityFilter]);

  const handleEdit = (c: Client) => {
    setEditTarget(c);
    setFormOpen(true);
  };
  const handleFormOpenChange = (open: boolean) => {
    setFormOpen(open);
    if (!open) setEditTarget(null);
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Clients"
        description="Customer and company contacts used across projects, scheduled jobs, and quotations."
        actions={
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="rounded-full bg-[#0a192f] px-3 py-1 text-xs font-semibold text-white">
              Sales & Customer
            </span>
            {canCreate && (
              <Button onClick={() => setFormOpen(true)} className="gap-2">
                <Plus className="w-4 h-4" />
                New client
              </Button>
            )}
          </div>
        }
      />

      {!isLoading && !isError && (
        <StatStrip columns={4}>
          <StatCard
            label="Total Clients"
            value={stats.totalCount}
            icon={ContactIcon}
            tone="turquoise"
            pressed={cityFilter === ALL}
            onClick={() => setCityFilter(ALL)}
          />
          <StatCard
            label="With Company"
            value={stats.companiesCount}
            icon={Building2}
          />
          <StatCard
            label="With Email"
            value={stats.withEmailCount}
            icon={Mail}
            tone="success"
          />
          <StatCard
            label="Cities"
            value={stats.citiesCount}
            icon={MapPin}
          />
        </StatStrip>
      )}

      <div className="cirrus-filters flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            className="pl-9"
            aria-label="Search clients"
            placeholder="Search name, company, email, phone, or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <Select value={cityFilter} onValueChange={setCityFilter}>
          <SelectTrigger className="w-44" aria-label="Filter by city">
            <SelectValue placeholder="All cities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All cities</SelectItem>
            {cityOptions.map((city) => (
              <SelectItem key={city} value={city}>
                {city}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {(search.trim() || cityFilter !== ALL) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setCityFilter(ALL);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {!isLoading && !isError && (
            <div className="cirrus-list-heading">
              <div>
                <h2>Client Directory</h2>
                <p>Customer contacts and company details.</p>
              </div>
              <span aria-live="polite">
                {filtered.length.toLocaleString()}{" "}
                {filtered.length === 1 ? "client" : "clients"}
              </span>
            </div>
          )}

          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>Couldn't load clients</ErrorStateTitle>
                <ErrorStateDescription>
                  {error instanceof ApiError ? error.message : "Check that ems-backend is running."}
                </ErrorStateDescription>
              </ErrorStateHeader>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                Try again
              </Button>
            </ErrorState>
          ) : (clients?.length ?? 0) === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ContactIcon />
                </EmptyMedia>
                <EmptyTitle>No clients yet</EmptyTitle>
                <EmptyDescription>Create your first client to get started.</EmptyDescription>
              </EmptyHeader>
              {canCreate && (
                <EmptyContent>
                  <Button size="sm" onClick={() => setFormOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    New client
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : filtered.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ContactIcon />
                </EmptyMedia>
                <EmptyTitle>No clients match</EmptyTitle>
                <EmptyDescription>Try a different search or city filter.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setCityFilter(ALL);
                  }}
                >
                  Clear filters
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <>
              <ul className="divide-y divide-border md:hidden">
                {filtered.map((c) => (
                  <li key={c.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar name={c.name} />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#0b1e36] truncate">
                            {c.name}
                          </div>
                          {c.companyName && (
                            <div className="text-xs text-muted-foreground truncate">
                              {c.companyName}
                            </div>
                          )}
                        </div>
                      </div>
                      {canUpdate && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${c.name}`}>
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEdit(c)}>
                              <Pencil className="w-4 h-4" />
                              Edit
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                    <div className="space-y-1 pl-11 text-xs text-muted-foreground">
                      {c.phone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 shrink-0" />
                          <span>{c.phone}</span>
                        </div>
                      )}
                      {c.email && (
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{c.email}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-1">
                        <span>{c.city ?? "—"}</span>
                        <span className="tabular-nums">{formatDate(c.createdAt)}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="hidden md:block w-full overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Client</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>City</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead className="w-12 text-right" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="py-3.5 min-w-[190px]">
                          <div className="flex items-center gap-3 min-w-0">
                            <UserAvatar name={c.name} />
                            <span className="font-semibold text-[#0b1e36] truncate">
                              {c.name}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="py-3.5 min-w-[150px] text-sm text-[#0b1e36]">
                          {c.companyName ?? "—"}
                        </TableCell>
                        <TableCell className="py-3.5 min-w-[200px] max-w-[260px]">
                          {!c.phone && !c.email ? (
                            <span className="text-sm text-muted-foreground">—</span>
                          ) : (
                            <div className="space-y-0.5">
                              {c.phone && (
                                <div className="flex items-center gap-1.5 text-xs text-[#334155]">
                                  <Phone className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                  <span className="tabular-nums">{c.phone}</span>
                                </div>
                              )}
                              {c.email && (
                                <div
                                  className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0"
                                  title={c.email}
                                >
                                  <Mail className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{c.email}</span>
                                </div>
                              )}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="py-3.5 whitespace-nowrap text-sm text-muted-foreground">
                          {c.city ?? "—"}
                        </TableCell>
                        <TableCell className="py-3.5 whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                          {formatDate(c.createdAt)}
                        </TableCell>
                        <TableCell className="py-3.5 text-right">
                          {canUpdate && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${c.name}`}>
                                  <MoreHorizontal className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleEdit(c)}>
                                  <Pencil className="w-4 h-4" />
                                  Edit
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <ClientFormDialog open={formOpen} onOpenChange={handleFormOpenChange} client={editTarget} />
    </div>
  );
}
