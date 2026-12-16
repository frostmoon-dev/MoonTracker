import { useState, type FormEvent } from "react";
import { motion, useAnimate } from "motion/react";
import { ArrowRight, CircleNotch, Moon } from "@phosphor-icons/react";
import { ApiError } from "../lib/api";
import { fadeUp, gentleEase, shakeKeyframes, stagger } from "../lib/motion";
import { fmtLongDate, greeting } from "../lib/time";
import { unlock } from "./session";

export function LockScreen() {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [scope, animate] = useAnimate();
  const now = new Date();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await unlock(password);
    } catch (err) {
      setBusy(false);
      setPassword("");
      if (err instanceof ApiError && err.status === 401) {
        setMessage("Not quite. Try once more.");
        animate(scope.current, shakeKeyframes, { duration: 0.42, ease: "easeInOut" });
      } else if (err instanceof ApiError && err.message.includes("APP_PASSWORD_HASH")) {
        setMessage("No password is set yet. Run npm run hash-password and add it to .env.");
      } else {
        setMessage(err instanceof Error ? err.message : "The vault could not be reached.");
      }
    }
  }

  return (
    <motion.main
      key="lock"
      className="grid min-h-dvh place-items-center bg-canvas px-6"
      exit={{ opacity: 0, scale: 0.97, filter: "blur(2px)", transition: { duration: 0.5, ease: gentleEase } }}
    >
      <motion.div initial="hidden" animate="show" variants={stagger(0.07, 0.1)} className="flex w-full max-w-sm flex-col items-center text-center">
        <motion.span variants={fadeUp} className="mb-6 grid size-11 place-items-center rounded-full border border-hairline-accent text-accent">
          <Moon size={20} weight="light" />
        </motion.span>
        <motion.h1 variants={fadeUp} className="text-4xl italic">
          {greeting(now.getHours())}
        </motion.h1>
        <motion.p variants={fadeUp} className="mt-2 font-display italic text-muted">
          {fmtLongDate(now)}
        </motion.p>

        <motion.form variants={fadeUp} onSubmit={submit} className="mt-10 w-full">
          <div ref={scope} className="flex items-center gap-2">
            <label htmlFor="vault-password" className="sr-only">
              Password
            </label>
            <input
              id="vault-password"
              type="password"
              autoComplete="current-password"
              autoFocus
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field field-pill flex-1 text-[15px]"
            />
            <button
              type="submit"
              disabled={busy || !password}
              aria-label="Unlock"
              className="pill pill-primary grid size-[46px] shrink-0 place-items-center p-0"
            >
              {busy ? <CircleNotch size={18} className="animate-spin" /> : <ArrowRight size={18} weight="regular" />}
            </button>
          </div>
          <p role="status" className="mt-4 min-h-5 text-sm text-muted">
            {message}
          </p>
        </motion.form>
      </motion.div>
    </motion.main>
  );
}
