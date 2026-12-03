import { login, logout } from "./authService";

const addAuthInterceptors = (axios) => {
  axios.interceptors.request.use((config) => {
    const tokenCookie = document.cookie
      .split("; ")
      .find((row) => row.startsWith("PHONG-XSRF-TOKEN="));
    if (tokenCookie) {
      config.headers["X-XSRF-TOKEN"] = tokenCookie.slice(
        "PHONG-XSRF-TOKEN=".length,
      );
    }
    return config;
  });
  axios.interceptors.response.use(
    (response) => {
      return response;
    },
    (error) => {
      if (401 === error.response.status) {
        const urlObj = new URL(window.location.href);
        const newURL = urlObj.href.replace(urlObj.origin, "");
        logout();
        login(newURL);
      } else {
        return Promise.reject(error);
      }
    },
  );
};

export default addAuthInterceptors;
