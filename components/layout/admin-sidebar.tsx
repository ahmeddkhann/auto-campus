"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, GraduationCap } from "lucide-react";

import {
  adminDashboardLink,
  adminModules,
  getAdminModule,
  isNavLinkActive,
  primaryModuleForPath,
  type AdminModuleId,
  type AdminNavLink,
} from "@/components/layout/admin-nav";

function NavLinkItem({
  item,
  pathname,
  onNavigate,
}: {
  item: AdminNavLink;
  pathname: string;
  onNavigate: () => void;
}) {
  const Icon = item.icon;
  const active = isNavLinkActive(
    pathname,
    item.href,
    item.exact,
    item.matchPrefix
  );

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
        active
          ? "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
          : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {item.label}
    </Link>
  );
}

export function AdminSidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const pathModuleId = primaryModuleForPath(pathname);
  // "Back" shows the main menu only on the page where it was clicked.
  const [mainMenuPath, setMainMenuPath] = useState<string | null>(null);
  const forceMain = mainMenuPath === pathname;

  const openModuleId: AdminModuleId | null =
    forceMain || !pathModuleId ? null : pathModuleId;
  const openModule = openModuleId ? getAdminModule(openModuleId) : null;

  return (
    <>
      {open ? (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onClose}
        />
      ) : null}

      <aside
        className={`print:hidden fixed inset-y-0 left-0 z-40 flex h-dvh w-64 flex-col overflow-hidden border-r border-zinc-200 bg-white transition-transform dark:border-zinc-800 dark:bg-zinc-950 lg:sticky lg:top-0 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center gap-2 border-b border-zinc-200 px-5 dark:border-zinc-800">
          <GraduationCap className="h-6 w-6 text-blue-600" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">Autocampus</p>
            <p className="text-xs text-zinc-500">
              {openModule ? openModule.label : "Admin panel"}
            </p>
          </div>
        </div>

        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
          {openModule ? (
            <>
              <button
                type="button"
                onClick={() => setMainMenuPath(pathname)}
                className="mb-2 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                Back
              </button>
              {openModule.links.map((item) => (
                <NavLinkItem
                  key={`${openModule.id}-${item.href}-${item.label}`}
                  item={item}
                  pathname={pathname}
                  onNavigate={onClose}
                />
              ))}
            </>
          ) : (
            <>
              <NavLinkItem
                item={adminDashboardLink}
                pathname={pathname}
                onNavigate={onClose}
              />
              {adminModules.map((module) => {
                const Icon = module.icon;
                const active = pathModuleId === module.id && !forceMain;

                return (
                  <Link
                    key={module.id}
                    href={module.href}
                    onClick={onClose}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                        : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {module.label}
                  </Link>
                );
              })}
            </>
          )}
        </nav>
      </aside>
    </>
  );
}
