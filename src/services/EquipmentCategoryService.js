import api from "./AuthService";

export const getEquipmentCategories = async () => {
    const response = await api.get("/equipment-category-images");
    return response.data;
};

export const createEquipmentCategory = async ({
    name,
    image,
    displayOrder
}) => {
    const formData = new FormData();

    formData.append("name", name.trim());
    formData.append("image", image);

    if (displayOrder !== "" && displayOrder !== null) {
        formData.append("displayOrder", displayOrder);
    }

    const response = await api.post(
        "/equipment-category-images",
        formData
    );

    return response.data;
};