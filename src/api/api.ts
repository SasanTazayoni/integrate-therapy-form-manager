import axios from "axios";
import { expireSession, getToken } from "./authSession";

const rawBase = (import.meta.env.VITE_API_URL as string) || "/";
const base = rawBase.replace(/\/+$/, "") || "/";

export const LOGIN_PATH = "/auth/login";
export const LOGOUT_PATH = "/auth/logout";

const api = axios.create({ baseURL: base });

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(undefined, (error: unknown) => {
  if (
    axios.isAxiosError(error) &&
    error.response?.status === 401 &&
    error.config?.url !== LOGIN_PATH &&
    error.config?.url !== LOGOUT_PATH &&
    error.config?.headers?.Authorization
  ) {
    expireSession();
  }
  return Promise.reject(error);
});

export default api;
