
const API_URL = process.env.NEXT_PUBLIC_API_URL;

export interface Student {
  id: string;
  name: string;
  email: string;
  roomNumber: string;
  role: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: Student;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  if (!API_URL) {
    throw new Error("Backend API URL is not configured.");
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || "Something went wrong. Please try again."
    );
  }

  return data as T;
}

export async function registerStudent(details: {
  name: string;
  email: string;
  password: string;
  roomNumber: string;
}) {
  return request<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(details),
  });
}

export async function loginStudent(details: {
  email: string;
  password: string;
}) {
  return request<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(details),
  });
}

export async function getMachines(token: string) {
  return request<any[]>("/machines", {}, token);
}

export async function getUpcomingBookings(token: string) {
  return request<any[]>("/bookings/mine/upcoming", {}, token);
}

export async function getBookingHistory(token: string) {
  return request<any[]>("/bookings/mine/history", {}, token);
}

export async function createBooking(
  token: string,
  machineId: string,
  startsAt: string
) {
  return request<any>(
    "/bookings",
    {
      method: "POST",
      body: JSON.stringify({ machineId, startsAt }),
    },
    token
  );
}

export async function cancelBooking(token: string, bookingId: string) {
  return request<any>(
    `/bookings/${bookingId}/cancel`,
    { method: "POST" },
    token
  );
}
export async function getMachineAvailability(
  token: string,
  machineId: string,
  date: string
) {
  return request<any>(
    `/machines/${machineId}/availability?date=${date}`,
    {},
    token
  );
}