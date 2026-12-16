import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useNav, useOverlays } from "../data/ui";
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
import { WorkLog } from "../views/WorkLog";

const VIEW_COMPONENTS = { today: Today, inbox: Inbox, dev: Dev, meetings: Meetings, worklog: WorkLog, life: Life };

export function AppShell() {
  const view = useNav((s) => s.view);
  const appearanceOpen = useOverlays((s) => s.appearance);
  const setOverlay = useOverlays((s) => s.set);

  // Paint the saved theme (the boot script already did; this keeps both in step).
  useEffect(() => {
    useAppearance.getState().restore();
  }, []);

  const View = VIEW_COMPONENTS[view];

  return (
    <motion.div
      className="flex min-h-dvh"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6, ease: gentleEase }}
    >
      <Dimmable className="max-md:contents">
        <Sidebar />
      </Dimmable>

      <main className="min-w-0 flex-1 px-6 pt-10 pb-28 sm:px-10 lg:px-14">
        <div className="mx-auto max-w-5xl">
          {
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
          }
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
