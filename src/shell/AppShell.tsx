import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CircleNotch } from "@phosphor-icons/react";
import { useNav, useOverlays } from "../data/ui";
import { useData } from "../data/store";
import { useAppearance } from "../appearance/store";
import { AppearanceDrawer } from "../appearance/AppearanceDrawer";
import { Dimmable } from "../components/Dimmable";
import { Toasts } from "../components/Toasts";
import { gentleEase, stagger } from "../lib/motion";
import { MobileNav, Sidebar } from "./Sidebar";
import { QuickCapture } from "./QuickCapture";
import { FocusTitle } from "../views/today/FocusTimer";
import { Today } from "../views/today/Today";
import { Inbox } from "../views/Inbox";
import { Dev } from "../views/dev/Dev";
import { Meetings } from "../views/meetings/Meetings";
import { Life } from "../views/Life";

const VIEW_COMPONENTS = { today: Today, inbox: Inbox, dev: Dev, meetings: Meetings, life: Life };

export function AppShell() {
  const view = useNav((s) => s.view);
  const loaded = useData((s) => s.loaded);
  const appearanceOpen = useOverlays((s) => s.appearance);
  const setOverlay = useOverlays((s) => s.set);

  useEffect(() => {
    useData.getState().load().catch(() => {});
    useAppearance.getState().load().catch(() => {});
    // The routines checklist resets each morning, even if the app stayed open.
    const onVisible = () => {
      if (document.visibilityState === "visible") useData.getState().refreshRoutinesIfNewDay();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(() => useData.getState().refreshRoutinesIfNewDay(), 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, []);

  const View = VIEW_COMPONENTS[view];

  return (
    <motion.div
      key="shell"
      className="flex min-h-dvh"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
      transition={{ duration: 0.6, ease: gentleEase }}
    >
      <Dimmable className="max-md:contents">
        <Sidebar />
      </Dimmable>

      <main className="min-w-0 flex-1 px-6 pt-10 pb-28 sm:px-10 lg:px-14">
        <div className="mx-auto max-w-5xl">
          {!loaded ? (
            <div className="grid h-[60vh] place-items-center text-muted">
              <CircleNotch size={20} weight="light" className="animate-spin" />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={view}
                initial="hidden"
                animate="show"
                exit={{ opacity: 0, y: -4, transition: { duration: 0.15 } }}
                variants={stagger(0.05)}
              >
                <View />
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </main>

      <MobileNav />
      <QuickCapture />
      <AppearanceDrawer open={appearanceOpen} onClose={() => setOverlay({ appearance: false })} />
      <Toasts />
      <FocusTitle />
    </motion.div>
  );
}
