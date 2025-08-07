"use client";

import React, { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmationMsg, setConfirmationMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  // Password strength for signup
  function getPasswordStrength(pw: string) {
    if (!pw) return "";
    if (pw.length < 6) return "Weak";
    if (pw.match(/[A-Z]/) && pw.match(/[0-9]/) && pw.length >= 8)
      return "Strong";
    return "Medium";
  }

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setConfirmationMsg("");
    setLoading(true);

    if (isResettingPassword) {
      // Send reset email
      if (!email) {
        setErrorMsg("Please enter your email to reset password.");
        setLoading(false);
        return;
      }
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });
      setLoading(false);
      if (error) {
        setErrorMsg(error.message);
      } else {
        setConfirmationMsg("Check your email for password reset instructions.");
        setIsResettingPassword(false); // Hide reset mode after sending
      }
      return;
    }

    // Normal sign in
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    router.push("/");
  }

  async function handleSignUp(e: FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setConfirmationMsg("");
    if (!username) {
      setErrorMsg("Username is required to sign up");
      return;
    }
    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters");
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });

    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setConfirmationMsg("Check your email for confirmation.");

    // Polling session to create profile and redirect
    const sessionCheck = setInterval(async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        clearInterval(sessionCheck);
        await supabase.from("profiles").upsert({ id: session.user.id, username });
        router.push("/");
      }
    }, 1000);
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-100 px-4 text-gray-900">
      <div className="max-w-md w-full bg-white p-6 rounded shadow">
        {/* Small logo */}
        <div className="flex justify-center mb-6">
          <img
            src="/logo192.png" // Replace with your logo path
            alt="Logo"
            className="h-12 w-12 rounded-full"
          />
        </div>

        <h1 className="text-2xl font-bold text-center mb-4">
          {mode === "login"
            ? isResettingPassword
              ? "Reset Password"
              : "Log In"
            : "Sign Up"}
        </h1>

        <form
          className="space-y-4"
          onSubmit={mode === "login" ? handleSignIn : handleSignUp}
        >
          <input
            type="email"
            placeholder="Email"
            className="w-full border px-3 py-2 rounded"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={loading}
          />

          {mode === "signup" && (
            <input
              type="text"
              placeholder="Username"
              className="w-full border px-3 py-2 rounded"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              disabled={loading}
            />
          )}

          {!isResettingPassword && (
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                className="w-full border px-3 py-2 rounded"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required={mode !== "login" ? true : !isResettingPassword}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword((show) => !show)}
                className="absolute right-3 top-2 text-sm text-blue-600 hover:text-blue-800"
                tabIndex={-1}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          )}

          {mode === "signup" && password && !isResettingPassword && (
            <p
              className={`text-sm ${
                getPasswordStrength(password) === "Weak"
                  ? "text-red-600"
                  : getPasswordStrength(password) === "Strong"
                  ? "text-green-600"
                  : "text-yellow-600"
              }`}
            >
              Password strength: {getPasswordStrength(password)}
            </p>
          )}

          {errorMsg && (
            <p className="text-red-600 text-sm text-center">{errorMsg}</p>
          )}
          {confirmationMsg && (
            <p className="text-green-600 text-sm text-center">{confirmationMsg}</p>
          )}

          <button
            type="submit"
            className={`w-full py-2 rounded text-white ${
              loading
                ? "bg-blue-400 cursor-not-allowed"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
            disabled={loading}
          >
            {loading
              ? mode === "login"
                ? isResettingPassword
                  ? "Sending..."
                  : "Logging in..."
                : "Signing up..."
              : mode === "login"
              ? isResettingPassword
                ? "Send Reset Email"
                : "Log In"
              : "Sign Up"}
          </button>
        </form>

        {/* Forgot password link and cancel button only on login mode */}
        {mode === "login" && !loading && (
          <div className="text-center mt-3 space-x-3">
            {!isResettingPassword ? (
              <button
                onClick={() => {
                  setIsResettingPassword(true);
                  setErrorMsg("");
                  setConfirmationMsg("");
                  setPassword("");
                }}
                className="text-sm text-blue-600 hover:text-blue-800"
                type="button"
              >
                Forgot password?
              </button>
            ) : (
              <button
                onClick={() => {
                  setIsResettingPassword(false);
                  setErrorMsg("");
                  setConfirmationMsg("");
                }}
                className="text-sm text-red-600 hover:text-red-800"
                type="button"
              >
                Cancel Reset
              </button>
            )}
          </div>
        )}

        {/* Mode switch */}
        <p className="text-center text-sm mt-6">
          {mode === "login" ? (
            <>
              Don't have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setErrorMsg("");
                  setConfirmationMsg("");
                  setIsResettingPassword(false);
                }}
                className="text-blue-600"
              >
                Sign Up
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMsg("");
                  setConfirmationMsg("");
                  setIsResettingPassword(false);
                }}
                className="text-blue-600"
              >
                Log In
              </button>
            </>
          )}
        </p>
      </div>
    </main>
  );
}
