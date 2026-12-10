import { useState, type ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import {
  AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogTitle,
  AlertDialogDescription, AlertDialogCancel, AlertDialogFooter, AlertDialogAction,
} from "@/components/ui/alert-dialog.tsx";

export function LogoutConfirmDialog({ children }: { children: ReactElement }) {
  const { logout } = useCurrentUser();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function confirmLogout() {
    if (pending) return;
    setPending(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!pending) setOpen(next); }}>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent className="gap-5 rounded-2xl border-slate-200 bg-[#f8fafc] p-7 text-[#0a192f] shadow-2xl sm:max-w-sm motion-reduce:animate-none">
        <div className="grid size-12 place-items-center rounded-xl bg-[#0a192f] text-[#66e4d5]"><LogOut aria-hidden="true" size={22} /></div>
        <div className="space-y-2">
          <AlertDialogTitle className="text-2xl tracking-tight">Log out of Cirrus?</AlertDialogTitle>
          <AlertDialogDescription>You’ll need to sign in again to open your workspace.</AlertDialogDescription>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending} className="h-11">Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={pending} className="h-11 bg-[#0f766e] text-white hover:bg-[#105e59]" onClick={(event) => {
            event.preventDefault();
            void confirmLogout();
          }}>{pending ? "Logging out…" : "Log out"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
