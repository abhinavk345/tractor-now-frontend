import api from "./AuthService";

const getAuthConfig = () => {
  const token = localStorage.getItem("token");

  return {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  };
};

const unwrap = (payload) =>
  payload?.data ?? payload;

export const createBooking = async (bookingData) => {
  const response = await api.post(
    "/bookings",
    bookingData,
    getAuthConfig()
  );

  return unwrap(response.data);
};

/**
 * Existing backend endpoint:
 * GET /api/bookings/farmer/{farmerId}
 */
export const getFarmerBookings = async (farmerId) => {
  if (!farmerId) {
    throw new Error("Farmer ID is missing. Please sign in again.");
  }

  const response = await api.get(
    `/bookings/farmer/${encodeURIComponent(farmerId)}`,
    getAuthConfig()
  );

  const payload = response.data;

  // Supports either a direct array or a common wrapped API response.
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.content)) return payload.content;

  return [];
};

/**
 * Existing backend endpoint:
 * PUT /api/bookings/{bookingId}/cancel
 */
export const cancelFarmerBooking = async (bookingId) => {
  if (!bookingId) {
    throw new Error("Booking ID is missing.");
  }

  const response = await api.put(
    `/bookings/${encodeURIComponent(bookingId)}/cancel`,
    {},
    getAuthConfig()
  );

  return response.data;
};


/**
 * Confirm booking.
 */
export const confirmOwnerBooking = async (bookingId) => {
  const response = await api.put(
    `/bookings/${encodeURIComponent(bookingId)}/confirm`,
    {},
    getAuthConfig()
  );

  return response.data;
};

/**
 * Cancel/reject booking.
 */
export const rejectOwnerBooking = async (bookingId) => {
  const response = await api.put(
    `/bookings/${encodeURIComponent(bookingId)}/cancel`,
    {},
    getAuthConfig()
  );

  return response.data;
};

/**
 * Mark booking as ongoing.
 */
export const startOwnerBooking = async (bookingId) => {
  const response = await api.put(
    `/bookings/${encodeURIComponent(bookingId)}/ongoing`,
    {},
    getAuthConfig()
  );

  return response.data;
};

/**
 * Mark booking as completed.
 */
export const completeOwnerBooking = async (bookingId) => {
  const response = await api.put(
    `/bookings/${encodeURIComponent(bookingId)}/complete`,
    {},
    getAuthConfig()
  );

  return response.data;
};


export const getOwnerBookings = async () => {
  const response = await api.get(
    "/bookings/owner/me",
    getAuthConfig()
  );

  const payload = response.data;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.content)) return payload.content;

  return [];
};

