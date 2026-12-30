export const getCurrentLocation = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Location is not supported."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const { latitude, longitude } = coords;

          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${latitude}&lon=${longitude}`
          );

          if (!response.ok) {
            throw new Error("Address lookup failed.");
          }

          const data = await response.json();
          const address = data.address || {};

          resolve({
            latitude,
            longitude,
            village:
              address.village ||
              address.town ||
              address.hamlet ||
              address.suburb ||
              address.city ||
              "",
            district:
              address.state_district ||
              address.county ||
              address.district ||
              "",
            state: address.state || "",
            pincode: (address.postcode || "")
              .replace(/\D/g, "")
              .slice(0, 6),
          });
        } catch (error) {
          reject(error);
        }
      },
      reject,
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      }
    );
  });