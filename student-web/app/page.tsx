
import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-blue-100 flex items-center justify-center px-5 py-10">

      <div className="w-full max-w-3xl bg-white rounded-3xl shadow-2xl overflow-hidden">

        {/* Header */}
        <header className="bg-indigo-700 text-white px-8 py-5 flex justify-between items-center">
          <h2 className="text-2xl font-bold">
            🧺 WashSlot
          </h2>
          <span className="text-sm text-indigo-100">
            Student Portal
          </span>
        </header>

        {/* Main content */}
        <section className="text-center px-7 py-16 sm:px-14">

          <div className="text-7xl mb-6">
            🧺
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold text-gray-800 mb-5">
            Welcome to{" "}
            <span className="text-indigo-600">
              WashSlot
            </span>
          </h1>

          <p className="text-lg text-gray-600 mb-4">
            Smart Hostel Laundry Slot Booking System
          </p>

          <p className="text-gray-500 leading-7 max-w-xl mx-auto mb-10">
            No more waiting in laundry queues! Select your
            preferred washing machine, check available time
            slots, and book your laundry conveniently online.
          </p>

          {/* Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">

            <Link
              href="/login"
              className="bg-indigo-600 text-white px-9 py-4 rounded-xl font-semibold text-lg shadow-md hover:bg-indigo-700 transition"
            >
              Student Login
            </Link>

            <Link
              href="/register"
              className="border-2 border-indigo-600 text-indigo-700 px-9 py-4 rounded-xl font-semibold text-lg hover:bg-indigo-50 transition"
            >
              New Student? Register
            </Link>

          </div>

          {/* Features */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mt-14 text-center">

            <div className="bg-indigo-50 rounded-xl p-5">
              <div className="text-3xl mb-2">🕒</div>
              <h3 className="font-semibold text-gray-800">
                Easy Booking
              </h3>
              <p className="text-sm text-gray-500 mt-2">
                Choose your preferred time slot.
              </p>
            </div>

            <div className="bg-indigo-50 rounded-xl p-5">
              <div className="text-3xl mb-2">🫧</div>
              <h3 className="font-semibold text-gray-800">
                Check Availability
              </h3>
              <p className="text-sm text-gray-500 mt-2">
                View available washing machines.
              </p>
            </div>

            <div className="bg-indigo-50 rounded-xl p-5">
              <div className="text-3xl mb-2">📱</div>
              <h3 className="font-semibold text-gray-800">
                Easy Management
              </h3>
              <p className="text-sm text-gray-500 mt-2">
                Manage or cancel your bookings.
              </p>
            </div>

          </div>

        </section>

        {/* Footer */}
        <footer className="bg-gray-50 border-t text-center px-5 py-5">
          <p className="text-sm text-gray-500">
            © 2027 WashSlot | Making Hostel Laundry Simple
          </p>
        </footer>

      </div>

    </main>
  );
}
