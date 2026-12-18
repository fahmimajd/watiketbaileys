import React, { useState, useCallback, useContext } from "react";
import { toast } from "react-toastify";
import { format, isValid, parseISO } from "date-fns";

import { makeStyles } from "@material-ui/core/styles";
import {
	Button,
	TableBody,
	TableRow,
	TableCell,
	IconButton,
	TableHead,
	Tooltip,
} from "@material-ui/core";
import { CircleCheck, CircleHelp, CircleX, Clock, Pencil, QrCode, Trash2, TriangleAlert } from "lucide-react";

import MainContainer from "../../components/MainContainer";
import ManagementList, { ManagementListState } from "../../components/ManagementList";

import api from "../../services/api";
import WhatsAppModal from "../../components/WhatsAppModal";
import ConfirmationModal from "../../components/ConfirmationModal";
import QrcodeModal from "../../components/QrcodeModal";
import { i18n } from "../../translate/i18n";
import { WhatsAppsContext } from "../../context/WhatsApp/WhatsAppsContext";
import { AuthContext } from "../../context/Auth/AuthContext";
import toastError from "../../errors/toastError";

const useStyles = makeStyles(theme => ({
	sessionActions: {
		display: "flex",
		flexWrap: "wrap",
		gap: theme.spacing(1),
		[`@media ${theme.workspace.compact}`]: { "& .MuiButton-root": { minHeight: 44 } },
	},
	status: {
		display: "inline-flex",
		alignItems: "center",
		gap: theme.spacing(1.5),
		fontWeight: 500,
		"& svg": { flexShrink: 0 },
	},
	connected: { color: theme.palette.primary.main },
	error: { color: theme.workspace.error },
	warning: { color: theme.workspace.warning },
	info: { color: theme.workspace.info },
	muted: { color: theme.palette.text.secondary },
}));

const statusDetails = new Map([
	["CONNECTED", [CircleCheck, "connected", "connected.title"]],
	["DISCONNECTED", [CircleX, "error", "disconnected.content"]],
	["OPENING", [Clock, "info"]],
	["qrcode", [QrCode, "info", "qrcode.content"]],
	["PAIRING", [Clock, "info", "timeout.content"]],
	["TIMEOUT", [TriangleAlert, "warning", "timeout.content"]],
]);

const connectionStatus = (status, classes) => {
	const details = statusDetails.get(status);
	const [Icon, tone, help] = details || [CircleHelp, "muted"];
	const label = (
		<span role="status" className={`${classes.status} ${classes[tone]}`} tabIndex={help ? 0 : undefined}>
			<Icon size={16} strokeWidth={1.75} aria-hidden="true" />
			{i18n.t(`connections.status.${details ? status : "unknown"}`)}
		</span>
	);
	return help ? <Tooltip arrow title={i18n.t(`connections.toolTips.${help}`)}>{label}</Tooltip> : label;
};

const lastUpdate = value => {
	const date = typeof value === "string" ? parseISO(value) : null;
	return date && isValid(date) ? format(date, "dd/MM/yy HH:mm") : "–";
};

const Connections = () => {
	const classes = useStyles();

	const { whatsApps, loading } = useContext(WhatsAppsContext);
	const { user } = useContext(AuthContext);
	const canManage = user.profile === "admin";
	const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false);
	const [qrModalOpen, setQrModalOpen] = useState(false);
	const [selectedWhatsApp, setSelectedWhatsApp] = useState(null);
	const [confirmModalOpen, setConfirmModalOpen] = useState(false);
	const confirmationModalInitialState = {
		action: "",
		title: "",
		message: "",
		whatsAppId: "",
		open: false,
	};
	const [confirmModalInfo, setConfirmModalInfo] = useState(
		confirmationModalInitialState
	);

	const handleStartWhatsAppSession = async whatsAppId => {
		try {
			await api.post(`/whatsappsession/${whatsAppId}`);
		} catch (err) {
			toastError(err);
		}
	};

	const handleRequestNewQrCode = async whatsAppId => {
		try {
			await api.put(`/whatsappsession/${whatsAppId}`);
		} catch (err) {
			toastError(err);
		}
	};

	const handleOpenWhatsAppModal = () => {
		setSelectedWhatsApp(null);
		setWhatsAppModalOpen(true);
	};

	const handleCloseWhatsAppModal = useCallback(() => {
		setWhatsAppModalOpen(false);
		setSelectedWhatsApp(null);
	}, [setSelectedWhatsApp, setWhatsAppModalOpen]);

	const handleOpenQrModal = whatsApp => {
		setSelectedWhatsApp(whatsApp);
		setQrModalOpen(true);
	};

	const handleCloseQrModal = useCallback(() => {
		setSelectedWhatsApp(null);
		setQrModalOpen(false);
	}, [setQrModalOpen, setSelectedWhatsApp]);

	const handleEditWhatsApp = whatsApp => {
		setSelectedWhatsApp(whatsApp);
		setWhatsAppModalOpen(true);
	};

	const handleOpenConfirmationModal = (action, whatsAppId) => {
		if (action === "disconnect") {
			setConfirmModalInfo({
				action: action,
				title: i18n.t("connections.confirmationModal.disconnectTitle"),
				message: i18n.t("connections.confirmationModal.disconnectMessage"),
				whatsAppId: whatsAppId,
			});
		}

		if (action === "delete") {
			setConfirmModalInfo({
				action: action,
				title: i18n.t("connections.confirmationModal.deleteTitle"),
				message: i18n.t("connections.confirmationModal.deleteMessage"),
				whatsAppId: whatsAppId,
			});
		}
		setConfirmModalOpen(true);
	};

	const handleSubmitConfirmationModal = async () => {
		if (confirmModalInfo.action === "disconnect") {
			try {
				await api.delete(`/whatsappsession/${confirmModalInfo.whatsAppId}`);
			} catch (err) {
				toastError(err);
			}
		}

		if (confirmModalInfo.action === "delete") {
			try {
				await api.delete(`/whatsapp/${confirmModalInfo.whatsAppId}`);
				toast.success(i18n.t("connections.toasts.deleted"));
			} catch (err) {
				toastError(err);
			}
		}

		setConfirmModalInfo(confirmationModalInitialState);
	};

	const renderActionButtons = whatsApp => {
		return (
			<div className={classes.sessionActions}>
				{whatsApp.status === "qrcode" && (
					<Button
						size="small"
						variant="contained"
						color="primary"
						onClick={() => handleOpenQrModal(whatsApp)}
					>
						{i18n.t("connections.buttons.qrcode")}
					</Button>
				)}
				{whatsApp.status === "DISCONNECTED" && (
					<>
						<Button
							size="small"
							variant="outlined"
							color="primary"
							onClick={() => handleStartWhatsAppSession(whatsApp.id)}
						>
							{i18n.t("connections.buttons.tryAgain")}
						</Button>{" "}
						<Button
							size="small"
							variant="outlined"
							color="secondary"
							onClick={() => handleRequestNewQrCode(whatsApp.id)}
						>
							{i18n.t("connections.buttons.newQr")}
						</Button>
					</>
				)}
				{(whatsApp.status === "CONNECTED" ||
					whatsApp.status === "PAIRING" ||
					whatsApp.status === "TIMEOUT") && (
					<Button
						size="small"
						variant="outlined"
						color="secondary"
						onClick={() => {
							handleOpenConfirmationModal("disconnect", whatsApp.id);
						}}
					>
						{i18n.t("connections.buttons.disconnect")}
					</Button>
				)}
				{whatsApp.status === "OPENING" && (
					<Button size="small" variant="outlined" disabled color="default">
						{i18n.t("connections.buttons.connecting")}
					</Button>
				)}
			</div>
		);
	};

	return (
		<MainContainer>
			<ConfirmationModal
				title={confirmModalInfo.title}
				open={canManage && confirmModalOpen}
				onClose={setConfirmModalOpen}
				onConfirm={handleSubmitConfirmationModal}
			>
				{confirmModalInfo.message}
			</ConfirmationModal>
			<QrcodeModal
				open={canManage && qrModalOpen}
				onClose={handleCloseQrModal}
				whatsAppId={!whatsAppModalOpen && selectedWhatsApp?.id}
			/>
			<WhatsAppModal
				open={canManage && whatsAppModalOpen}
				onClose={handleCloseWhatsAppModal}
				whatsAppId={!qrModalOpen && selectedWhatsApp?.id}
			/>
			<ManagementList
				title={i18n.t("connections.title")}
				loading={loading}
				actions={canManage && (
					<Button variant="contained" color="primary" onClick={handleOpenWhatsAppModal}>
						{i18n.t("connections.buttons.add")}
					</Button>
				)}
			>
				<TableHead>
					<TableRow>
						{(canManage ? ["name", "status", "session", "lastUpdate", "default", "actions"] : ["name", "status", "lastUpdate", "default"]).map(column => (
							<TableCell key={column}>{i18n.t(`connections.table.${column}`)}</TableCell>
						))}
					</TableRow>
				</TableHead>
				<TableBody>
					{!loading && whatsApps.map(whatsApp => (
						<TableRow key={whatsApp.id}>
							<TableCell>{whatsApp.name}</TableCell>
							<TableCell>{connectionStatus(whatsApp.status, classes)}</TableCell>
							{canManage && <TableCell>{renderActionButtons(whatsApp)}</TableCell>}
							<TableCell>{lastUpdate(whatsApp.updatedAt)}</TableCell>
							<TableCell>{whatsApp.isDefault ? i18n.t("connections.table.default") : "–"}</TableCell>
							{canManage && (
								<TableCell>
									<IconButton size="small" aria-label={`${i18n.t("management.edit")} ${whatsApp.name}`} onClick={() => handleEditWhatsApp(whatsApp)}>
										<Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
									</IconButton>
									<IconButton size="small" aria-label={`${i18n.t("management.delete")} ${whatsApp.name}`} onClick={() => handleOpenConfirmationModal("delete", whatsApp.id)}>
										<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
									</IconButton>
								</TableCell>
							)}
						</TableRow>
					))}
					<ManagementListState loading={loading} empty={!whatsApps.length} columns={canManage ? 6 : 4} />
				</TableBody>
			</ManagementList>
		</MainContainer>
	);
};

export default Connections;
