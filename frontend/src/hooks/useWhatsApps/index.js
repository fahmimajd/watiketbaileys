import { useContext, useState, useEffect } from "react";
import { subscribe } from "../../services/socket-io";
import { AuthContext } from "../../context/Auth/AuthContext";
import toastError from "../../errors/toastError";

import api from "../../services/api";

const mergeStatus = (row, { status, updatedAt, battery, plugged }) =>
	({ ...row, status, updatedAt, battery, plugged });

const useWhatsApps = () => {
	const { isAuth } = useContext(AuthContext);
	const [whatsApps, setWhatsApps] = useState([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (!isAuth) {
			setWhatsApps([]);
			return;
		}
		let pending;
		setLoading(true);
		const fetchSession = async () => {
			const updates = pending = new Map();
			try {
				const { data } = await api.get("/whatsapp/");
				if (updates !== pending) return;
				setWhatsApps(updates.size ? data.map(row => updates.has(row.id) ? mergeStatus(row, updates.get(row.id)) : row) : data);
				setLoading(false);
			} catch (err) {
				if (updates !== pending) return;
				setLoading(false);
				toastError(err);
			} finally {
				if (updates === pending) pending = undefined;
			}
		};
		const unsubscribe = subscribe({
			whatsapp: data => {
				if (data.action === "refresh") fetchSession();
			},
			whatsappSession: ({ action, session }) => {
				if (action !== "update") return;
				pending?.set(session.id, session);
				setWhatsApps(rows => rows.map(row => row.id === session.id ? mergeStatus(row, session) : row));
			},
		});
		fetchSession();
		return () => {
			pending = undefined;
			unsubscribe();
		};
	}, [isAuth]);

	return { whatsApps, loading };
};

export default useWhatsApps;
