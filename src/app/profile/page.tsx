"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useRouter } from "next/navigation";

export default function ProfilePage() {
  const [user, setUser] = useState(null);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();

  useEffect(() => {
    async function fetchProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }

      setUser(user);
      setEmail(user.email || "");

      const { data, error } = await supabase
        .from("profiles")
        .select("username, avatar_url")
        .eq("id", user.id)
        .single();

      if (!error && data) {
        setUsername(data.username);
        setAvatarUrl(data.avatar_url);
      }
    }

    fetchProfile();
  }, [router]);

  async function updateProfile() {
    if (!user) return;

    const { error } = await supabase
      .from("profiles")
      .upsert({ id: user.id, username, avatar_url: avatarUrl });

    if (error) {
      console.error("Error updating profile:", error);
      setMessage("Error saving changes.");
    } else {
      setMessage("Profile updated successfully.");
      setTimeout(() => setMessage(""), 3000);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/");
  }

  async function uploadAvatar(event: any) {
    try {
      setUploading(true);
      const file = event.target.files[0];
      if (!file || !user) return;

      const fileExt = file.name.split(".").pop();
      const fileName = `${user.id}.${fileExt}`;
      const filePath = `${fileName}`;

      let { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
      setAvatarUrl(data.publicUrl);
    } catch (error) {
      console.error("Error uploading avatar:", error);
    } finally {
      setUploading(false);
    }
  }

return (
  <main className="min-h-screen bg-gray-50 py-12 px-4">
    <div className="max-w-md mx-auto bg-white rounded-2xl shadow-lg p-8 space-y-6 border border-gray-200 relative">

      {/* Back to Home Button */}
      <button
        onClick={() => router.push("/")}
        className="absolute top-4 right-4 text-blue-600 hover:text-blue-800 font-medium text-sm"
      >
        ← Back to Home
      </button>

      <h1 className="text-3xl font-semibold text-center text-gray-900">
        Your Profile
      </h1>

      {/* Avatar */}
      <div className="flex flex-col items-center gap-3">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt="Avatar"
            className="w-24 h-24 rounded-full object-cover border border-gray-300"
          />
        ) : (
          <div className="w-24 h-24 rounded-full bg-gray-300 flex items-center justify-center text-gray-600 text-sm">
            No Avatar
          </div>
        )}

        <label className="cursor-pointer inline-block bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 px-4 rounded-lg transition">
          {uploading ? "Uploading..." : "Upload Avatar"}
          <input
            type="file"
            accept="image/*"
            onChange={uploadAvatar}
            disabled={uploading}
            className="hidden"
          />
        </label>
      </div>

      {/* Username */}
      <div>
        <label className="block text-sm font-medium text-gray-700">
          Username
        </label>
        <input
          type="text"
          className="mt-1 w-full border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
      </div>

      {/* Email */}
      <div>
        <label className="block text-sm font-medium text-gray-700">
          Email
        </label>
        <input
          type="text"
          className="mt-1 w-full border border-gray-200 px-3 py-2 rounded-lg bg-gray-100 text-gray-800 cursor-not-allowed"
          value={email}
          disabled
        />
      </div>

      {/* Save Button */}
      <button
        onClick={updateProfile}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg font-medium transition"
      >
        Save Changes
      </button>

      {/* Sign Out */}
      <button
        onClick={handleSignOut}
        className="w-full bg-red-500 hover:bg-red-600 text-white py-2 rounded-lg font-medium transition"
      >
        Sign Out
      </button>

      {/* Message */}
      {message && (
        <div className="text-center text-sm text-green-600 mt-2">
          {message}
        </div>
      )}
    </div>
  </main>
);

}
