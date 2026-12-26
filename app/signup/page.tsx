import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { AuthLayout } from "@/components/AuthLayout";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignUpPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.onboarded ? "/dashboard" : "/onboarding");
  return (
    <AuthLayout>
      <h1>Start your cadence</h1>
      <p className="muted">Create an account, then build your calorie plan in about a minute.</p>
      <AuthForm mode="signup" />
    </AuthLayout>
  );
}
