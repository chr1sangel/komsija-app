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
  const [servicesLoading, setServicesLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [sortOrder, setSortOrder] = useState("desc");
  const [postingError, setPostingError] = useState("");
  const [username, setUsername] = useState("");
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [showPostModal, setShowPostModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCategory, searchKeyword, sortOrder, currentPage]);

  async function loadUsername(userId) {
    const { data, error } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .single();
    if (!error && data?.username) setUsername(data.username);
  }

  async function fetchServices() {
    setServicesLoading(true);

    // Count query to get total items for pagination
    let countQuery = supabase
      .from("services")
      .select("*", { count: "exact", head: true });

    if (filterCategory) {
      countQuery = countQuery.eq("category", filterCategory);
    }

    if (searchKeyword.trim()) {
      countQuery = countQuery.or(
        `title.ilike.%${searchKeyword.trim()}%,description.ilike.%${searchKeyword.trim()}%`
      );
    }

    const { count, error: countError } = await countQuery;
    if (countError) {
      console.error("Count error:", countError);
      setTotalItems(0);
      setServicesLoading(false);
      return;
    }
    setTotalItems(count || 0);

    // Data query
    let dataQuery = supabase
      .from("services")
      .select("*, profiles!inner(username, avatar_url)")
      .order("created_at", { ascending: sortOrder === "asc" });

    if (filterCategory) {
      dataQuery = dataQuery.eq("category", filterCategory);
    }

    if (searchKeyword.trim()) {
      dataQuery = dataQuery.or(
        `title.ilike.%${searchKeyword.trim()}%,description.ilike.%${searchKeyword.trim()}%`
      );
    }

    const from = (currentPage - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, error } = await dataQuery.range(from, to);

    if (!error && data) {
      setServices(data);
    } else {
      console.error("Fetch services error:", error);
      setServices([]);
    }

    setServicesLoading(false);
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
    if (!username)
      return setPostingError("Your profile must have a username to post a service.");

    setSubmitting(true);
    const { error } = await supabase.from("services").insert([
      {
        title,
        description,
        category,
        price: Number(price),
        user_id: user.id,
        username: username,
      },
    ]);
    setSubmitting(false);

    if (error) {
      setPostingError("Failed to post service: " + error.message);
    } else {
      resetForm();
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

    setSubmitting(true);
    const { error } = await supabase
      .from("services")
      .update({ title, description, category, price: Number(price) })
      .eq("id", editingServiceId)
      .eq("user_id", user.id);
    setSubmitting(false);

    if (!error) {
      resetForm();
      fetchServices();
      setShowPostModal(false);
    }
  }

  function resetForm() {
    setTitle("");
    setDescription("");
    setCategory("");
    setPrice("");
    setPostingError("");
    setEditingServiceId(null);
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
      <p className="text-center text-lg p-4 text-gray-700 bg-white min-h-screen flex items-center justify-center font-medium">
        Loading...
      </p>
    );

  return (
    <main className="min-h-screen bg-gray-100 py-10 px-6 text-gray-900 font-sans">
      <div className="max-w-4xl mx-auto">
        <header className="flex flex-col sm:flex-row justify-between items-center mb-10 gap-4">
          <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">
            Welcome{user ? `, ${username || user.email}` : " to Komšija"}
          </h1>
          <nav className="space-x-3 flex flex-wrap justify-center">
            {user ? (
              <>
                <button
                  onClick={() => router.push("/profile")}
                  className="rounded-md bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                  aria-label="Go to profile"
                  title="Go to Profile"
                >
                  Profile
                </button>
                <button
                  onClick={handleSignOut}
                  className="rounded-md bg-red-500 hover:bg-red-600 text-white px-5 py-2 font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-red-400 transition"
                  aria-label="Sign out"
                  title="Sign Out"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <button
                onClick={() => router.push("/login")}
                className="rounded-md bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                aria-label="Sign in"
                title="Sign In"
              >
                Sign In
              </button>
            )}
          </nav>
        </header>

        {user && !editingServiceId && (
          <div className="mb-8 flex justify-end">
            <button
              onClick={() => {
                resetForm();
                setShowPostModal(true);
              }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-3 rounded-lg shadow-md transition focus:outline-none focus:ring-2 focus:ring-indigo-500"
              aria-label="Create new service post"
              title="Create Post"
            >
              + Create Post
            </button>
          </div>
        )}

        {/* POST SERVICE MODAL */}
        {user && showPostModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40 px-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl p-8 relative">
              <button
                onClick={() => {
                  resetForm();
                  setShowPostModal(false);
                }}
                className="absolute top-4 right-4 text-gray-600 hover:text-gray-900 text-3xl font-bold focus:outline-none"
                aria-label="Close modal"
              >
                &times;
              </button>

              <h2
                id="modal-title"
                className="text-2xl font-semibold mb-6 text-gray-900"
              >
                {editingServiceId ? "Edit Service" : "Post a Service"}
              </h2>

              <form
                onSubmit={editingServiceId ? handleUpdateService : handlePostService}
                className="space-y-6"
              >
                <div>
                  <label htmlFor="title" className="block font-semibold mb-2 text-gray-700">
                    Service Title
                  </label>
                  <input
                    id="title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    className="w-full border border-gray-300 rounded-lg px-5 py-3 text-gray-800 text-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                    placeholder="e.g. Lawn Mowing"
                  />
                </div>

                <div>
                  <label htmlFor="description" className="block font-semibold mb-2 text-gray-700">
                    Description
                  </label>
                  <textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={5}
                    required
                    className="w-full border border-gray-300 rounded-lg px-5 py-3 text-gray-800 text-lg leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500 transition resize-none"
                    placeholder="Provide details about your service"
                  />
                </div>

                <div>
                  <label htmlFor="category" className="block font-semibold mb-2 text-gray-700">
                    Category
                  </label>
                  <select
                    id="category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                    className="w-full border border-gray-300 rounded-lg px-5 py-3 text-gray-800 text-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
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
                  <label htmlFor="price" className="block font-semibold mb-2 text-gray-700">
                    Price (MKD)
                  </label>
                  <input
                    id="price"
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    min="0"
                    step="0.01"
                    required
                    className="w-full border border-gray-300 rounded-lg px-5 py-3 text-gray-800 text-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                    placeholder="e.g. 500"
                  />
                </div>

                {postingError && (
                  <p className="text-red-600 font-semibold mt-1">{postingError}</p>
                )}

                <div className="flex justify-end space-x-4 mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setShowPostModal(false);
                    }}
                    className="bg-gray-300 hover:bg-gray-400 text-gray-800 px-6 py-3 rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-gray-400 transition"
                    aria-label="Cancel posting"
                    title="Cancel"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className={`bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-green-500 transition ${
                      submitting ? "opacity-60 cursor-not-allowed" : ""
                    }`}
                    aria-label={editingServiceId ? "Update service" : "Post service"}
                    title={editingServiceId ? "Update" : "Post"}
                  >
                    {editingServiceId ? "Update" : "Post"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* FILTERS */}
        <section className="mb-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-wrap gap-3">
            <select
              value={filterCategory}
              onChange={(e) => {
                setFilterCategory(e.target.value);
                setCurrentPage(1);
              }}
              className="border border-gray-300 rounded-lg px-5 py-3 text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
              aria-label="Filter by category"
              title="Filter by category"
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
              className="border border-gray-300 rounded-lg px-5 py-3 text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
              aria-label="Sort order"
              title="Sort order"
            >
              <option value="desc">Newest First</option>
              <option value="asc">Oldest First</option>
            </select>
          </div>

          <input
            type="search"
            placeholder="Search by keyword..."
            value={searchKeyword}
            onChange={(e) => {
              setSearchKeyword(e.target.value);
              setCurrentPage(1);
            }}
            className="border border-gray-300 rounded-lg px-5 py-3 w-full sm:w-64 text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
            aria-label="Search services"
            title="Search services"
          />
        </section>

        {/* SERVICES LIST */}
        <section>
          {servicesLoading ? (
            <p className="text-gray-600 text-center py-20 text-lg font-medium">
              Loading services...
            </p>
          ) : services.length === 0 ? (
            <p className="text-gray-600 text-center py-20 text-lg font-medium">
              No services found.
            </p>
          ) : (
            <ul className="space-y-8">
              {services.map((service) => (
                <li
                  key={service.id}
                  className="bg-white rounded-xl shadow-md p-6 sm:p-8 flex flex-col sm:flex-row justify-between hover:shadow-lg transition-shadow group"
                >
                  <div className="flex-1 space-y-4">
                    <h3 className="text-2xl font-semibold text-gray-900 leading-snug">
                      {service.title}
                    </h3>
                    <p className="text-gray-800 text-lg leading-relaxed whitespace-pre-line">
                      {service.description}
                    </p>
                    <div className="flex flex-wrap gap-6 text-sm text-gray-500 italic font-medium">
                      <span>Category: {service.category}</span>
                      <span>Price: {service.price?.toFixed(2) ?? "0.00"} MKD</span>
                      <span>Posted on: {formatDate(service.created_at)}</span>
                    </div>

                    <div className="flex items-center space-x-3 mt-4">
                      {service.profiles?.avatar_url ? (
                        <img
                          src={service.profiles.avatar_url}
                          alt={`${service.profiles.username || "User"}'s avatar`}
                          onError={(e) => (e.currentTarget.src = "/default-avatar.png")}
                          className="w-10 h-10 rounded-full object-cover border border-gray-300 shadow-sm"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center text-sm text-gray-600 border border-gray-300 shadow-sm select-none">
                          ?
                        </div>
                      )}
                      <span className="text-gray-700 font-semibold flex items-center gap-2 select-text">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-4 w-4 text-indigo-500"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M5.121 17.804A4.992 4.992 0 0112 15a4.992 4.992 0 016.879 2.804M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                        </svg>
                        Posted by: {service.profiles?.username || "Unknown"}
                      </span>
                    </div>
                  </div>

                  {user?.id === service.user_id && (
                    <div className="flex sm:flex-col gap-3 sm:gap-4 sm:ml-10 mt-6 sm:mt-0">
                      <button
                        onClick={() => startEditService(service)}
                        className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200 rounded-lg px-5 py-2 font-semibold shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 transition"
                        aria-label={`Edit service: ${service.title}`}
                        title="Edit Service"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteService(service.id)}
                        className="bg-red-100 text-red-700 hover:bg-red-200 rounded-lg px-5 py-2 font-semibold shadow-sm focus:outline-none focus:ring-2 focus:ring-red-400 transition"
                        aria-label={`Delete service: ${service.title}`}
                        title="Delete Service"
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

        {/* PAGINATION */}
        {totalPages > 1 && (
          <nav
            className="flex justify-center mt-12 space-x-3"
            aria-label="Pagination Navigation"
          >
            <button
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1}
              className="px-5 py-2 border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
              aria-disabled={currentPage === 1}
              aria-label="Previous page"
              title="Previous Page"
            >
              &larr; Prev
            </button>
            {[...Array(totalPages)].map((_, i) => {
              const page = i + 1;
              return (
                <button
                  key={page}
                  onClick={() => goToPage(page)}
                  aria-current={page === currentPage ? "page" : undefined}
                  className={`px-5 py-2 border rounded-lg transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    page === currentPage
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "border-gray-300 hover:bg-gray-200"
                  }`}
                  aria-label={`Go to page ${page}`}
                  title={`Page ${page}`}
                >
                  {page}
                </button>
              );
            })}
            <button
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="px-5 py-2 border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
              aria-disabled={currentPage === totalPages}
              aria-label="Next page"
              title="Next Page"
            >
              Next &rarr;
            </button>
          </nav>
        )}
      </div>
    </main>
  );
}
