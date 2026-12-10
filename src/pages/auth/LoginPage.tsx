import { Navigate, useNavigate } from "react-router-dom";
import { SignInCard } from "@/components/ui/sign-in-card-2.tsx";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

export default function LoginPage() {
  const { login, isAuthenticated, isLoading } = useCurrentUser();
  const navigate = useNavigate();

  if (!isLoading && isAuthenticated) return <Navigate to="/lobby" replace />;

  return (
    <SignInCard onSignIn={async (username, password) => {
      try {
        await login(username, password);
        navigate("/lobby", { replace: true });
      } catch (error) {
        if (error instanceof ApiError) {
          throw new Error(error.statusCode >= 500
            ? "The sign-in service is temporarily unavailable. Please try again later."
            : error.message);
        }
        if (error instanceof TypeError) {
          throw new Error("Unable to reach the sign-in service. Check your connection and try again.");
        }
        throw new Error("Sign-in could not be completed. Please try again.");
      }
    }} />
  );
}
