import { getLang } from "@/lib/i18n.server";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return <LoginForm lang={await getLang()} enlaceVencido={error === "auth"} />;
}
