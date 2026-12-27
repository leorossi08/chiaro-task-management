import { useCallback, useEffect, useState } from "react";

const SIDEBAR_STORAGE_KEY = "chiaro:sidebar";

function readCollapsedState(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "collapsed";
  } catch {
    return false;
  }
}

function writeCollapsedState(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? "collapsed" : "expanded");
  } catch {
    // Ignore storage failures
  }
}

export function useSidebarState() {
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsedState);
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      writeCollapsedState(next);
      return next;
    });
  }, []);

  const expandDesktop = useCallback(() => {
    setCollapsed(false);
    writeCollapsedState(false);
  }, []);

  const openMobile = useCallback(() => setMobileOpen(true), []);
  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const toggleMobile = useCallback(() => setMobileOpen((prev) => !prev), []);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  return {
    collapsed,
    mobileOpen,
    toggleCollapsed,
    expandDesktop,
    openMobile,
    closeMobile,
    toggleMobile,
  };
}
