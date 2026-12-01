import { ensureSeeded } from "@/db/seed";
import MuGuangDashboard from "@/components/MuGuangDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSeeded();
  return <MuGuangDashboard />;
}
