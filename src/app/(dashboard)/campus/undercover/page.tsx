import { auth } from "@/lib/auth";
import UndercoverGame from "@/components/game/UndercoverGame";
import { redirect } from "next/navigation";

export const metadata = { title: "Undercover — KAIAVERSITY" };

export default async function UndercoverPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/admissions");
  return <UndercoverGame userName={session.user.name ?? "ZAIA"} />;
}
