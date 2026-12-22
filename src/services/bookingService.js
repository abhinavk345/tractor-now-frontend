import api from "./AuthService";

const getAuthConfig = () => {
  const token = localStorage.getItem("token");

  return {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  };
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
