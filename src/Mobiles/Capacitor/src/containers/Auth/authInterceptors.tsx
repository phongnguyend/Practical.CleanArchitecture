import { toast } from "../../components/Toast/toast";
import type { AxiosInstance } from "axios";
import { getAccessToken, reportUnauthorized } from "./authService";
export default function addAuthInterceptors(client: AxiosInstance) {
  client.interceptors.request.use(async (config) => {
    const token = await getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });
  client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401) {
        void reportUnauthorized(error.config.headers.Authorization);
      } else {
        toast.error("Request failed. Please try again.");
      }
      return Promise.reject(error);
    },
  );
}
