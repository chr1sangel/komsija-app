"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "./lib/supabase";

const CATEGORY_OPTIONS = [
  "Home Services",
  "Tutoring & Lessons",
  "Pet Care",
  "Event Help",
  "Tech Support",
  "Transportation",
  "Crafts & Repairs",
  "Fitness & Wellness",
  "Beauty & Personal Care",
  "Other",
];

const PAGE_SIZE = 5;

export default function Home() {
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [services, setServices] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState(""); // string for input
  const [filterCategory, setFilterCategory] = useState("");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [sortOrder, setSortOrder] = useState("desc");
  const [postingError, setPostingError] = useState("");
  const [username, setUsername] = useState("");
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [showPostModal, setShowPostModal] = useState(false);

  const [darkMode, setDarkMode] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  useEffect(() => {
    async function getSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setUser(session?.user ?? null);
      setLoadingUser(false);
      if (session?.user) {
        loadUsername(session.user.id);
      }
    }
    getSession();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        loadUsername(session.user.id);
      } else {
        setUsername("");
      }
    });

    return () => listener?.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    fetchServices();
  }, [filterCategory, searchKeyword, sortOrder, currentPage]);

  // Sync dark mode with <html> class
  useEffect(() => {
    if (darkMode) document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
  }, [darkMode]);

  async function loadUsername(userId) {
    const { data, error } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .single();
    if (!error && data?.username) setUsername(data.username);
  }

  async function fetchServices() {
    let baseQuery = supabase
      .from("services")
      .select(`*, profiles!inner(username, avatar_url)`, { count: "exact" });

    if (filterCategory) {
      baseQuery = baseQuery.eq("category", filterCategory);
    }

    if (searchKeyword.trim()) {
      baseQuery = baseQuery.or(
        `title.ilike.%${searchKeyword.trim()}%,description.ilike.%${searchKeyword.trim()}%`
      );
    }

    const { count, error: countError } = await baseQuery.range(0, 0);
    if (countError) {
      setTotalItems(0);
      console.error("Count error:", countError);
      return;
    }
    setTotalItems(count || 0);

    const from = (currentPage - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, error } = await baseQuery
      .order("created_at", { ascending: sortOrder === "asc" })
      .range(from, to);

    if (!error && data) setServices(data);
    else {
      setServices([]);
      console.error("Fetch services error:", error);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setUser(null);
    setUsername("");
    setTitle("");
    setDescription("");
    setCategory("");
    setPrice("");
    setSearchKeyword("");
    setFilterCategory("");
    setSortOrder("desc");
    setCurrentPage(1);
    router.push("/");
  }

  async function handlePostService(e) {
    e.preventDefault();
    setPostingError("");
    if (!title || !description || !category)
      return setPostingError("All fields are required.");
    if (!price || isNaN(price) || Number(price) < 0)
      return setPostingError("Please enter a valid non-negative price.");
    const { error } = await supabase.from("services").insert([
      {
        title,
        description,
        category,
        price: Number(price),
        user_id: user.id,
        username,
      },
    ]);
    if (error) setPostingError("Failed to post service: " + error.message);
    else {
      setTitle("");
      setDescription("");
      setCategory("");
      setPrice("");
      setCurrentPage(1);
      fetchServices();
      setShowPostModal(false);
    }
  }

  async function handleDeleteService(serviceId) {
    if (!confirm("Are you sure you want to delete this service?")) return;
    const { error } = await supabase
      .from("services")
      .delete()
      .eq("id", serviceId)
      .eq("user_id", user.id);
    if (!error) fetchServices();
  }

  function startEditService(service) {
    setEditingServiceId(service.id);
    setTitle(service.title);
    setDescription(service.description);
    setCategory(service.category);
    setPrice(service.price?.toString() || "");
    setShowPostModal(true);
  }

  async function handleUpdateService(e) {
    e.preventDefault();
    setPostingError("");
    if (!title || !description || !category)
      return setPostingError("All fields are required.");
    if (!price || isNaN(price) || Number(price) < 0)
      return setPostingError("Please enter a valid non-negative price.");
    const { error } = await supabase
      .from("services")
      .update({ title, description, category, price: Number(price) })
      .eq("id", editingServiceId)
      .eq("user_id", user.id);
    if (!error) {
      setTitle("");
      setDescription("");
      setCategory("");
      setPrice("");
      setEditingServiceId(null);
      fetchServices();
      setShowPostModal(false);
    }
  }

  const totalPages = Math.ceil(totalItems / PAGE_SIZE);

  function goToPage(page) {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
  }

  function formatDate(dateString) {
    if (!dateString) return "";
    const options = { year: "numeric", month: "short", day: "numeric" };
    return new Date(dateString).toLocaleDateString(undefined, options);
  }

  if (loadingUser)
    return (
      <p className="text-center text-lg p-4 text-gray-800 bg-white dark:bg-gray-900 dark:text-gray-200 min-h-screen">
        Loading...
      </p>
    );

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-900 py-10 px-4 text-gray-900 dark:text-gray-100 transition-colors duration-300">
      <div className="max-w-4xl mx-auto">
        <header className="flex justify-between items-center mb-10">
          <h1 className="text-4xl font-extrabold tracking-tight">
            Welcome{user ? `, ${username || user.email}` : " to Komšija"}
          </h1>
          <nav className="space-x-3 flex items-center">
            <button
              onClick={() => setDarkMode((dm) => !dm)}
              aria-label="Toggle Dark Mode"
              className="mr-4 rounded-md border border-gray-400 dark:border-gray-600 p-2 hover:bg-gray-200 dark:hover:bg-gray-700 transition"
              title="Toggle Dark Mode"
            >
              {darkMode ? (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6 text-yellow-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 3v1m0 16v1m8.66-8.66h-1M4.34 12h-1m15.07 5.07l-.7-.7M6.34 6.34l-.7-.7m12.02 12.02l-.7-.7M6.34 17.66l-.7-.7M12 5a7 7 0 100 14 7 7 0 000-14z"
                  />
                </svg>
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6 text-gray-800"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                  stroke="none"
                >
                  <path d="M12 3c.132 0 .263.005.393.015a9 9 0 100 17.97 7 7 0 01-7-7 7 7 0 017-7z" />
                </svg>
              )}
            </button>
            {user ? (
              <>
                <button
                  onClick={() => router.push("/profile")}
                  className="rounded-md bg-blue-600 px-5 py-2 text-white font-semibold shadow-md hover:bg-blue-700 transition"
                >
                  Profile
                </button>
                <button
                  onClick={handleSignOut}
                  className="rounded-md bg-red-600 px-5 py-2 text-white font-semibold shadow-md hover:bg-red-700 transition"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <button
                onClick={() => router.push("/login")}
                className="rounded-md bg-blue-600 px-5 py-2 text-white font-semibold shadow-md hover:bg-blue-700 transition"
              >
                Sign In
              </button>
            )}
          </nav>
        </header>

        {user && !showPostModal && (
          <div className="mb-12">
            <button
              onClick={() => {
                setShowPostModal(true);
                setEditingServiceId(null);
                setTitle("");
                setDescription("");
                setCategory("");
                setPrice("");
                setPostingError("");
              }}
              className="bg-green-600 hover:bg-green-700 text-white font-semibold px-6 py-3 rounded-md shadow transition"
            >
              Create Post
            </button>
          </div>
        )}

        {/* Modal for Create/Edit Service */}
        {showPostModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70 p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white dark:bg-gray-800 w-full max-w-3xl rounded-lg shadow-lg overflow-auto max-h-[90vh] p-8 relative">
              <button
                onClick={() => {
                  setShowPostModal(false);
                  setEditingServiceId(null);
                  setTitle("");
                  setDescription("");
                  setCategory("");
                  setPrice("");
                  setPostingError("");
                }}
                aria-label="Close modal"
                className="absolute top-4 right-4 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white text-2xl font-bold"
              >
                &times;
              </button>

              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-6">
                {editingServiceId ? "Edit Service" : "Post a Service"}
              </h2>

              <form
                onSubmit={editingServiceId ? handleUpdateService : handlePostService}
                className="space-y-6"
              >
                <div>
                  <label htmlFor="title" className="block mb-1 font-semibold">
                    Service Title
                  </label>
                  <input
                    id="title"
                    type="text"
                    placeholder="Service Title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-md px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-200"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="description" className="block mb-1 font-semibold">
                    Service Description
                  </label>
                  <textarea
                    id="description"
                    placeholder="Service Description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-md px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-200"
                    rows={4}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="category" className="block mb-1 font-semibold">
                    Category
                  </label>
                  <select
                    id="category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-md px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-200"
                    required
                  >
                    <option value="">Select Category</option>
                    {CATEGORY_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="price" className="block mb-1 font-semibold">
                    Price (MKD)
                  </label>
                  <input
                    id="price"
                    type="number"
                    placeholder="50.00"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    min="0"
                    step="0.01"
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-md px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-200"
                    required
                  />
                </div>

                {postingError && (
                  <p className="text-red-600 font-semibold">{postingError}</p>
                )}

                <div className="flex space-x-4">
                  <button
                    type="submit"
                    className="bg-green-600 hover:bg-green-700 text-white font-semibold px-6 py-3 rounded-md shadow transition"
                  >
                    {editingServiceId ? "Update" : "Post"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPostModal(false);
                      setEditingServiceId(null);
                      setTitle("");
                      setDescription("");
                      setCategory("");
                      setPrice("");
                      setPostingError("");
                    }}
                    className="bg-gray-500 hover:bg-gray-600 text-white font-semibold px-6 py-3 rounded-md shadow transition"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <section className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap gap-3">
            <select
              value={filterCategory}
              onChange={(e) => {
                setFilterCategory(e.target.value);
                setCurrentPage(1);
              }}
              className="border border-gray-300 dark:border-gray-600 rounded-md px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-200"
            >
              <option value="">All Categories</option>
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value);
                setCurrentPage(1);
              }}
              className="border border-gray-300 dark:border-gray-600 rounded-md px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-200"
            >
              <option value="desc">Newest First</option>
              <option value="asc">Oldest First</option>
            </select>
          </div>

          <input
            type="text"
            placeholder="Search by keyword..."
            value={searchKeyword}
            onChange={(e) => {
              setSearchKeyword(e.target.value);
              setCurrentPage(1);
            }}
            className="border border-gray-300 dark:border-gray-600 rounded-md px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-200 w-full sm:w-64"
          />
        </section>

        <section>
          {services.length === 0 ? (
            <p className="text-gray-600 dark:text-gray-400 text-center">No services found.</p>
          ) : (
            <ul className="space-y-6">
              {services.map((service) => (
                <li
                  key={service.id}
                  className="bg-white dark:bg-gray-800 shadow-md rounded-lg p-6 flex flex-col sm:flex-row sm:justify-between sm:items-start space-y-4 sm:space-y-0"
                >
                  <div className="flex flex-col flex-1 space-y-2">
                    <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                      {service.title}
                    </h3>
                    <p className="text-gray-800 dark:text-gray-300">{service.description}</p>
                    <p className="text-sm italic text-gray-500 dark:text-gray-400">
                      Category: {service.category}
                    </p>
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                      Price: {service.price?.toFixed(2) ?? "0.00"} MKD
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500">
                      Posted on: {formatDate(service.created_at)}
                    </p>
                    <div className="flex items-center space-x-3 mt-2">
                      {service.profiles?.avatar_url ? (
                        <img
                          src={service.profiles.avatar_url}
                          alt={`${service.profiles.username || "User"}'s avatar`}
                          className="w-10 h-10 rounded-full object-cover border border-gray-300 dark:border-gray-600"
                        />
                      ) : (
                        <div
                          title="No avatar"
                          className="w-10 h-10 rounded-full bg-gray-300 dark:bg-gray-600 flex items-center justify-center text-xs text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-gray-600"
                        >
                          ?
                        </div>
                      )}
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        Posted by: {service.profiles?.username || "Unknown"}
                      </span>
                    </div>
                  </div>
                  {user?.id === service.user_id && (
                    <div className="flex flex-col space-y-2 sm:space-y-4 sm:ml-6">
                      <button
                        onClick={() => startEditService(service)}
                        className="bg-yellow-500 hover:bg-yellow-600 text-white rounded-md px-4 py-2 shadow transition"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteService(service.id)}
                        className="bg-red-600 hover:bg-red-700 text-white rounded-md px-4 py-2 shadow transition"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {totalPages > 1 && (
          <nav
            className="flex justify-center mt-8 space-x-2"
            aria-label="Pagination"
          >
            <button
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md disabled:opacity-50 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
            >
              Previous
            </button>

            {[...Array(totalPages)].map((_, i) => {
              const page = i + 1;
              return (
                <button
                  key={page}
                  onClick={() => goToPage(page)}
                  className={`px-4 py-2 border rounded-md transition ${
                    page === currentPage
                      ? "bg-blue-600 text-white border-blue-600"
                      : "border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700"
                  }`}
                >
                  {page}
                </button>
              );
            })}

            <button
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md disabled:opacity-50 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </main>
  );
}
