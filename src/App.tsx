import { useEffect } from "react";
import { AnimatePresence } from "motion/react";
import { useSession } from "./data/ui";
import { setLockedHandler } from "./lib/api";
import { checkSession } from "./auth/session";
import { LockScreen } from "./auth/LockScreen";
import { AppShell } from "./shell/AppShell";

setLockedHandler(() => useSession.setState({ status: "locked" }));

export function App() {
  const status = useSession((s) => s.status);
  useEffect(() => {
    checkSession();
  }, []);

  return (
    <AnimatePresence mode="wait">
      {status === "locked" && <LockScreen key="lock" />}
      {status === "unlocked" && <AppShell key="shell" />}
    </AnimatePresence>
  );
}
