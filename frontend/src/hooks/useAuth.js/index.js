import { useState, useEffect, useRef } from "react";
import { useHistory } from "react-router-dom";
import { setSocketToken, subscribe } from "../../services/socket-io";

import { toast } from "react-toastify";

import { i18n } from "../../translate/i18n";
import api from "../../services/api";
import toastError from "../../errors/toastError";

function saveToken(token) {
	if (token) localStorage.setItem("token", JSON.stringify(token));
	else localStorage.removeItem("token");
	setSocketToken(token);
}

const useAuth = () => {
	const history = useHistory();
	const [isAuth, setIsAuth] = useState(false);
	const [loading, setLoading] = useState(true);
	const [user, setUser] = useState({});
	const session = useRef(0);

	useEffect(() => {
		let mounted = true;
		let refresh;
		const request = api.interceptors.request.use(config => {
			config.sessionGeneration = session.current;
			const token = localStorage.getItem("token");
			if (token) config.headers.set("Authorization", `Bearer ${JSON.parse(token)}`);
			return config;
		});

		const refreshSession = () => {
			if (!refresh) {
				const generation = session.current;
				refresh = api.post("/auth/refresh_token").then(({ data }) => {
					if (!mounted || session.current !== generation || !localStorage.getItem("token")) return;
					saveToken(data.token);
					return data;
				}).finally(() => { refresh = undefined; });
			}
			return refresh;
		};

		let socketRefreshTried = false;
		const unsubscribe = subscribe({
			connect() {
				socketRefreshTried = false;
			},
			connect_error(error) {
				if (error.message !== "ERR_SOCKET_TOKEN" || socketRefreshTried) return;
				socketRefreshTried = true;
				refreshSession().catch(toastError);
			},
		});

		const response = api.interceptors.response.use(undefined, async error => {
			const originalRequest = error.config;
			if (!mounted || originalRequest?.sessionGeneration !== session.current) throw error;
			if (error.response?.status === 403 && originalRequest.url !== "/auth/refresh_token" && !originalRequest._retry) {
				originalRequest._retry = true;
				if (await refreshSession()) return api(originalRequest);
			}
			if (error.response?.status === 401) {
				session.current++;
				saveToken(null);
				setIsAuth(false);
				setUser({});
			}
			throw error;
		});

		(async () => {
			if (localStorage.getItem("token")) {
				try {
					const data = await refreshSession();
					if (data) {
						setUser(data.user);
						setIsAuth(true);
					}
				} catch (err) {
					toastError(err);
				}
			}
			setLoading(false);
		})();

		return () => {
			mounted = false;
			unsubscribe();
			api.interceptors.request.eject(request);
			api.interceptors.response.eject(response);
			setSocketToken(null);
		};
	}, []);

	const userId = user.id;
	useEffect(() => subscribe({
		user(data) {
			if (data.action === "update" && data.user.id === userId) setUser(data.user);
		},
	}), [userId]);

	const handleLogin = async userData => {
		setLoading(true);

		try {
			const { data } = await api.post("/auth/login", userData);
			session.current++;
			saveToken(data.token);
			setUser(data.user);
			setIsAuth(true);
			toast.success(i18n.t("auth.toasts.success"));
			history.push("/tickets");
			setLoading(false);
		} catch (err) {
			toastError(err);
			setLoading(false);
		}
	};

	const handleLogout = async () => {
		setLoading(true);

		try {
			await api.delete("/auth/logout");
			session.current++;
			saveToken(null);
			setIsAuth(false);
			setUser({});
			setLoading(false);
			history.push("/login");
		} catch (err) {
			toastError(err);
			setLoading(false);
		}
	};

	return { isAuth, user, loading, handleLogin, handleLogout };
};

export default useAuth;
