import api from "./AuthService";

export const getOwnerProfile = async () => {
  const response = await api.get("/owner/profile");
  return response.data.data;
};

export const updateOwnerProfile = async (profile) => {
  const response = await api.put("/owner/profile", profile);
  return response.data.data;
};

export const uploadOwnerProfileImage = async (file) => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.put(
    "/owner/profile/image",
    formData
  );

  return response.data;
};