import { redirect } from "next/navigation";

import { RegisterForm } from "@/components/auth/register-form";
import { getSession, googleAuthEnabled } from "@/lib/auth";

export default async function RegisterPage() {
  const session = await getSession();

  if (session?.user?.id) {
    redirect("/dashboard");
  }

  return <RegisterForm showGoogle={googleAuthEnabled} />;
}
