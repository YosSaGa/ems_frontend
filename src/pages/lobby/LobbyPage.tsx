import { useEffect, useState } from "react";
import { motion, MotionConfig } from "framer-motion";
import { LogOut } from "lucide-react";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { LogoutConfirmDialog } from "@/components/layout/LogoutConfirmDialog.tsx";
import cirrusLogo from "@/assets/cirrus-group-logo.png";
import { ModuleCard } from "./_components/ModuleCard.tsx";
import { MODULES } from "./modules.config.ts";
import "./lobby.css";

const EASE = [0.22, 1, 0.36, 1] as const;

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Bangkok",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const hourFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Bangkok",
  hour: "2-digit",
  hour12: false,
});

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function getInitials(label: string) {
  const parts = label.trim().split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "U").toUpperCase();
}

export default function LobbyPage() {
  const { user, roles, isLoading, hasPermission } = useCurrentUser();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const visibleModules = MODULES.filter(
    (module) => !module.permissionKey || hasPermission(module.permissionKey),
  );
  const activeModules = visibleModules.filter((module) => Boolean(module.path));
  const userLabel = user?.name ?? user?.email ?? user?.externalSubject ?? "User";
  const initials = getInitials(userLabel);
  const greeting = greetingFor(Number(hourFormatter.format(now)));
  const bangkokTime = timeFormatter.format(now);

  return (
    <MotionConfig reducedMotion="user">
      <div className="workspace">
        <motion.header
          className="workspace-bar"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
        >
          <div className="workspace-bar-inner">
            <div className="workspace-brand">
              <img src={cirrusLogo} width="103" height="28" alt="Cirrus Group" />
              <span className="workspace-brand-rule" aria-hidden="true" />
              <span className="workspace-brand-label">Application workspace</span>
            </div>
            {isLoading ? (
              <Skeleton className="h-9 w-32" />
            ) : (
              user && (
                <motion.div
                  className="workspace-account"
                  initial="hidden"
                  animate="visible"
                  variants={{
                    hidden: {},
                    visible: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } },
                  }}
                >
                  <motion.div
                    className="workspace-profile"
                    variants={{
                      hidden: { opacity: 0, x: 10 },
                      visible: { opacity: 1, x: 0 },
                    }}
                    transition={{ duration: 0.35, ease: EASE }}
                  >
                    <div className="workspace-avatar" aria-hidden="true">{initials}</div>
                    <div className="workspace-account-name">
                      <strong title={userLabel}>{userLabel}</strong>
                      <span
                        className="workspace-account-meta"
                        title={roles.length > 0 ? roles.join(", ") : undefined}
                      >
                        {roles.length > 0
                          ? `${roles[0]}${roles.length > 1 ? ` +${roles.length - 1}` : ""} · ${greeting}`
                          : greeting}
                      </span>
                    </div>
                  </motion.div>

                  <span className="workspace-account-divider" aria-hidden="true" />

                  <motion.div
                    className="workspace-logout-wrap"
                    variants={{
                      hidden: { opacity: 0, scale: 0.94 },
                      visible: { opacity: 1, scale: 1 },
                    }}
                    transition={{ type: "spring", stiffness: 260, damping: 22 }}
                  >
                    <LogoutConfirmDialog>
                      <Button variant="ghost" aria-label="Log out" title="Log out" className="lobby-logout gap-2">
                        <LogOut size={15} />
                        <span className="lobby-logout-label">Log out</span>
                      </Button>
                    </LogoutConfirmDialog>
                  </motion.div>
                </motion.div>
              )
            )}
          </div>
        </motion.header>

        <main className="workspace-main">
          <section className="lobby-stage" aria-labelledby="workspace-title">
            <motion.aside
              className="lobby-intro"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              <motion.div
                className="lobby-intro-copy"
                initial="hidden"
                animate="visible"
                variants={{
                  hidden: {},
                  visible: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } },
                }}
              >
                <motion.p
                  className="lobby-kicker"
                  variants={{ hidden: { opacity: 0, y: 8 }, visible: { opacity: 1, y: 0 } }}
                  transition={{ duration: 0.4, ease: EASE }}
                >
                  CIRRUS MARINE GROUP
                </motion.p>
                <motion.h1
                  id="workspace-title"
                  variants={{ hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }}
                  transition={{ duration: 0.5, ease: EASE }}
                >
                  Cirrus Workspace
                </motion.h1>
                <motion.span
                  className="lobby-intro-rule"
                  aria-hidden="true"
                  variants={{ hidden: { opacity: 0, scaleX: 0 }, visible: { opacity: 1, scaleX: 1 } }}
                  transition={{ duration: 0.45, ease: EASE }}
                />
                {!isLoading && (
                  <motion.p
                    className="lobby-count tabular-nums"
                    variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
                    transition={{ duration: 0.4, ease: EASE }}
                  >
                    {activeModules.length}{" "}
                    {activeModules.length === 1
                      ? "connected application"
                      : "connected applications"}{" "}
                    <span aria-hidden="true">·</span> Ready to launch
                  </motion.p>
                )}
              </motion.div>

              <motion.div
                className="lobby-visual"
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.55, delay: 0.18, ease: EASE }}
              />

              <motion.div
                className="lobby-intro-meta"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.45, delay: 0.35, ease: EASE }}
              >
                <span>Marine operations</span>
                <span className="lobby-intro-clock tabular-nums">{bangkokTime} ICT</span>
              </motion.div>
            </motion.aside>

            <section
              className="lobby-grid"
              aria-label="Applications"
              aria-busy={isLoading}
            >
              {isLoading
                ? MODULES.filter((m) => Boolean(m.path)).map(({ name }) => (
                    <Skeleton key={name} className="lobby-tile-skeleton" />
                  ))
                : activeModules.map((module, idx) => (
                    <ModuleCard key={module.name} index={idx} {...module} />
                  ))}
            </section>
          </section>

          {!isLoading && (
            <motion.footer
              className="lobby-footnote"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.5, ease: EASE }}
            >
              <span>Coming soon</span>
              More workspace modules will be added in future updates.
            </motion.footer>
          )}
        </main>
      </div>
    </MotionConfig>
  );
}
