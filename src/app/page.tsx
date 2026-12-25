import { requireViewer } from "@/auth/viewer-gate";
import { DashboardShell } from "@/features/dashboard/dashboard-shell";

export default async function DashboardPage() {
  await requireViewer();

  return <DashboardShell />;
}
