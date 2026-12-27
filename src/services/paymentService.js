
// import api from "./AuthService";

// const getHeaders = () => {
//   const token = localStorage.getItem("token");

//   if (!token) {
//     throw new Error("Please log in again.");
//   }

//   return {
//     Authorization: `Bearer ${token}`,
//   };
// };

// export const getPaymentByBooking = async (bookingId) => {
//   const response = await api.get(
//     `/payments/mock/booking/${bookingId}`,
//     { headers: getHeaders() }
//   );

//   return response.data?.data ?? response.data;
// };


import api from "./AuthService";

export const getPaymentByBooking = async (bookingId) => {
  const response = await api.get(
    `/payments/mock/booking/${bookingId}`
  );
  return response.data;
};

export const simulatePaymentSuccess = async (paymentId) => {
  const response = await api.post(
    `/payments/mock/${paymentId}/simulate-success`
  );
  return response.data;
};