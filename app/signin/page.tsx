import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { AuthLayout } from "@/components/AuthLayout";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.onboarded ? "/dashboard" : "/onboarding");
  return (
    <AuthLayout>
      <h1>Welcome back</h1>
      <p className="muted">Sign in to pick up your streak where you left it.</p>
      <AuthForm mode="signin" />
    </AuthLayout>
  );
}
