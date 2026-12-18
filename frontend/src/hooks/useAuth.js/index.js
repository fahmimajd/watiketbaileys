import { useState, useEffect, useRef } from "react";
import { useHistory } from "react-router-dom";
import { getSocketToken, setSocketToken, subscribe } from "../../services/socket-io";
import { toast } from "react-toastify";
import { i18n } from "../../translate/i18n";
import api from "../../services/api";
import toastError from "../../errors/toastError";

const sessionKey = "lawet.session";
const legacyToken = () => JSON.parse(localStorage.getItem("token"));
export const readSession = () => JSON.parse(localStorage.getItem(sessionKey)) || { token: legacyToken() };
let authQueue = Promise.resolve();
const withSessionLock = work => {
	if (navigator.locks) return navigator.locks.request(sessionKey, work);
	const result = authQueue.then(work);
	authQueue = result.catch(() => {});
	return result;
};
const sessionExpired = error => error.response?.data?.error === "ERR_SESSION_EXPIRED";
const sameSession = (a, b) => a.id === b.id && a.token === b.token;

const useAuth = () => {
	const history = useHistory();
	const [isAuth, setIsAuth] = useState(false);
	const [loading, setLoading] = useState(true);
	const [identity, setIdentity] = useState({});
	const { id: sessionId, user = {} } = identity;
	const socketSessionId = useRef();

	const applySession = session => {
		socketSessionId.current = session.id;
		setSocketToken(session.token);
		if (session.user) {
			setIdentity({ id: session.id, user: session.user });
			setIsAuth(true);
		} else {
			setIsAuth(false);
			setIdentity({});
		}
	};

	const saveSession = session => {
		if (session.token) localStorage.setItem("token", JSON.stringify(session.token));
		else localStorage.removeItem("token");
		localStorage.setItem(sessionKey, JSON.stringify(session));
		applySession(session);
	};

	useEffect(() => {
		let mounted = true;
		let recoveryTimer;
		const request = api.interceptors.request.use(config => {
			const current = readSession();
			if (config.authSession && (!current.token || current.id !== config.authSession.id)) {
				throw new Error("Session changed before request");
			}
			config.authSession = { id: current.id, token: current.token };
			if (current.token) config.headers.set("Authorization", `Bearer ${current.token}`);
			return config;
		});

		const refreshSession = previous => withSessionLock(async () => {
			const current = readSession();
			if (!mounted || !current.token || current.id !== previous.id) return false;
			if (current.token !== previous.token) return true;
			try {
				const { data } = await api.post("/auth/refresh_token");
				if (!sameSession(current, readSession())) return false;
				saveSession({ ...data, id: data.sessionId ?? current.id });
				return true;
			} catch (error) {
				if (error.response?.status === 401 && sessionExpired(error) && sameSession(current, readSession())) {
					saveSession({});
				}
				throw error;
			}
		});

		const endSocketSession = (reason, retry = true) => {
			const current = readSession();
			const token = getSocketToken();
			if (!current.token || !token) return;
			clearTimeout(recoveryTimer);
			if (reason === "revoked") {
				if (socketSessionId.current !== current.id) return;
				withSessionLock(() => {
					if (readSession().id === current.id) saveSession({});
				}).catch(toastError);
				return;
			}
			if (current.token !== token) {
				if (socketSessionId.current === current.id) applySession(current);
				return;
			}
			refreshSession(current).catch(error => {
				if (!mounted || !sameSession(readSession(), current)) return;
				if (retry && (error.response?.data?.error === "ERR_REFRESH_ROTATED" || !error.response || error.response.status >= 500)) {
					recoveryTimer = setTimeout(() => {
						if (sameSession(readSession(), current)) endSocketSession("expired", false);
					}, 1000);
				} else toastError(error);
			});
		};
		const unsubscribe = subscribe({
			sessionEnd: reason => endSocketSession(reason),
			connect_error(error) {
				if (error.message === "ERR_SOCKET_EXPIRED") endSocketSession("expired");
				if (error.message === "ERR_SOCKET_REVOKED") endSocketSession("revoked");
			},
		});

		const response = api.interceptors.response.use(undefined, async error => {
			const original = error.config;
			if (!mounted || !original?.authSession?.token || original.url?.startsWith("/auth/") || !sessionExpired(error)) throw error;
			if (error.response.status === 403 && !original.authRetry) {
				original.authRetry = true;
				if (await refreshSession(original.authSession)) return api(original);
			}
			if (error.response.status === 401) {
				await withSessionLock(() => {
					if (sameSession(original.authSession, readSession())) saveSession({});
				});
			}
			throw error;
		});

		const onStorage = event => {
			if (event.key === sessionKey || event.key === null) applySession(readSession());
		};
		window.addEventListener("storage", onStorage);
		(async () => {
			const previous = readSession();
			try {
				if (previous.token) await refreshSession(previous);
			} catch (error) {
				toastError(error);
			} finally {
				if (mounted) {
					applySession(readSession());
					setLoading(false);
				}
			}
		})();

		return () => {
			mounted = false;
			clearTimeout(recoveryTimer);
			window.removeEventListener("storage", onStorage);
			unsubscribe();
			api.interceptors.request.eject(request);
			api.interceptors.response.eject(response);
			setSocketToken(null);
		};
	}, []);

	const userId = user.id;
	useEffect(() => subscribe({
		user(data) {
			if (data.action === "update" && data.user.id === userId) {
				setIdentity(current => current.id === sessionId ? { ...current, user: data.user } : current);
			}
		},
	}), [sessionId, userId]);

	const handleLogin = async userData => {
		setLoading(true);
		try {
			await withSessionLock(async () => {
				const { data } = await api.post("/auth/login", userData);
				saveSession({ ...data, id: data.sessionId ?? `${Date.now()}-${Math.random()}` });
			});
			toast.success(i18n.t("auth.toasts.success"));
			history.push("/tickets");
		} catch (error) {
			toastError(error);
		} finally {
			setLoading(false);
		}
	};

	const handleLogout = async () => {
		setLoading(true);
		const previous = readSession();
		try {
			await withSessionLock(async () => {
				if (readSession().id !== previous.id) return;
				await api.delete("/auth/logout");
				if (readSession().id === previous.id) saveSession({});
				if (!readSession().token) history.push("/login");
			});
		} catch (error) {
			toastError(error);
		} finally {
			setLoading(false);
		}
	};

	return { isAuth, user, sessionId, loading, handleLogin, handleLogout };
};

export default useAuth;
