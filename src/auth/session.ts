import { api } from "../lib/api";
import { useSession } from "../data/ui";

export async function checkSession() {
  try {
    const { unlocked } = await api<{ unlocked: boolean }>("/auth/session");
    useSession.setState({ status: unlocked ? "unlocked" : "locked" });
  } catch {
    useSession.setState({ status: "locked" });
  }
}

export async function unlock(password: string) {
  await api("/auth/unlock", { method: "POST", body: { password } });
  useSession.setState({ status: "unlocked" });
}

export async function lock() {
  await api("/auth/lock", { method: "POST" }).catch(() => {});
  useSession.setState({ status: "locked" });
}
