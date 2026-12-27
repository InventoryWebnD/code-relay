import type { Metadata } from "next";
import Login from "@/components/dash/Login";

export const metadata: Metadata = {
  title: "Finalist sign in | Code Relay 5.0",
  description: "Sign in to your Code Relay 5.0 dashboard with your team username.",
};

export default function LoginPage() {
  return <Login />;
}
