import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { getSession, googleAuthEnabled } from "@/lib/auth";

export default async function LoginPage() {
  const session = await getSession();

  if (session?.user?.id) {
    redirect("/dashboard");
  }

  return <LoginForm showGoogle={googleAuthEnabled} />;
}
