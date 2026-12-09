import { FilePen, Settings, ShieldCheck, UsersRound, type LucideIcon } from "lucide-react";

export interface ModuleConfigEntry {
  name: string;
  description: string;
  icon: LucideIcon;
  path: string;
  permissionKey: string;
}

export const MODULES: ModuleConfigEntry[] = [
  {
    name: "Quotations",
    description: "Create and manage sales quotations for clients.",
    icon: FilePen,
    path: "https://quotations-maker-system.vercel.app/",
    permissionKey: "sales.read",
  },
  {
    name: "HR",
    description: "Manage attendance, leave, payroll and compensation.",
    icon: UsersRound,
    path: "/hr/accounts",
    permissionKey: "",
  },
  {
    name: "Settings",
    description: "Configure organization and system settings.",
    icon: Settings,
    path: "",
    permissionKey: "settings.read",
  },
  {
    name: "Admin",
    description: "Manage users, roles and permissions, and departments.",
    icon: ShieldCheck,
    path: "",
    permissionKey: "",
  },
];
