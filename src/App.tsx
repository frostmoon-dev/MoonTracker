import { AppShell } from "./shell/AppShell";

/* No lock screen: the app and its data live only in this browser. */
export function App() {
  return <AppShell />;
}
