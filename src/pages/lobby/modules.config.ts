import { FilePen, Package, Settings, ShieldCheck, Ship, UsersRound, type LucideIcon } from "lucide-react";
import quotationsImage from "@/assets/lobby/quotations.webp";
import hrImage from "@/assets/lobby/hr.webp";
import stockImage from "@/assets/lobby/stock.webp";
import shipRepairImage from "@/assets/lobby/ship-repair.webp";

export interface ModuleConfigEntry {
  name: string;
  description: string;
  icon: LucideIcon;
  path: string;
  permissionKey: string;
  image?: string;
}

export const MODULES: ModuleConfigEntry[] = [
  {
    name: "Quotations",
    image: quotationsImage,
    description: "Create and manage sales quotations for clients.",
    icon: FilePen,
    path: "https://quotations-maker-system.vercel.app/",
    permissionKey: "sales.read",
  },
  {
    name: "HR",
    image: hrImage,
    description: "Manage attendance, leave, payroll and compensation.",
    icon: UsersRound,
    path: "https://cirrus-hr-system.vercel.app/",
    permissionKey: "",
  },
  {
    name: "Stock System",
    image: stockImage,
    description: "Manage inventory stock levels, warehouse items, and movements.",
    icon: Package,
    path: "https://stock-system-pi.vercel.app/",
    permissionKey: "",
  },
  {
    name: "Ship Repair",
    image: shipRepairImage,
    description: "Manage vessel repair workflows, dock jobs, and marine service records.",
    icon: Ship,
    path: "https://ship-repair-ryxq.vercel.app/login",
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
