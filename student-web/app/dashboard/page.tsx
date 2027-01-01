
"use client";

import { useEffect, useState } from "react";
import {
  getMachines,
  getUpcomingBookings,
  getMachineAvailability,
  createBooking,
  cancelBooking,
} from "../../lib/api";

interface Machine {
  id: string;
  name: string;
  location?: string;
  status?: string;
  effectiveStatus?: string;
}

interface Slot {
  startsAt: string;
  endsAt: string;
  status: string;
  available: boolean;
}

interface Booking {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  machine?: {
    id?: string;
    name?: string;
  };
}

function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function extractArray<T>(data: any): T[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.items)) return data.items;
  return [];
}

export default function DashboardPage() {
  const [token, setToken] = useState("");
  const [studentName, setStudentName] = useState("Student");

  const [machines, setMachines] = useState<Machine[]>([]);
  const [selectedMachine, setSelectedMachine] = useState("");

  const [selectedDate, setSelectedDate] = useState(getToday());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);

  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const savedToken = localStorage.getItem("washslot_access_token");
    const savedUser = localStorage.getItem("washslot_user");

    if (!savedToken) {
      window.location.href = "/login";
      setLoading(false);
      return;
    }

    // Keep a non-null token for use inside async functions.
    const accessToken: string = savedToken;

    setToken(accessToken);

    if (savedUser) {
      try {
        const user = JSON.parse(savedUser);
        setStudentName(user.name || "Student");
      } catch {
        setStudentName("Student");
      }
    }

    async function loadDashboard() {
      try {
        const [machineData, bookingData] = await Promise.all([
          getMachines(accessToken),
          getUpcomingBookings(accessToken),
        ]);

        const machineList = extractArray<Machine>(machineData);
        setMachines(machineList);

        if (machineList.length > 0) {
          setSelectedMachine(machineList[0].id);
        }

        setBookings(extractArray<Booking>(bookingData));
      } catch (err: any) {
        setError(err.message || "Unable to load dashboard.");
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  useEffect(() => {
    if (!token || !selectedMachine || !selectedDate) return;

    async function loadSlots() {
      setSlotsLoading(true);
      setError("");

      try {
        const data = await getMachineAvailability(
          token,
          selectedMachine,
          selectedDate
        );

        setSlots(extractArray<Slot>(data?.slots ?? data));
      } catch (err: any) {
        setSlots([]);
        setError(err.message || "Unable to load available slots.");
      } finally {
        setSlotsLoading(false);
      }
    }

    loadSlots();
  }, [token, selectedMachine, selectedDate]);

  async function refreshBookings() {
    const data = await getUpcomingBookings(token);
    setBookings(extractArray<Booking>(data));
  }

  async function handleBooking(slot: Slot) {
    if (!window.confirm("Do you want to book this laundry slot?")) return;

    setMessage("");
    setError("");

    try {
      await createBooking(token, selectedMachine, slot.startsAt);

      setMessage("Your laundry slot has been booked successfully!");

      await Promise.all([
        refreshBookings(),
        (async () => {
          const data = await getMachineAvailability(
            token,
            selectedMachine,
            selectedDate
          );
          setSlots(extractArray<Slot>(data?.slots ?? data));
        })(),
      ]);
    } catch (err: any) {
      setError(err.message || "Booking failed. Please try again.");
    }
  }

  async function handleCancel(bookingId: string) {
    if (!window.confirm("Are you sure you want to cancel this booking?")) {
      return;
    }

    setMessage("");
    setError("");

    try {
      await cancelBooking(token, bookingId);
      setMessage("Booking cancelled successfully.");

      await refreshBookings();

      const data = await getMachineAvailability(
        token,
        selectedMachine,
        selectedDate
      );

      setSlots(extractArray<Slot>(data?.slots ?? data));
    } catch (err: any) {
      setError(err.message || "Unable to cancel booking.");
    }
  }

  function logout() {
    localStorage.removeItem("washslot_access_token");
    localStorage.removeItem("washslot_refresh_token");
    localStorage.removeItem("washslot_user");
    window.location.href = "/login";
  }

  if (loading) {
    return <main className="dashboard-message">Loading dashboard...</main>;
  }

  return (
    <main className="dashboard">
      <header className="dashboard-header">
        <div>
          <h1>WashSlot</h1>
          <p>Student Laundry Dashboard</p>
        </div>

        <div className="student-info">
          <span>Welcome, {studentName}</span>
          <button onClick={logout} className="logout-button">
            Logout
          </button>
        </div>
      </header>

      <section className="welcome-section">
        <h2>Manage Your Laundry</h2>
        <p>Choose a washing machine, select a date, and book your slot.</p>
      </section>

      {message && <div className="success-message">{message}</div>}
      {error && <div className="error-message">{error}</div>}

      <section className="section-card">
        <h2>Book a Laundry Slot</h2>

        <div className="selection-row">
          <label>
            Select Machine
            <select
              value={selectedMachine}
              onChange={(e) => setSelectedMachine(e.target.value)}
            >
              {machines.map((machine) => (
                <option key={machine.id} value={machine.id}>
                  {machine.name}
                  {machine.location ? ` - ${machine.location}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label>
            Select Date
            <input
              type="date"
              min={getToday()}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </label>
        </div>

        {machines.length === 0 && (
          <p>No washing machines are currently available.</p>
        )}

        {slotsLoading ? (
          <p>Loading time slots...</p>
        ) : (
          <>
            <div className="slot-legend">
              <span>🟢 Available</span>
              <span>🔴 Booked</span>
              <span>⚪ Unavailable</span>
            </div>

            <div className="slots-grid">
              {slots.map((slot) => {
                const available =
                  slot.available && slot.status === "AVAILABLE";

                return (
                  <button
                    key={slot.startsAt}
                    disabled={!available}
                    onClick={() => handleBooking(slot)}
                    className={`slot-button ${
                      available ? "available" : "unavailable"
                    }`}
                  >
                    <strong>{formatTime(slot.startsAt)}</strong>
                    <small>
                      {available ? "Available" : slot.status}
                    </small>
                  </button>
                );
              })}
            </div>

            {slots.length === 0 && (
              <p>No time slots found for this date.</p>
            )}
          </>
        )}
      </section>

      <section className="section-card">
        <h2>My Upcoming Bookings</h2>

        {bookings.length === 0 ? (
          <p>You do not have any upcoming bookings.</p>
        ) : (
          <div className="bookings-list">
            {bookings.map((booking) => (
              <div className="booking-item" key={booking.id}>
                <div>
                  <h3>{booking.machine?.name || "Washing Machine"}</h3>
                  <p>{formatDate(booking.startsAt)}</p>
                  <p>
                    {formatTime(booking.startsAt)} -{" "}
                    {formatTime(booking.endsAt)}
                  </p>
                  <span className="booking-status">
                    {booking.status}
                  </span>
                </div>

                {booking.status === "CONFIRMED" && (
                  <button
                    className="cancel-button"
                    onClick={() => handleCancel(booking.id)}
                  >
                    Cancel Booking
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
