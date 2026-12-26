
import axios from "axios";

const API_BASE_URL = "http://localhost:8080/api";

export const uploadMediaFile = async (file, category) => {
    const formData = new FormData();

    formData.append("file", file);
    formData.append("category", category);

    const response = await axios.post(
        `${API_BASE_URL}/files/upload`,
        formData
    );

    return response.data;
};
