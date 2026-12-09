// Maps to /projects -- projects.projects, full CRUD as of
// CreateProjectDto/UpdateProjectDto in ems-backend. `clientId` was added to
// both the TypeORM entity and the DTOs this round -- schema.sql always had
// the column, but the entity never mapped it before (confirmed by diffing
// against schema.sql).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export const PROJECT_STATUSES = ["planning", "active", "on_hold", "completed", "cancelled"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type ProjectPriority = (typeof PROJECT_PRIORITIES)[number];

export type Project = {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  priority: ProjectPriority;
  color: string;
  startDate: string | null;
  dueDate: string | null;
  budget: string | null;
  clientId: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
};

export type CreateProjectInput = {
  name: string;
  description?: string;
  status?: ProjectStatus;
  priority?: ProjectPriority;
  color: string;
  startDate?: string;
  dueDate?: string;
  budget?: number;
  clientId?: string;
  createdBy: string;
};

export type UpdateProjectInput = Omit<CreateProjectInput, 'createdBy'>;

const PROJECTS_KEY = ["projects"] as const;

export type ProjectsFilter = {
  // [Selection lists -- item 5] "Only show records that are NOT
  // completed" -- opt-in, backend-enforced (GET /projects?excludeCompleted=true),
  // so every existing caller with no filter keeps seeing every Project.
  excludeCompleted?: boolean;
};

export function useProjects(filter?: ProjectsFilter) {
  return useQuery({
    queryKey: [...PROJECTS_KEY, filter],
    queryFn: () => apiClient.get<Project[]>(`/projects${filter?.excludeCompleted ? "?excludeCompleted=true" : ""}`),
  });
}

export function useProject(id: string | undefined) {
  return useQuery({
    queryKey: [...PROJECTS_KEY, id],
    queryFn: () => apiClient.get<Project>(`/projects/${id}`),
    enabled: !!id,
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProjectInput) => apiClient.post<Project>("/projects", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PROJECTS_KEY }),
  });
}

export function useUpdateProject(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<UpdateProjectInput>) => apiClient.patch<Project>(`/projects/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PROJECTS_KEY }),
  });
}

export function useDeleteProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<void>(`/projects/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PROJECTS_KEY }),
  });
}
