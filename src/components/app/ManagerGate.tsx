import { Navigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import type { ReactNode } from "react";

export function ManagerGate({ children }: { children: ReactNode }) {
  const { isManager, loading } = useAuth();
  if (loading) return null;
  if (!isManager) return <Navigate to="/dashboard" />;
  return <>{children}</>;
}
